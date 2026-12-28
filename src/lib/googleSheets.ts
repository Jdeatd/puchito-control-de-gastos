import type { BudgetMonth, CorkNote, Expense, Income, Loan } from '../types/finance';
import type { CoachTip } from './financialCoach';
import { formatMonthTitle } from './format';

const STORAGE_KEY = 'puchito_sheets_config_v1';

export interface GoogleSheetsConfig {
  webAppUrl: string;
  sheetUrl: string;
  lastSyncedAt: string | null;
}

export interface SheetsSyncPayload {
  year: number;
  monthKey: string;
  budget: BudgetMonth;
  incomes: Income[];
  expenses: Expense[];
  loans: Loan[];
  corkNotes: CorkNote[];
  tips: CoachTip[];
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
    var year = Number(payload.year || String(payload.monthKey || '').slice(0, 4) || new Date().getFullYear());
    var monthKey = payload.monthKey || (year + '-01');
    var monthTitle = payload.monthTitle || monthKey;
    var budget = payload.budget || { pct_fixed: 50, pct_leisure: 30, pct_savings: 20 };

    var allIncomes = payload.incomes || [];
    var allExpenses = payload.expenses || [];
    var allLoans = payload.loans || [];
    var corkNotes = payload.corkNotes || [];
    var tips = payload.tips || [];
    var monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

    var wsAnnual = getOrCreateSheet(ss, 'Resumen Anual ' + year);
    wsAnnual.clear();
    removeAllCharts(wsAnnual);

    var annualRows = [
      ['Puchito — Resumen Anual ' + year, '', '', '', '', '', '', 'Actualizado:', new Date().toLocaleString('es-ES')],
      [],
      ['Mes', 'Ingresos (€)', 'Fijos (€)', 'Ocio (€)', 'Ahorro (€)', 'Deudas (€)', 'Gastado real (€)', 'Prestado (€)', 'Balance (€)'],
    ];
    var totalFixed = 0, totalLeisure = 0, totalSavings = 0, totalDebt = 0;

    for (var m = 1; m <= 12; m++) {
      var mk = year + '-' + (m < 10 ? '0' + m : '' + m);
      var mInc = 0, mFix = 0, mLei = 0, mSav = 0, mDeb = 0, mLent = 0;
      for (var i = 0; i < allIncomes.length; i++) if (allIncomes[i].month_key === mk) mInc += Number(allIncomes[i].amount || 0);
      for (var j = 0; j < allExpenses.length; j++) {
        var ex = allExpenses[j];
        if (ex.month_key === mk && ex.is_paid) {
          var amt = Number(ex.actual_amount || 0);
          if (ex.category === 'fixed') mFix += amt;
          else if (ex.category === 'leisure') mLei += amt;
          else if (ex.category === 'savings') mSav += amt;
          else if (ex.category === 'debt') mDeb += amt;
        }
      }
      for (var l = 0; l < allLoans.length; l++) if (allLoans[l].month_key === mk) mLent += Number(allLoans[l].amount || 0);
      totalFixed += mFix; totalLeisure += mLei; totalSavings += mSav; totalDebt += mDeb;
      var r = m + 3;
      annualRows.push([monthNames[m - 1] + ' ' + year, round2(mInc), round2(mFix), round2(mLei), round2(mSav), round2(mDeb), '=C' + r + '+D' + r + '+F' + r, round2(mLent), '=B' + r + '-G' + r + '-E' + r + '-H' + r]);
    }
    annualRows.push(['TOTAL ANUAL', '=SUM(B4:B15)', '=SUM(C4:C15)', '=SUM(D4:D15)', '=SUM(E4:E15)', '=SUM(F4:F15)', '=SUM(G4:G15)', '=SUM(H4:H15)', '=SUM(I4:I15)']);
    annualRows.push([]);
    annualRows.push(['Distribución anual (solo pagado)', 'Monto (€)']);
    annualRows.push(['Gastos fijos', round2(totalFixed)]);
    annualRows.push(['Ocio y gustos', round2(totalLeisure)]);
    annualRows.push(['Ahorros', round2(totalSavings)]);
    annualRows.push(['Deudas', round2(totalDebt)]);
    if (tips.length > 0) {
      annualRows.push([]);
      annualRows.push(['Consejos de Puchito', 'Detalle']);
      for (var t = 0; t < tips.length; t++) annualRows.push([tips[t].title || '', tips[t].body || '']);
    }

    wsAnnual.getRange(1, 1, annualRows.length, 9).setValues(padRows(annualRows, 9));
    wsAnnual.getRange(1, 1).setFontWeight('bold').setFontSize(14);
    styleHeader(wsAnnual, 3, 9, '#3B5E94');
    wsAnnual.getRange(4, 2, 13, 8).setNumberFormat(eurFmt);
    wsAnnual.getRange(16, 1, 1, 9).setFontWeight('bold').setBackground('#D5EFE3');
    styleHeader(wsAnnual, 18, 2, '#4A3F73');
    wsAnnual.getRange(19, 2, 4, 1).setNumberFormat(eurFmt);
    wsAnnual.autoResizeColumns(1, 9);

