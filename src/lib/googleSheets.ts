import type { BudgetMonth, CorkNote, Expense, Income } from '../types/finance';
import { formatMonthTitle } from './format';

const STORAGE_KEY = 'puchito_sheets_config_v1';

export interface GoogleSheetsConfig {
  webAppUrl: string;
  sheetUrl: string;
  lastSyncedAt: string | null;
}

export interface SheetsSyncPayload {
  monthKey: string;
  budget: BudgetMonth;
  incomes: Income[];
  expenses: Expense[];
  corkNotes: CorkNote[];
}

export interface SheetsSyncResult {
  ok: boolean;
  message: string;
  sheetUrl?: string;
  updatedAt?: string;
}

export const PUCHITO_APPS_SCRIPT_CODE = `function doGet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return jsonOut({ ok: true, name: ss.getName(), sheetUrl: ss.getUrl() });
}

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var eurFmt = '#,##0.00" €"';
    var budget = payload.budget || { pct_fixed: 50, pct_leisure: 30, pct_savings: 20 };
    var incomes = payload.incomes || [];
    var expenses = payload.expenses || [];
    var corkNotes = payload.corkNotes || [];
    var monthTitle = payload.monthTitle || payload.monthKey || '';

    var totalIncome = 0;
    for (var i = 0; i < incomes.length; i++) totalIncome += Number(incomes[i].amount || 0);
    var fixedActual = 0, leisureActual = 0, savingsActual = 0, totalBudget = 0, totalActual = 0;
    for (var j = 0; j < expenses.length; j++) {
      var exp = expenses[j], act = Number(exp.actual_amount || 0);
      totalBudget += Number(exp.budget_amount || 0);
      totalActual += act;
      if (exp.category === 'fixed' || exp.category === 'debt') fixedActual += act;
      else if (exp.category === 'leisure') leisureActual += act;
      else if (exp.category === 'savings') savingsActual += act;
    }

    var wsSummary = getOrCreateSheet(ss, 'Resumen 50-30-20');
    wsSummary.clear();
    var summaryRows = [
      ['Puchito — Control de Gastos', monthTitle, '', 'Actualizado:', new Date().toLocaleString('es-ES')],
      [],
      ['Concepto', 'Porcentaje (%)', 'Ideal (€)', 'Real (€)', 'Diferencia (€)'],
      ['Ingresos totales', 100, totalIncome, totalIncome, '=C4-D4'],
      ['Gastos fijos (+ deudas)', budget.pct_fixed, round2(totalIncome * budget.pct_fixed / 100), fixedActual, '=C5-D5'],
      ['Ocio y gustos', budget.pct_leisure, round2(totalIncome * budget.pct_leisure / 100), leisureActual, '=C6-D6'],
      ['Ahorros', budget.pct_savings, round2(totalIncome * budget.pct_savings / 100), savingsActual, '=C7-D7'],
      [],
      ['Total presupuestado (€)', '', totalBudget, '', ''],
      ['Total gastado real (€)', '', '', totalActual, ''],
      ['Queda por gastar (€)', '', '', totalIncome - totalActual, ''],
    ];
    wsSummary.getRange(1, 1, summaryRows.length, 5).setValues(summaryRows);
    styleHeader(wsSummary, 3, 5, '#4A3F73');
    wsSummary.getRange(1, 1, 1, 2).setFontWeight('bold').setFontSize(13);
    wsSummary.getRange(4, 3, 4, 3).setNumberFormat(eurFmt);
    wsSummary.getRange(9, 3, 3, 2).setNumberFormat(eurFmt);
    wsSummary.getRange(11, 1, 1, 4).setFontWeight('bold').setBackground('#D5EFE3');
    wsSummary.autoResizeColumns(1, 5);

    var wsExpenses = getOrCreateSheet(ss, 'Gastos');
    wsExpenses.clear();
    var expRows = [['Mes', 'Pagado', 'Concepto', 'Categoría', 'Presupuesto (€)', 'Real (€)', 'Diferencia (€)', 'Mensual', 'Día', 'Notas']];
    for (var k = 0; k < expenses.length; k++) {
      var r = k + 2, ex = expenses[k];
      expRows.push([ex.month_key || payload.monthKey || '', ex.is_paid ? 'Sí' : 'No', ex.title || '', catLabel(ex.category), Number(ex.budget_amount || 0), Number(ex.actual_amount || 0), '=E' + r + '-F' + r, ex.is_recurring ? 'Sí' : 'No', ex.due_day || '', ex.note || '']);
    }
    wsExpenses.getRange(1, 1, expRows.length, 10).setValues(expRows);
    styleHeader(wsExpenses, 1, 10, '#8A4842');
    if (expenses.length > 0) wsExpenses.getRange(2, 5, expenses.length, 3).setNumberFormat(eurFmt);
    wsExpenses.autoResizeColumns(1, 10);

    var wsIncomes = getOrCreateSheet(ss, 'Ingresos');
    wsIncomes.clear();
    var incRows = [['Mes', 'Concepto', 'Monto (€)', 'Día de cobro']];
    for (var m = 0; m < incomes.length; m++) {
      var inc = incomes[m];
      incRows.push([inc.month_key || payload.monthKey || '', inc.label || '', Number(inc.amount || 0), inc.day_of_month || '']);
    }
    wsIncomes.getRange(1, 1, incRows.length, 4).setValues(incRows);
    styleHeader(wsIncomes, 1, 4, '#3B5E94');
    if (incomes.length > 0) wsIncomes.getRange(2, 3, incomes.length, 1).setNumberFormat(eurFmt);
    wsIncomes.autoResizeColumns(1, 4);

    var wsGoals = getOrCreateSheet(ss, 'Metas');
    wsGoals.clear();
    var goalRows = [['Tipo', 'Título', 'Detalle', 'Actual (€)', 'Objetivo (€)', 'Progreso (%)']];
    for (var n = 0; n < corkNotes.length; n++) {
      var gn = corkNotes[n], isGoal = gn.kind === 'goal';
      var cur = Number(gn.current_amount || 0), tgt = Number(gn.target_amount || 0);
      goalRows.push([isGoal ? 'Meta de ahorro' : 'Recordatorio', gn.title || '', gn.body || '', isGoal ? cur : '', isGoal ? tgt : '', isGoal && tgt > 0 ? Math.min(100, Math.round((cur / tgt) * 100)) : '']);
    }
    wsGoals.getRange(1, 1, goalRows.length, 6).setValues(goalRows);
    styleHeader(wsGoals, 1, 6, '#2E7555');
    if (corkNotes.length > 0) wsGoals.getRange(2, 4, corkNotes.length, 2).setNumberFormat(eurFmt);
    wsGoals.autoResizeColumns(1, 6);

    return jsonOut({ ok: true, sheetUrl: ss.getUrl(), updatedAt: new Date().toISOString() });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function getOrCreateSheet(ss, name) { return ss.getSheetByName(name) || ss.insertSheet(name); }
function styleHeader(sh, row, cols, hex) { sh.getRange(row, 1, 1, cols).setBackground(hex).setFontColor('#FFFFFF').setFontWeight('bold'); }
function catLabel(c) { return c === 'fixed' ? 'Gastos fijos' : c === 'leisure' ? 'Ocio' : c === 'savings' ? 'Ahorros' : c === 'debt' ? 'Deudas' : (c || ''); }
function round2(n) { return Math.round(Number(n) * 100) / 100; }
function jsonOut(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }`;

