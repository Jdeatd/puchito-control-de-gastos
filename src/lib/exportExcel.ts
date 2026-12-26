import * as XLSX from 'xlsx';
import {
  CATEGORY_META,
  type BudgetMonth,
  type CorkNote,
  type Expense,
  type Income,
  type PuchitoDataState,
} from '../types/finance';
import { formatMonthTitle } from './format';

export function exportMonthToExcel(
  monthKey: string,
  budget: BudgetMonth,
  incomes: Income[],
  expenses: Expense[],
  corkNotes: CorkNote[]
) {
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

  XLSX.writeFile(wb, `Puchito_Gastos_${monthKey}.xlsx`);
}

export function exportMonthToCSV(monthKey: string, expenses: Expense[]) {
  const header = ['Pagado', 'Tipo', 'Categoría', 'Presupuesto (EUR)', 'Actual (EUR)', 'Recurrente', 'Día', 'Notas'];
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
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Puchito_Gastos_${monthKey}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportBackupJSON(state: PuchitoDataState) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Puchito_Respaldo_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