    wsAnnual.insertChart(wsAnnual.newChart().setChartType(Charts.ChartType.COLUMN).addRange(wsAnnual.getRange('A3:A15')).addRange(wsAnnual.getRange('B3:B15')).addRange(wsAnnual.getRange('G3:G15')).addRange(wsAnnual.getRange('E3:E15')).setNumHeaders(1).setOption('title', 'Resumen Mensual ' + year + ' (€)').setOption('colors', ['#4A7AB5', '#CC6652', '#3E966D']).setOption('legend', { position: 'top' }).setPosition(2, 11, 0, 0).setOption('width', 560).setOption('height', 300).build());
    wsAnnual.insertChart(wsAnnual.newChart().setChartType(Charts.ChartType.PIE).addRange(wsAnnual.getRange('A18:B22')).setNumHeaders(1).setOption('title', '¿En qué se fue el dinero en ' + year + '?').setOption('colors', ['#CC6652', '#C9922A', '#3E966D', '#6874C4']).setOption('pieHole', 0.42).setPosition(19, 11, 0, 0).setOption('width', 460).setOption('height', 280).build());

    var mIncTotal = 0, mFixPaid = 0, mLeiPaid = 0, mSavPaid = 0, mDebPaid = 0, mPending = 0, mBudgetTotal = 0, mLentTotal = 0;
    for (var mi = 0; mi < allIncomes.length; mi++) if (allIncomes[mi].month_key === monthKey) mIncTotal += Number(allIncomes[mi].amount || 0);
    for (var me = 0; me < allExpenses.length; me++) {
      var mx = allExpenses[me];
      if (mx.month_key === monthKey) {
        mBudgetTotal += Number(mx.budget_amount || 0);
        if (mx.is_paid) {
          var ma = Number(mx.actual_amount || 0);
          if (mx.category === 'fixed') mFixPaid += ma;
          else if (mx.category === 'leisure') mLeiPaid += ma;
          else if (mx.category === 'savings') mSavPaid += ma;
          else if (mx.category === 'debt') mDebPaid += ma;
        } else mPending += Number(mx.actual_amount || mx.budget_amount || 0);
      }
    }
    for (var ml = 0; ml < allLoans.length; ml++) if (allLoans[ml].month_key === monthKey) mLentTotal += Number(allLoans[ml].amount || 0);
    var mPaidTotal = mFixPaid + mLeiPaid + mSavPaid + mDebPaid;

    var wsSummary = getOrCreateSheet(ss, 'Resumen Mes');
    wsSummary.clear();
    removeAllCharts(wsSummary);
    var summaryRows = [
      ['Puchito — Resumen del Mes', monthTitle, '', 'Actualizado:', new Date().toLocaleString('es-ES')],
      [],
      ['Concepto', 'Meta (%)', 'Ideal (€)', 'Pagado real (€)', 'Diferencia (€)'],
      ['Ingresos totales', 100, round2(mIncTotal), round2(mIncTotal), '=C4-D4'],
      ['Gastos fijos (+ deudas)', budget.pct_fixed, round2(mIncTotal * budget.pct_fixed / 100), round2(mFixPaid + mDebPaid), '=C5-D5'],
      ['Ocio y gustos', budget.pct_leisure, round2(mIncTotal * budget.pct_leisure / 100), round2(mLeiPaid), '=C6-D6'],
      ['Ahorros', budget.pct_savings, round2(mIncTotal * budget.pct_savings / 100), round2(mSavPaid), '=C7-D7'],
      [],
      ['Total presupuestado (€)', '', round2(mBudgetTotal), '', ''],
      ['Pendiente por pagar (€)', '', '', round2(mPending), ''],
      ['Prestado en el mes (€)', '', '', round2(mLentTotal), ''],
      ['Total gastado pagado (€)', '', '', round2(mPaidTotal), ''],
      ['Queda real (€)', '', '', round2(mIncTotal - mPaidTotal - mLentTotal), ''],
    ];
    wsSummary.getRange(1, 1, summaryRows.length, 5).setValues(summaryRows);
    styleHeader(wsSummary, 3, 5, '#4A3F73');
    wsSummary.getRange(1, 1, 1, 2).setFontWeight('bold').setFontSize(13);
    wsSummary.getRange(4, 3, 4, 3).setNumberFormat(eurFmt);
    wsSummary.getRange(9, 3, 5, 2).setNumberFormat(eurFmt);
    wsSummary.getRange(13, 1, 1, 4).setFontWeight('bold').setBackground('#D5EFE3');
    wsSummary.autoResizeColumns(1, 5);
    wsSummary.insertChart(wsSummary.newChart().setChartType(Charts.ChartType.BAR).addRange(wsSummary.getRange('A5:A7')).addRange(wsSummary.getRange('C5:D7')).setNumHeaders(0).setOption('title', monthTitle + ': Ideal vs Pagado (€)').setOption('colors', ['#8A94D6', '#CC6652']).setPosition(2, 7, 0, 0).setOption('width', 440).setOption('height', 240).build());

