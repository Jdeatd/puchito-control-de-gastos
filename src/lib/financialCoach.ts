import {
  CATEGORY_META,
  type Expense,
  type ExpenseCategory,
  type PuchitoDataState,
} from '../types/finance';
import { formatEUR, MONTH_SHORT_ES, parseMonthKey, shiftMonthKey } from './format';

export interface CoachTip {
  id: string;
  tone: 'cheer' | 'care' | 'plan';
  title: string;
  body: string;
}

export interface MonthlySummary {
  monthKey: string;
  incomeTotal: number;
  paidExpenseTotal: number; // excludes savings? No: includes savings paid as outflow from Queda
  spentExSavings: number; // real consumption (fixed + leisure + debt)
  savedPaid: number;
  pendingExpenseTotal: number;
  lentThisMonth: number;
  returnedThisMonth: number;
  pendingLoansAll: number;
  remaining: number; // incomeTotal - paidExpenseTotal - lentThisMonth
  savingsRate: number; // % of income
  byCategoryPaid: Record<ExpenseCategory, number>;
  prevSpentExSavings: number;
  spentDeltaPct: number | null;
  topCategory: { key: ExpenseCategory; label: string; amount: number } | null;
  tips: CoachTip[];
}

export interface AnnualMonthRow {
  monthKey: string;
  monthIndex: number; // 1..12
  label: string;
  income: number;
  fixed: number;
  leisure: number;
  savings: number;
  debt: number;
  spentExSavings: number;
  paidTotal: number;
  lent: number;
  returned: number;
  balance: number; // income - paidTotal - lent
}

export interface AnnualSummary {
  year: number;
  rows: AnnualMonthRow[];
  incomeTotal: number;
  fixedTotal: number;
  leisureTotal: number;
  savingsTotal: number;
  debtTotal: number;
  spentExSavingsTotal: number;
  paidTotal: number;
  lentTotal: number;
  returnedTotal: number;
  pendingLoansAll: number;
  balanceTotal: number;
  bestMonth: AnnualMonthRow | null;
  highestSpendMonth: AnnualMonthRow | null;
  topCategory: { key: ExpenseCategory; label: string; amount: number } | null;
  tips: CoachTip[];
}

export function getPaidAmount(expense: Expense): number {
  return expense.is_paid ? Number(expense.actual_amount || 0) : 0;
}

export function getPlannedAmount(expense: Expense): number {
  const act = Number(expense.actual_amount || 0);
  const bud = Number(expense.budget_amount || 0);
  return act > 0 ? act : bud;
}

function sumByCategoryPaid(expenses: Expense[]): Record<ExpenseCategory, number> {
  const sums: Record<ExpenseCategory, number> = {
    fixed: 0,
    leisure: 0,
    savings: 0,
    debt: 0,
  };
  for (const e of expenses) {
    if (e.is_paid) {
      sums[e.category] += Number(e.actual_amount || 0);
    }
  }
  return sums;
}