export function loadSheetsConfig(): GoogleSheetsConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GoogleSheetsConfig>;
      return {
        webAppUrl: typeof parsed.webAppUrl === 'string' ? parsed.webAppUrl : '',
        sheetUrl: typeof parsed.sheetUrl === 'string' ? parsed.sheetUrl : '',
        lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { webAppUrl: '', sheetUrl: '', lastSyncedAt: null };
}

export function saveSheetsConfig(cfg: GoogleSheetsConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore quota errors
  }
}

export function clearSheetsConfig(): GoogleSheetsConfig {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return { webAppUrl: '', sheetUrl: '', lastSyncedAt: null };
}

export async function syncToGoogleSheets(
  config: GoogleSheetsConfig,
  payload: SheetsSyncPayload
): Promise<SheetsSyncResult> {
  const url = config.webAppUrl.trim();
  if (!url.startsWith('https://script.google.com/macros/s/')) {
    return {
      ok: false,
      message: 'La URL debe empezar por https://script.google.com/macros/s/',
    };
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        ...payload,
        monthTitle: formatMonthTitle(payload.monthKey),
      }),
      redirect: 'follow',
    });

    if (!res.ok) {
      return { ok: false, message: `Google respondió con estado ${res.status}` };
    }

    const updatedAt = new Date().toISOString();
    let sheetUrl = config.sheetUrl;

    try {
      const text = await res.text();
      const data = JSON.parse(text) as { ok?: boolean; sheetUrl?: string; error?: string; updatedAt?: string };
      if (data.ok === false) {
        return { ok: false, message: data.error || 'Error en el script de Google Sheets' };
      }
      if (typeof data.sheetUrl === 'string' && data.sheetUrl.startsWith('https://')) {
        sheetUrl = data.sheetUrl;
      }
      const nextCfg: GoogleSheetsConfig = {
        webAppUrl: url,
        sheetUrl,
        lastSyncedAt: data.updatedAt || updatedAt,
      };
      saveSheetsConfig(nextCfg);
      return {
        ok: true,
        message: 'Google Sheets actualizado',
        sheetUrl: nextCfg.sheetUrl,
        updatedAt: nextCfg.lastSyncedAt ?? updatedAt,
      };
    } catch {
      const nextCfg: GoogleSheetsConfig = {
        webAppUrl: url,
        sheetUrl,
        lastSyncedAt: updatedAt,
      };
      saveSheetsConfig(nextCfg);
      return {
        ok: true,
        message: 'Enviado a Google Sheets',
        sheetUrl: nextCfg.sheetUrl,
        updatedAt,
      };
    }
  } catch {
    return {
      ok: false,
      message: 'No se pudo conectar. Verifica que el acceso sea "Cualquier persona".',
    };
  }
}

export function openGoogleSheet(url: string) {
  const safe = url.trim();
  if (!safe || (!safe.startsWith('https://') && !safe.startsWith('http://'))) return;
  try {
    const native = (window as unknown as { PuchitoNative?: { openExternalUrl?: (u: string) => void } }).PuchitoNative;
    if (native?.openExternalUrl) {
      native.openExternalUrl(safe);
      return;
    }
  } catch {
    // fallback to browser tab
  }
  window.open(safe, '_blank', 'noopener,noreferrer');
}