    var yearExpenses = [];
    for (var ge = 0; ge < allExpenses.length; ge++) if (String(allExpenses[ge].month_key || '').indexOf(year + '-') === 0) yearExpenses.push(allExpenses[ge]);
    var wsExpenses = getOrCreateSheet(ss, 'Gastos');
    wsExpenses.clear();
    var expRows = [['Mes', 'Pagado', 'Concepto', 'Categoría', 'Presupuesto (€)', 'Importe (€)', 'Diferencia (€)', 'Mensual', 'Día', 'Notas']];
    for (var k = 0; k < yearExpenses.length; k++) {
      var rk = k + 2, xe = yearExpenses[k];
      expRows.push([xe.month_key || '', xe.is_paid ? 'Sí' : 'Pendiente', xe.title || '', catLabel(xe.category), Number(xe.budget_amount || 0), Number(xe.actual_amount || 0), '=E' + rk + '-F' + rk, xe.is_recurring ? 'Sí' : 'No', xe.due_day || '', xe.note || '']);
    }
    wsExpenses.getRange(1, 1, expRows.length, 10).setValues(expRows);
    styleHeader(wsExpenses, 1, 10, '#8A4842');
    if (yearExpenses.length > 0) wsExpenses.getRange(2, 5, yearExpenses.length, 3).setNumberFormat(eurFmt);
    wsExpenses.autoResizeColumns(1, 10);

    var yearIncomes = [];
    for (var gi = 0; gi < allIncomes.length; gi++) if (String(allIncomes[gi].month_key || '').indexOf(year + '-') === 0) yearIncomes.push(allIncomes[gi]);
    var wsIncomes = getOrCreateSheet(ss, 'Ingresos');
    wsIncomes.clear();
    var incRows = [['Mes', 'Concepto', 'Monto (€)', 'Día de cobro', 'Origen']];
    for (var q = 0; q < yearIncomes.length; q++) {
      var iq = yearIncomes[q];
      incRows.push([iq.month_key || '', iq.label || '', Number(iq.amount || 0), iq.day_of_month || '', iq.source_loan_id ? 'Devolución préstamo' : 'Manual']);
    }
    wsIncomes.getRange(1, 1, incRows.length, 5).setValues(incRows);
    styleHeader(wsIncomes, 1, 5, '#3B5E94');
    if (yearIncomes.length > 0) wsIncomes.getRange(2, 3, yearIncomes.length, 1).setNumberFormat(eurFmt);
    wsIncomes.autoResizeColumns(1, 5);

    var wsLoans = getOrCreateSheet(ss, 'Préstamos');
    wsLoans.clear();
    var loanRows = [['Estado', 'Persona', 'Motivo', 'Prestado (€)', 'Devuelto (€)', 'Pendiente (€)', 'Fecha prestado', 'Fecha cobro', 'Nota']];
    for (var pl = 0; pl < allLoans.length; pl++) {
      var ln = allLoans[pl], rl = pl + 2;
      loanRows.push([ln.is_returned ? 'Devuelto' : 'Pendiente', ln.person || '', ln.concept || '', Number(ln.amount || 0), Number(ln.returned_amount || 0), '=MAX(0,D' + rl + '-E' + rl + ')', ln.lent_date || '', ln.due_date || '', ln.note || '']);
    }
    wsLoans.getRange(1, 1, loanRows.length, 9).setValues(loanRows);
    styleHeader(wsLoans, 1, 9, '#6874C4');
    if (allLoans.length > 0) wsLoans.getRange(2, 4, allLoans.length, 3).setNumberFormat(eurFmt);
    wsLoans.autoResizeColumns(1, 9);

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

    return jsonOut({ ok: true, sheetUrl: ss.getUrl(), updatedAt: new Date().toISOString(), year: year });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function getOrCreateSheet(ss, name) { return ss.getSheetByName(name) || ss.insertSheet(name); }
function removeAllCharts(sh) { var c = sh.getCharts(); for (var i = 0; i < c.length; i++) sh.removeChart(c[i]); }
function padRows(rows, width) { var out = []; for (var i = 0; i < rows.length; i++) { var row = rows[i].slice(); while (row.length < width) row.push(''); out.push(row); } return out; }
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
      const data = JSON.parse(text) as {
        ok?: boolean;
        sheetUrl?: string;
        error?: string;
        updatedAt?: string;
      };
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
        message: `Google Sheets anual (${payload.year}) actualizado`,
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
        message: `Enviado año ${payload.year} a Google Sheets`,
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
    const native = (
      window as unknown as { PuchitoNative?: { openExternalUrl?: (u: string) => void } }
    ).PuchitoNative;
    if (native?.openExternalUrl) {
      native.openExternalUrl(safe);
      return;
    }
  } catch {
    // fallback to browser tab
  }
  window.open(safe, '_blank', 'noopener,noreferrer');
}