export function buildMonthlySummary(state: PuchitoDataState, monthKey: string): MonthlySummary {
  const incomes = state.incomes.filter((i) => i.month_key === monthKey);
  const expenses = state.expenses.filter((e) => e.month_key === monthKey);
  const budget = state.budgetMonths.find((b) => b.month_key === monthKey) ?? {
    pct_fixed: 50,
    pct_leisure: 30,
    pct_savings: 20,
  };

  const incomeTotal = incomes.reduce((s, i) => s + Number(i.amount || 0), 0);
  const byCategoryPaid = sumByCategoryPaid(expenses);
  const paidExpenseTotal =
    byCategoryPaid.fixed + byCategoryPaid.leisure + byCategoryPaid.savings + byCategoryPaid.debt;
  const spentExSavings = byCategoryPaid.fixed + byCategoryPaid.leisure + byCategoryPaid.debt;
  const savedPaid = byCategoryPaid.savings;
  const pendingExpenseTotal = expenses
    .filter((e) => !e.is_paid)
    .reduce((s, e) => s + getPlannedAmount(e), 0);

  const loans = state.loans ?? [];
  const lentThisMonth = loans
    .filter((l) => l.month_key === monthKey)
    .reduce((s, l) => s + Number(l.amount || 0), 0);
  const returnedThisMonth = loans.reduce(
    (s, l) =>
      s +
      l.repayments
        .filter((r) => r.month_key === monthKey)
        .reduce((rs, r) => rs + Number(r.amount || 0), 0),
    0
  );
  const pendingLoansAll = loans
    .filter((l) => !l.is_returned)
    .reduce((s, l) => s + Math.max(0, Number(l.amount || 0) - Number(l.returned_amount || 0)), 0);

  const remaining = incomeTotal - paidExpenseTotal - lentThisMonth;
  const savingsRate = incomeTotal > 0 ? Math.round((savedPaid / incomeTotal) * 100) : 0;

  const prevKey = shiftMonthKey(monthKey, -1);
  const prevExps = state.expenses.filter((e) => e.month_key === prevKey);
  const prevCat = sumByCategoryPaid(prevExps);
  const prevSpentExSavings = prevCat.fixed + prevCat.leisure + prevCat.debt;
  const spentDeltaPct =
    prevSpentExSavings > 0
      ? Math.round(((spentExSavings - prevSpentExSavings) / prevSpentExSavings) * 100)
      : null;

  const topCatEntry = (['fixed', 'leisure', 'debt'] as ExpenseCategory[])
    .map((key) => ({ key, label: CATEGORY_META[key].label, amount: byCategoryPaid[key] }))
    .filter((x) => x.amount > 0)
    .sort((a, b) => b.amount - a.amount)[0] ?? null;

  const tips: CoachTip[] = [];
  if (incomeTotal === 0 && paidExpenseTotal === 0) {
    tips.push({
      id: 'empty',
      tone: 'plan',
      title: 'Mes listo para empezar',
      body: 'Guapa, cuando anotes tu primer ingreso o gasto pagado, aquí verás tu resumen y consejos hechos solo para ti.',
    });
  } else {
    const leisureCap = (incomeTotal * budget.pct_leisure) / 100;
    const fixedCap = (incomeTotal * budget.pct_fixed) / 100;
    const savingsTarget = (incomeTotal * budget.pct_savings) / 100;

    if (remaining < 0) {
      tips.push({
        id: 'over-remaining',
        tone: 'care',
        title: 'Un pequeño respiro',
        body: `Este mes te pasaste por ${formatEUR(Math.abs(remaining))}, guapa. Para recuperar calma, frena compritas no urgentes hasta el próximo ingreso.`,
      });
    } else if (leisureCap > 0 && byCategoryPaid.leisure > leisureCap) {
      const excess = byCategoryPaid.leisure - leisureCap;
      tips.push({
        id: 'leisure-high',
        tone: 'care',
        title: 'Ojito con el ocio',
        body: `En ocio llevas ${formatEUR(byCategoryPaid.leisure)} (${formatEUR(excess)} sobre tu meta). Prueba cambiar un gustito de la semana por un plan casero bonito.`,
      });
    } else if (fixedCap > 0 && byCategoryPaid.fixed + byCategoryPaid.debt > fixedCap) {
      tips.push({
        id: 'fixed-high',
        tone: 'plan',
        title: 'Tus fijos pesan un poco más',
        body: `Tus gastos fijos y deudas superan el ${budget.pct_fixed}% planeado. Revisar suscripciones o renegociar un servicio podría darte aire.`,
      });
    }

    if (incomeTotal > 0 && savingsRate >= budget.pct_savings) {
      tips.push({
        id: 'savings-win',
        tone: 'cheer',
        title: '¡Qué orgullo tu ahorro!',
        body: `Ya ahorraste ${formatEUR(savedPaid)} (${savingsRate}% de tus ingresos). Vas súper bien cuidando tu futuro.`,
      });
    } else if (savingsTarget > 0) {
      const missing = Math.max(0, savingsTarget - savedPaid);
      tips.push({
        id: 'savings-gap',
        tone: 'plan',
        title: 'Un pasito más para tu meta',
        body: `Si guardas ${formatEUR(missing)} más, llegas a tu meta de ahorro del ${budget.pct_savings}%. Incluso de a poquitos suma mucho.`,
      });
    }

    if (pendingLoansAll > 0) {
      tips.push({
        id: 'loans-pending',
        tone: 'care',
        title: 'Dinero por recuperar',
        body: `Tienes ${formatEUR(pendingLoansAll)} prestados pendientes de devolución. Cuando te paguen, márcalos como devueltos para que entren solitos a tu mes.`,
      });
    } else if (pendingExpenseTotal > 0) {
      tips.push({
        id: 'pending-bills',
        tone: 'plan',
        title: 'Pagos anotados por tachar',
        body: `Te quedan ${formatEUR(pendingExpenseTotal)} en gastos anotados sin pagar. No te preocupes: aún no restan de tu "Queda" hasta que los taches.`,
      });
    }

    if (tips.length < 3 && spentDeltaPct !== null) {
      if (spentDeltaPct <= -10) {
        tips.push({
          id: 'delta-good',
          tone: 'cheer',
          title: 'Gastaste menos que el mes pasado',
          body: `Bajaste tus gastos un ${Math.abs(spentDeltaPct)}% frente al mes anterior. ¡Mereces un aplauso enorme, bonita!`,
        });
      } else if (spentDeltaPct >= 15) {
        tips.push({
          id: 'delta-up',
          tone: 'care',
          title: 'Subida frente al mes pasado',
          body: `Tus gastos pagados subieron un ${spentDeltaPct}% vs. el mes anterior. Dale una miradita a "${topCatEntry?.label ?? 'Ocio'}" para ver qué se disparó.`,
        });
      }
    }
  }

  return {
    monthKey,
    incomeTotal,
    paidExpenseTotal,
    spentExSavings,
    savedPaid,
    pendingExpenseTotal,
    lentThisMonth,
    returnedThisMonth,
    pendingLoansAll,
    remaining,
    savingsRate,
    byCategoryPaid,
    prevSpentExSavings,
    spentDeltaPct,
    topCategory: topCatEntry,
    tips: tips.slice(0, 3),
  };
}

