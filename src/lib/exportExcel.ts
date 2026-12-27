import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import {
  CATEGORY_META,
  type BudgetMonth,
  type CorkNote,
  type Expense,
  type Income,
  type PuchitoDataState,
} from '../types/finance';
import { formatMonthTitle } from './format';

export interface ExportResult {
  ok: boolean;
  message: string;
}

async function saveAndShareNativeText(filename: string, content: string): Promise<ExportResult> {
  await Filesystem.writeFile({
    path: filename,
    data: content,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  const { uri } = await Filesystem.getUri({
    path: filename,
    directory: Directory.Cache,
  });
  await Share.share({
    title: filename,
    url: uri,
    dialogTitle: 'Guardar en Google Drive / Sheets o compartir',
  });
  return { ok: true, message: `Listo para guardar ${filename}` };
}

async function saveAndShareNativeBase64(filename: string, base64Data: string): Promise<ExportResult> {
  await Filesystem.writeFile({
    path: filename,
    data: base64Data,
    directory: Directory.Cache,
  });
  const { uri } = await Filesystem.getUri({
    path: filename,
    directory: Directory.Cache,
  });
  await Share.share({
    title: filename,
    url: uri,
    dialogTitle: 'Guardar en Google Drive / Sheets o compartir',
  });
  return { ok: true, message: `Listo para guardar ${filename}` };
}

function downloadWebBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportMonthToExcel(
  monthKey: string,
  budget: BudgetMonth,
  incomes: Income[],
  expenses: Expense[],
  corkNotes: CorkNote[]
): Promise<ExportResult> {
  try {
    // Dynamic import keeps xlsx (~500 KB) completely out of the initial bundle
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const totalIncome = incomes.reduce((s, i) => s + i.amount, 0);
    const totalBudget = expenses.reduce((s, e) => s + e.budget_amount, 0);
    const totalActual = expenses.reduce((s, e) => s + e.actual_amount, 0);
    const remaining = totalIncome - totalActual;

    const summaryRows = [
      ['Puchito — Control de Gastos', formatMonthTitle(monthKey)],
      [],
      ['Concepto', 'Porcentaje (%)', 'Ideal (€)', 'Real (€)'],
      ['Ingresos totales', 100, totalIncome, totalIncome],
      [
        'Gastos fijos (+ deudas)',
        budget.pct_fixed,
        Number(((totalIncome * budget.pct_fixed) / 100).toFixed(2)),
        expenses
          .filter((e) => e.category === 'fixed' || e.category === 'debt')
          .reduce((s, e) => s + e.actual_amount, 0),
      ],
      [
        'Ocio y gustos',
        budget.pct_leisure,
        Number(((totalIncome * budget.pct_leisure) / 100).toFixed(2)),
        expenses
          .filter((e) => e.category === 'leisure')
          .reduce((s, e) => s + e.actual_amount, 0),
      ],
      [
        'Ahorros',
        budget.pct_savings,
        Number(((totalIncome * budget.pct_savings) / 100).toFixed(2)),
        expenses
          .filter((e) => e.category === 'savings')
          .reduce((s, e) => s + e.actual_amount, 0),
      ],
      [],
      ['Total presupuestado (€)', '', totalBudget, ''],
      ['Total gastado real (€)', '', '', totalActual],
      ['Queda por gastar (€)', '', '', remaining],
    ];
    const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
    wsSummary['!cols'] = [{ wch: 28 }, { wch: 16 }, { wch: 14 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen 50-30-20');

    const expenseRows = expenses.map((e) => ({
      Mes: monthKey,
      Pagado: e.is_paid ? 'Sí' : 'No',
      Tipo: e.title,
      Categoría: CATEGORY_META[e.category].label,
      'Presupuesto (€)': e.budget_amount,
      'Actual (€)': e.actual_amount,
      'Diferencia (€)': Number((e.budget_amount - e.actual_amount).toFixed(2)),
      Recurrente: e.is_recurring ? 'Sí' : 'No',
      'Día vencimiento': e.due_day ?? '',
      Notas: e.note ?? '',
    }));
    const wsExpenses = XLSX.utils.json_to_sheet(expenseRows);
    wsExpenses['!cols'] = [
      { wch: 10 },
      { wch: 8 },
      { wch: 24 },
      { wch: 16 },
      { wch: 16 },
      { wch: 14 },
      { wch: 14 },
      { wch: 11 },
      { wch: 15 },
      { wch: 26 },
    ];
    XLSX.utils.book_append_sheet(wb, wsExpenses, 'Gastos');

    const incomeRows = incomes.map((i) => ({
      Mes: monthKey,
      Concepto: i.label,
      'Monto (€)': i.amount,
      'Día de cobro': i.day_of_month ?? '',
    }));
    const wsIncomes = XLSX.utils.json_to_sheet(incomeRows);
    wsIncomes['!cols'] = [{ wch: 10 }, { wch: 24 }, { wch: 14 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, wsIncomes, 'Ingresos');

    const goalsRows = corkNotes.map((n) => ({
      Tipo: n.kind === 'goal' ? 'Meta de ahorro' : 'Recordatorio',
      Título: n.title,
      Detalle: n.body,
      'Actual (€)': n.kind === 'goal' ? n.current_amount : '',
      'Objetivo (€)': n.kind === 'goal' ? n.target_amount : '',
      'Progreso (%)':
        n.kind === 'goal' && n.target_amount > 0
          ? Math.min(100, Math.round((n.current_amount / n.target_amount) * 100))
          : '',
    }));
    const wsGoals = XLSX.utils.json_to_sheet(goalsRows);
    wsGoals['!cols'] = [{ wch: 16 }, { wch: 26 }, { wch: 32 }, { wch: 12 }, { wch: 14 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, wsGoals, 'Metas');

    const filename = `Puchito_Gastos_${monthKey}.xlsx`;
    if (Capacitor.isNativePlatform()) {
      const base64 = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' }) as string;
      return await saveAndShareNativeBase64(filename, base64);
    }

    XLSX.writeFile(wb, filename);
    return { ok: true, message: `Descargado ${filename}` };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('cancel')) {
      return { ok: true, message: 'Envío cancelado' };
    }
    return { ok: false, message: 'No se pudo exportar el Excel' };
  }
}

export async function exportMonthToCSV(
  monthKey: string,
  expenses: Expense[]
): Promise<ExportResult> {
  try {
    const header = [
      'Pagado',
      'Tipo',
      'Categoría',
      'Presupuesto (EUR)',
      'Actual (EUR)',
      'Recurrente',
      'Día',
      'Notas',
    ];
    const escape = (v: string | number | null) => {
      const s = String(v ?? '');
      return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [
      header.join(','),
      ...expenses.map((e) =>
        [
          e.is_paid ? 'Sí' : 'No',
          e.title,
          CATEGORY_META[e.category].label,
          e.budget_amount.toFixed(2),
          e.actual_amount.toFixed(2),
          e.is_recurring ? 'Sí' : 'No',
          e.due_day ?? '',
          e.note ?? '',
        ]
          .map(escape)
          .join(',')
      ),
    ];
    const csvContent = '\ufeff' + lines.join('\n');
    const filename = `Puchito_Gastos_${monthKey}.csv`;

    if (Capacitor.isNativePlatform()) {
      return await saveAndShareNativeText(filename, csvContent);
    }

    downloadWebBlob(filename, new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }));
    return { ok: true, message: `Descargado ${filename}` };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('cancel')) {
      return { ok: true, message: 'Envío cancelado' };
    }
    return { ok: false, message: 'No se pudo exportar el CSV' };
  }
}

export async function exportBackupJSON(state: PuchitoDataState): Promise<ExportResult> {
  try {
    const content = JSON.stringify(state, null, 2);
    const filename = `Puchito_Respaldo_${new Date().toISOString().slice(0, 10)}.json`;

    if (Capacitor.isNativePlatform()) {
      return await saveAndShareNativeText(filename, content);
    }

    downloadWebBlob(filename, new Blob([content], { type: 'application/json' }));
    return { ok: true, message: `Descargado ${filename}` };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('cancel')) {
      return { ok: true, message: 'Envío cancelado' };
    }
    return { ok: false, message: 'No se pudo exportar el respaldo' };
  }
}
