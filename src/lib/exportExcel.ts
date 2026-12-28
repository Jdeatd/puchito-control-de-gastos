import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import {
  CATEGORY_META,
  type BudgetMonth,
  type Expense,
  type PuchitoDataState,
} from '../types/finance';
import { buildAnnualSummary, buildMonthlySummary } from './financialCoach';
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

async function saveAndShareNativeBase64(
  filename: string,
  base64Data: string
): Promise<ExportResult> {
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

export async function exportAnnualExcel(
  state: PuchitoDataState,
  year: number,
  monthKey: string,
  budget: BudgetMonth
): Promise<ExportResult> {
  try {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const annual = buildAnnualSummary(state, year);
    const monthly = buildMonthlySummary(state, monthKey);

    // 1. Resumen Anual YYYY
    const annualRows: (string | number)[][] = [
      [`Puchito — Resumen Anual ${year}`],
      [],
      [
        'Mes',
        'Ingresos (€)',
        'Fijos (€)',
        'Ocio (€)',
        'Ahorro (€)',
        'Deudas (€)',
        'Gastado real (€)',
        'Prestado (€)',
        'Balance (€)',
      ],
      ...annual.rows.map((r) => [
        `${r.label} ${year}`,
        r.income,
        r.fixed,
        r.leisure,
        r.savings,
        r.debt,
        r.spentExSavings,
        r.lent,
        r.balance,
      ]),
      [
        'TOTAL ANUAL',
        annual.incomeTotal,
        annual.fixedTotal,
        annual.leisureTotal,
        annual.savingsTotal,
        annual.debtTotal,
        annual.spentExSavingsTotal,
        annual.lentTotal,
        annual.balanceTotal,
      ],
    ];
    if (annual.tips.length > 0) {
      annualRows.push([]);
      annualRows.push(['Consejos de Puchito', 'Detalle']);
      for (const tip of annual.tips) annualRows.push([tip.title, tip.body]);
    }
    const wsAnnual = XLSX.utils.aoa_to_sheet(annualRows);
    wsAnnual['!cols'] = [
      { wch: 18 },
      { wch: 14 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 16 },
      { wch: 14 },
      { wch: 14 },
    ];
    XLSX.utils.book_append_sheet(wb, wsAnnual, `Resumen Anual ${year}`);

    // 2. Resumen Mes (50/30/20 solo pagado)
    const summaryRows = [
      ['Puchito — Resumen del Mes', formatMonthTitle(monthKey)],
      [],
      ['Concepto', 'Porcentaje (%)', 'Ideal (€)', 'Pagado real (€)'],
      ['Ingresos totales', 100, monthly.incomeTotal, monthly.incomeTotal],
      [
        'Gastos fijos (+ deudas)',
        budget.pct_fixed,
        Number(((monthly.incomeTotal * budget.pct_fixed) / 100).toFixed(2)),
        monthly.byCategoryPaid.fixed + monthly.byCategoryPaid.debt,
      ],
      [
        'Ocio y gustos',
        budget.pct_leisure,
        Number(((monthly.incomeTotal * budget.pct_leisure) / 100).toFixed(2)),
        monthly.byCategoryPaid.leisure,
      ],
      [
        'Ahorros',
        budget.pct_savings,
        Number(((monthly.incomeTotal * budget.pct_savings) / 100).toFixed(2)),
        monthly.byCategoryPaid.savings,
      ],
      [],
      ['Pendiente por pagar (€)', '', '', monthly.pendingExpenseTotal],
      ['Prestado en el mes (€)', '', '', monthly.lentThisMonth],
      ['Total gastado pagado (€)', '', '', monthly.paidExpenseTotal],
      ['Queda real (€)', '', '', monthly.remaining],
    ];
    const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
    wsSummary['!cols'] = [{ wch: 28 }, { wch: 16 }, { wch: 14 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen Mes');

    // 3. Gastos del año
    const expenseRows = state.expenses
      .filter((e) => e.month_key.startsWith(`${year}-`))
      .map((e) => ({
        Mes: e.month_key,
        Pagado: e.is_paid ? 'Sí' : 'Pendiente',
        Concepto: e.title,
        Categoría: CATEGORY_META[e.category].label,
        'Presupuesto (€)': e.budget_amount,
        'Importe (€)': e.actual_amount,
        'Diferencia (€)': Number((e.budget_amount - e.actual_amount).toFixed(2)),
        Mensual: e.is_recurring ? 'Sí' : 'No',
        'Día vencimiento': e.due_day ?? '',
        Notas: e.note ?? '',
      }));
    const wsExpenses = XLSX.utils.json_to_sheet(
      expenseRows.length > 0 ? expenseRows : [{ Mes: year, Concepto: 'Sin gastos' }]
    );
    wsExpenses['!cols'] = [
      { wch: 10 },
      { wch: 11 },
      { wch: 24 },
      { wch: 16 },
      { wch: 16 },
      { wch: 14 },
      { wch: 14 },
      { wch: 11 },
      { wch: 15 },
      { wch: 24 },
    ];
    XLSX.utils.book_append_sheet(wb, wsExpenses, 'Gastos');

    // 4. Ingresos del año
    const incomeRows = state.incomes
      .filter((i) => i.month_key.startsWith(`${year}-`))
      .map((i) => ({
        Mes: i.month_key,
        Concepto: i.label,
        'Monto (€)': i.amount,
        'Día de cobro': i.day_of_month ?? '',
        Origen: i.source_loan_id ? 'Devolución préstamo' : 'Manual',
      }));
    const wsIncomes = XLSX.utils.json_to_sheet(
      incomeRows.length > 0 ? incomeRows : [{ Mes: year, Concepto: 'Sin ingresos' }]
    );
    wsIncomes['!cols'] = [{ wch: 10 }, { wch: 24 }, { wch: 14 }, { wch: 14 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, wsIncomes, 'Ingresos');

    // 5. Préstamos
    const loanRows = (state.loans ?? []).map((l) => ({
      Estado: l.is_returned ? 'Devuelto' : 'Pendiente',
      Persona: l.person,
      Motivo: l.concept,
      'Prestado (€)': l.amount,
      'Devuelto (€)': l.returned_amount,
      'Pendiente (€)': Math.max(0, Number((l.amount - l.returned_amount).toFixed(2))),
      'Fecha prestado': l.lent_date,
      'Fecha cobro': l.due_date ?? '',
      Nota: l.note ?? '',
    }));
    const wsLoans = XLSX.utils.json_to_sheet(
      loanRows.length > 0 ? loanRows : [{ Estado: 'Sin préstamos' }]
    );
    wsLoans['!cols'] = [
      { wch: 12 },
      { wch: 18 },
      { wch: 22 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 24 },
    ];
    XLSX.utils.book_append_sheet(wb, wsLoans, 'Préstamos');

    // 6. Metas
    const goalsRows = state.corkNotes.map((n) => ({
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
    const wsGoals = XLSX.utils.json_to_sheet(
      goalsRows.length > 0 ? goalsRows : [{ Tipo: 'Sin metas' }]
    );
    wsGoals['!cols'] = [{ wch: 16 }, { wch: 26 }, { wch: 32 }, { wch: 12 }, { wch: 14 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, wsGoals, 'Metas');

    const filename = `Puchito_Anual_${year}.xlsx`;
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
    return { ok: false, message: 'No se pudo exportar el Excel anual' };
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
          e.is_paid ? 'Sí' : 'Pendiente',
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