export function buildAnnualSummary(state: PuchitoDataState, year: number): AnnualSummary {
  const rows: AnnualMonthRow[] = [];
  const loans = state.loans ?? [];

  let incomeTotal = 0;
  let fixedTotal = 0;
  let leisureTotal = 0;
  let savingsTotal = 0;
  let debtTotal = 0;
  let lentTotal = 0;
  let returnedTotal = 0;

  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, '0')}`;
    const inc = state.incomes
      .filter((i) => i.month_key === key)
      .reduce((s, i) => s + Number(i.amount || 0), 0);
    const cats = sumByCategoryPaid(state.expenses.filter((e) => e.month_key === key));
    const spentExSavings = cats.fixed + cats.leisure + cats.debt;
    const paidTotal = spentExSavings + cats.savings;
    const lent = loans
      .filter((l) => l.month_key === key)
      .reduce((s, l) => s + Number(l.amount || 0), 0);
    const returned = loans.reduce(
      (s, l) =>
        s +
        l.repayments
          .filter((r) => r.month_key === key)
          .reduce((rs, r) => rs + Number(r.amount || 0), 0),
      0
    );
    const balance = inc - paidTotal - lent;

    rows.push({
      monthKey: key,
      monthIndex: m,
      label: MONTH_SHORT_ES[m - 1],
      income: Number(inc.toFixed(2)),
      fixed: Number(cats.fixed.toFixed(2)),
      leisure: Number(cats.leisure.toFixed(2)),
      savings: Number(cats.savings.toFixed(2)),
      debt: Number(cats.debt.toFixed(2)),
      spentExSavings: Number(spentExSavings.toFixed(2)),
      paidTotal: Number(paidTotal.toFixed(2)),
      lent: Number(lent.toFixed(2)),
      returned: Number(returned.toFixed(2)),
      balance: Number(balance.toFixed(2)),
    });

    incomeTotal += inc;
    fixedTotal += cats.fixed;
    leisureTotal += cats.leisure;
    savingsTotal += cats.savings;
    debtTotal += cats.debt;
    lentTotal += lent;
    returnedTotal += returned;
  }

  const spentExSavingsTotal = fixedTotal + leisureTotal + debtTotal;
  const paidTotal = spentExSavingsTotal + savingsTotal;
  const balanceTotal = incomeTotal - paidTotal - lentTotal;
  const pendingLoansAll = loans
    .filter((l) => !l.is_returned)
    .reduce((s, l) => s + Math.max(0, Number(l.amount || 0) - Number(l.returned_amount || 0)), 0);

  const activeRows = rows.filter((r) => r.income > 0 || r.paidTotal > 0 || r.lent > 0);
  const bestMonth =
    activeRows.length > 0
      ? [...activeRows].sort((a, b) => b.balance - a.balance)[0]
      : null;
  const highestSpendMonth =
    activeRows.length > 0
      ? [...activeRows].sort((a, b) => b.spentExSavings - a.spentExSavings)[0]
      : null;

  const topCategory =
    (
      [
        { key: 'fixed' as ExpenseCategory, label: CATEGORY_META.fixed.label, amount: fixedTotal },
        { key: 'leisure' as ExpenseCategory, label: CATEGORY_META.leisure.label, amount: leisureTotal },
        { key: 'debt' as ExpenseCategory, label: CATEGORY_META.debt.label, amount: debtTotal },
      ] as { key: ExpenseCategory; label: string; amount: number }[]
    )
      .filter((x) => x.amount > 0)
      .sort((a, b) => b.amount - a.amount)[0] ?? null;

  const tips: CoachTip[] = [];
  if (activeRows.length === 0) {
    tips.push({
      id: 'year-empty',
      tone: 'plan',
      title: `Tu año ${year} te espera`,
      body: 'A medida que registres tus meses, aquí se armará solito el resumen de todo el año con tus logros y consejos.',
    });
  } else {
    if (savingsTotal > 0) {
      const rate = incomeTotal > 0 ? Math.round((savingsTotal / incomeTotal) * 100) : 0;
      tips.push({
        id: 'year-save',
        tone: 'cheer',
        title: `¡Lograste ahorrar ${formatEUR(savingsTotal)}!`,
        body: `En ${year} apartaste el ${rate}% de tus ingresos. Cada eurito guardado te acerca a tus metas del corcho.`,
      });
    }
    if (topCategory) {
      const pct = spentExSavingsTotal > 0 ? Math.round((topCategory.amount / spentExSavingsTotal) * 100) : 0;
      tips.push({
        id: 'year-top',
        tone: 'plan',
        title: `Tu mayor gasto del año: ${topCategory.label}`,
        body: `Concentró ${formatEUR(topCategory.amount)} (${pct}% de tu gasto). Recortar solo un 10% el próximo año te regalaría ${formatEUR(topCategory.amount * 0.1)} extra.`,
      });
    }
    if (highestSpendMonth && highestSpendMonth.spentExSavings > 0) {
      tips.push({
        id: 'year-peak',
        tone: 'care',
        title: `Mes más movido: ${highestSpendMonth.label}`,
        body: `En ${highestSpendMonth.label} gastaste ${formatEUR(highestSpendMonth.spentExSavings)}. Prever un pequeño colchón para esa época te quitará cualquier estrés.`,
      });
    }
  }

  return {
    year,
    rows,
    incomeTotal: Number(incomeTotal.toFixed(2)),
    fixedTotal: Number(fixedTotal.toFixed(2)),
    leisureTotal: Number(leisureTotal.toFixed(2)),
    savingsTotal: Number(savingsTotal.toFixed(2)),
    debtTotal: Number(debtTotal.toFixed(2)),
    spentExSavingsTotal: Number(spentExSavingsTotal.toFixed(2)),
    paidTotal: Number(paidTotal.toFixed(2)),
    lentTotal: Number(lentTotal.toFixed(2)),
    returnedTotal: Number(returnedTotal.toFixed(2)),
    pendingLoansAll: Number(pendingLoansAll.toFixed(2)),
    balanceTotal: Number(balanceTotal.toFixed(2)),
    bestMonth,
    highestSpendMonth,
    topCategory,
    tips: tips.slice(0, 3),
  };
}

export function getAvailableYears(state: PuchitoDataState, fallbackMonthKey: string): number[] {
  const years = new Set<number>([parseMonthKey(fallbackMonthKey).year]);
  for (const b of state.budgetMonths) years.add(parseMonthKey(b.month_key).year);
  for (const i of state.incomes) years.add(parseMonthKey(i.month_key).year);
  for (const e of state.expenses) years.add(parseMonthKey(e.month_key).year);
  for (const l of state.loans ?? []) years.add(parseMonthKey(l.month_key).year);
  return Array.from(years).sort((a, b) => a - b);
}

export function buildShortNotificationSummary(state: PuchitoDataState, monthKey: string): string {
  const m = buildMonthlySummary(state, monthKey);
  const parts = [
    `Ingresos: ${formatEUR(m.incomeTotal)}`,
    `Gastado: ${formatEUR(m.paidExpenseTotal)}`,
  ];
  if (m.lentThisMonth > 0) parts.push(`Prestaste: ${formatEUR(m.lentThisMonth)}`);
  if (m.returnedThisMonth > 0) parts.push(`Te devolvieron: ${formatEUR(m.returnedThisMonth)}`);
  const tip = m.tips[0]?.title ? ` · ${m.tips[0].title}` : '';
  return `${parts.join(' · ')}${tip}`;
}
