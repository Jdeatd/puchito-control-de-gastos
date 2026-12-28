import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Check,
  HandCoins,
  Pencil,
  Plus,
  Repeat,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_META, type Expense, type ExpenseCategory, type Loan } from '../types/finance';
import { formatEUR, formatMonthShort, formatMonthTitle } from '../lib/format';
import { getPlannedAmount } from '../lib/financialCoach';
import { hapticLight, hapticSuccess } from '../lib/haptics';
import { usePuchitoStore } from '../store/usePuchitoStore';
import { PokemonAvatar } from './PokemonAvatar';
import { AnimatedEuro } from './AnimatedEuro';
import { SnorlaxChart } from './SnorlaxChart';
import { BottomSheetModal } from './BottomSheetModal';
import type { QuickAddMode } from './QuickAddModal';

interface NotebookViewProps {
  onOpenQuickAdd: (preset?: {
    mode?: QuickAddMode;
    category?: ExpenseCategory;
    dueDay?: number | null;
  }) => void;
}

const FILTER_OPTIONS: { id: 'all' | ExpenseCategory; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'fixed', label: 'Fijos' },
  { id: 'leisure', label: 'Ocio' },
  { id: 'savings', label: 'Ahorros' },
  { id: 'debt', label: 'Deudas' },
];

interface InlineEuroInputProps {
  expense: Expense;
  onCommit: (nextAmount: number) => void;
}

function InlineEuroInput({ expense, onCommit }: InlineEuroInputProps) {
  const [draft, setDraft] = useState(String(expense.actual_amount));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(String(expense.actual_amount));
    }
  }, [expense.actual_amount, focused]);

  const commit = () => {
    setFocused(false);
    const cleaned = draft.trim().replace(',', '.');
    const parsed = cleaned === '' ? 0 : parseFloat(cleaned);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setDraft(String(expense.actual_amount));
      return;
    }
    const rounded = Math.round(parsed * 100) / 100;
    if (rounded !== expense.actual_amount) {
      onCommit(rounded);
    }
    setDraft(String(rounded));
  };

  const overBudget =
    expense.is_paid && expense.actual_amount > expense.budget_amount && expense.budget_amount > 0;

  return (
    <div className="flex shrink-0 flex-col items-end">
      <div
        className={`debossed-input flex h-9 w-[82px] items-center rounded-xl px-2 ${
          !expense.is_paid ? 'opacity-75' : ''
        }`}
      >
        <input
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          aria-label={`Importe de ${expense.title}`}
          value={draft}
          onFocus={(e) => {
            setFocused(true);
            e.target.select();
          }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              (e.target as HTMLInputElement).blur();
            }
          }}
          className={`w-full bg-transparent text-right text-[14px] font-bold focus:outline-none tabular-nums ${
            overBudget
              ? 'text-[#8F1D32] dark:text-[#F07A8E]'
              : 'text-[#1C1C1E] dark:text-[#F3F1F8]'
          }`}
        />
        <span className="ml-0.5 text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">€</span>
      </div>
      <span className="mt-0.5 pr-1 text-[10px] font-bold text-[#5C5C62] tabular-nums dark:text-[#9890AE]">
        {expense.is_paid ? `plan ${formatEUR(expense.budget_amount)}` : 'pendiente'}
      </span>
    </div>
  );
}

export function NotebookView({ onOpenQuickAdd }: NotebookViewProps) {
  const {
    state,
    currentMonthKey,
    currentBudget,
    currentIncomes,
    currentExpenses,
    toggleExpensePaid,
    updateExpense,
    deleteExpense,
    restoreExpense,
    updateBudgetPercentages,
    addIncome,
    updateIncome,
    deleteIncome,
    restoreIncome,
    updateLoan,
    addLoanRepayment,
    toggleLoanReturned,
    deleteLoan,
    restoreLoan,
    showUndoToast,
    showNotice,
  } = usePuchitoStore();

  const [ledgerTab, setLedgerTab] = useState<'expenses' | 'loans'>('expenses');
  const [filter, setFilter] = useState<'all' | ExpenseCategory>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [editingPct, setEditingPct] = useState(false);
  const [pctFixed, setPctFixed] = useState(currentBudget.pct_fixed);
  const [pctLeisure, setPctLeisure] = useState(currentBudget.pct_leisure);
  const [pctSavings, setPctSavings] = useState(currentBudget.pct_savings);
  const [showIncomesModal, setShowIncomesModal] = useState(false);
  const [newIncomeLabel, setNewIncomeLabel] = useState('');
  const [newIncomeAmount, setNewIncomeAmount] = useState('');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);
  const [repayingLoan, setRepayingLoan] = useState<Loan | null>(null);
  const [repayAmount, setRepayAmount] = useState('');
  const [repayNote, setRepayNote] = useState('');
  const [celebrationMsg, setCelebrationMsg] = useState<string | null>(null);

  const totalIncome = useMemo(
    () => currentIncomes.reduce((s, i) => s + i.amount, 0),
    [currentIncomes]
  );

  // Only PAID expenses count toward Gastado, bars, Snorlax, and Queda!
  const totalBudget = useMemo(
    () => currentExpenses.reduce((s, e) => s + e.budget_amount, 0),
    [currentExpenses]
  );

  const totalActualPaid = useMemo(
    () => currentExpenses.filter((e) => e.is_paid).reduce((s, e) => s + e.actual_amount, 0),
    [currentExpenses]
  );

  const totalPendingExpenses = useMemo(
    () => currentExpenses.filter((e) => !e.is_paid).reduce((s, e) => s + getPlannedAmount(e), 0),
    [currentExpenses]
  );

  const loans = state.loans ?? [];

  const totalLentThisMonth = useMemo(
    () => loans.filter((l) => l.month_key === currentMonthKey).reduce((s, l) => s + l.amount, 0),
    [loans, currentMonthKey]
  );

  const pendingLoans = useMemo(
    () =>
      loans
        .filter((l) => !l.is_returned)
        .sort((a, b) => (a.due_date || '9999-99-99').localeCompare(b.due_date || '9999-99-99')),
    [loans]
  );

  const returnedLoans = useMemo(
    () => loans.filter((l) => l.is_returned).sort((a, b) => b.lent_date.localeCompare(a.lent_date)),
    [loans]
  );

  const totalPendingLoansAll = useMemo(
    () => pendingLoans.reduce((s, l) => s + Math.max(0, l.amount - l.returned_amount), 0),
    [pendingLoans]
  );

  const remaining = totalIncome - totalActualPaid - totalLentThisMonth;
  const spentRatio = totalIncome > 0 ? (totalActualPaid + totalLentThisMonth) / totalIncome : 0;

  const byCategory = useMemo(() => {
    const sums: Record<ExpenseCategory, number> = {
      fixed: 0,
      leisure: 0,
      savings: 0,
      debt: 0,
    };
    for (const e of currentExpenses) {
      if (e.is_paid) {
        sums[e.category] += e.actual_amount;
      }
    }
    return sums;
  }, [currentExpenses]);

  // Stable order: NEVER jump rows to the bottom when checked/unchecked!
  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = currentExpenses.filter((e) => {
      if (filter !== 'all' && e.category !== filter) return false;
      if (q && !e.title.toLowerCase().includes(q) && !(e.note ?? '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      const dayDiff = (a.due_day ?? 32) - (b.due_day ?? 32);
      if (dayDiff !== 0) return dayDiff;
      return a.title.localeCompare(b.title);
    });
  }, [currentExpenses, filter, searchQuery]);

  const filteredPendingLoans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pendingLoans;
    return pendingLoans.filter(
      (l) => l.person.toLowerCase().includes(q) || l.concept.toLowerCase().includes(q)
    );
  }, [pendingLoans, searchQuery]);

  const filteredReturnedLoans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return returnedLoans;
    return returnedLoans.filter(
      (l) => l.person.toLowerCase().includes(q) || l.concept.toLowerCase().includes(q)
    );
  }, [returnedLoans, searchQuery]);

  const moodChip = useMemo(() => {
    if (remaining < 0) {
      return {
        id: 143,
        label: 'Sobre límite',
        cls: 'bg-[#F7D7DC] text-[#6E1627] border-[#D1546A] dark:bg-[#381F24] dark:text-[#FCE3E7] dark:border-[#D1546A]',
      };
    }
    if (spentRatio > 0.85) {
      return {
        id: 175,
        label: 'Casi al límite',
        cls: 'bg-[#F5E8C8] text-[#5E400C] border-[#D4B161] dark:bg-[#332B1A] dark:text-[#F5E8C8] dark:border-[#C9922A]',
      };
    }
    return {
      id: 25,
      label: 'En tu plan',
      cls: 'bg-[#D5EFE3] text-[#144D33] border-[#4CA37A] dark:bg-[#1C2E26] dark:text-[#DCF5E8] dark:border-[#46A378]',
    };
  }, [remaining, spentRatio]);

  const paidCount = currentExpenses.filter((e) => e.is_paid).length;
  const pctSum = pctFixed + pctLeisure + pctSavings;

  const handleTogglePaid = async (id: string) => {
    hapticLight();
    const res = await toggleExpensePaid(id);
    if (res.allRecurringPaid) {
      hapticSuccess();
      confetti({
        particleCount: 55,
        spread: 62,
        origin: { y: 0.72 },
        colors: ['#CC6652', '#C9922A', '#3E966D', '#6874C4', '#F5E8C8'],
      });
      setCelebrationMsg('¡Fijos del mes pagados!');
      setTimeout(() => setCelebrationMsg(null), 3200);
    }
  };

  const handleDeleteExpense = async (expense: Expense) => {
    hapticLight();
    await deleteExpense(expense.id);
    showUndoToast(`Eliminado: ${expense.title}`, () => {
      void restoreExpense(expense);
    });
  };

  const handleDeleteIncome = async (inc: (typeof currentIncomes)[number]) => {
    hapticLight();
    await deleteIncome(inc.id);
    showUndoToast(`Ingreso quitado: ${inc.label}`, () => {
      void restoreIncome(inc);
    });
  };

  const handleToggleLoanReturned = async (loan: Loan) => {
    hapticLight();
    const res = await toggleLoanReturned(loan.id, currentMonthKey);
    if (res.returnedNow) {
      hapticSuccess();
      confetti({
        particleCount: 45,
        spread: 58,
        origin: { y: 0.68 },
        colors: ['#3E966D', '#D5EFE3', '#6874C4', '#F5E8C8'],
      });
      showNotice(`Sumado +${formatEUR(res.amountDelta)} a Ingresos de ${formatMonthShort(currentMonthKey)}`);
    } else {
      showNotice(`"${loan.person}" volvió a pendiente`);
    }
  };

  const handleOpenRepay = (loan: Loan) => {
    const pending = Math.max(0, Number((loan.amount - loan.returned_amount).toFixed(2)));
    setRepayingLoan(loan);
    setRepayAmount(String(pending));
    setRepayNote('');
  };

  const handleSubmitRepay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repayingLoan) return;
    const val = parseFloat(repayAmount.replace(',', '.'));
    if (!Number.isFinite(val) || val <= 0) return;
    const res = await addLoanRepayment(repayingLoan.id, val, currentMonthKey, undefined, repayNote.trim() || undefined);
    hapticSuccess();
    setRepayingLoan(null);
    if (res.incomeAdded > 0) {
      showNotice(
        res.completed
          ? `¡Pagado completo! +${formatEUR(res.incomeAdded)} a Ingresos`
          : `Abono +${formatEUR(res.incomeAdded)} sumado a Ingresos`
      );
    }
  };

  const handleDeleteLoan = async (loan: Loan) => {
    hapticLight();
    await deleteLoan(loan.id);
    showUndoToast(`Préstamo borrado: ${loan.person}`, () => {
      void restoreLoan(loan);
    });
  };

  const openPctEditor = () => {
    setPctFixed(currentBudget.pct_fixed);
    setPctLeisure(currentBudget.pct_leisure);
    setPctSavings(currentBudget.pct_savings);
    setEditingPct(true);
  };

  const savePct = async () => {
    if (Math.abs(pctSum - 100) > 0.01) return;
    await updateBudgetPercentages(currentMonthKey, pctFixed, pctLeisure, pctSavings);
    setEditingPct(false);
  };

  const handleAddIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(newIncomeAmount.replace(',', '.'));
    if (!newIncomeLabel.trim() || !Number.isFinite(amount) || amount <= 0) return;
    await addIncome({
      month_key: currentMonthKey,
      label: newIncomeLabel.trim(),
      amount,
      day_of_month: new Date().getDate(),
    });
    hapticSuccess();
    setNewIncomeLabel('');
    setNewIncomeAmount('');
  };

  const handleSaveExpenseEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExpense) return;
    await updateExpense(editingExpense);
    setEditingExpense(null);
  };

  const handleSaveLoanEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLoan) return;
    await updateLoan(editingLoan);
    setEditingLoan(null);
  };

  return (
    <div className="space-y-3.5">
      {/* Celebration toast */}
      <AnimatePresence>
        {celebrationMsg && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            className="flex items-center gap-2 rounded-2xl border-2 border-[#4CA37A] bg-[#D5EFE3] px-3.5 py-2.5 text-xs font-bold text-[#144D33] dark:border-[#46A378] dark:bg-[#1C2E26] dark:text-[#DCF5E8]"
          >
            <PokemonAvatar id={25} mode="sprite" size={30} />
            <span>{celebrationMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Summary Hero */}
      <section className="paper-card relative overflow-hidden rounded-[28px] p-4 sm:p-5">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-[26px] font-semibold leading-tight text-[#1C1C1E] dark:text-[#F3F1F8]">
              {formatMonthTitle(currentMonthKey)}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={openPctEditor}
                aria-label="Ajustar regla de presupuesto"
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border-2 px-2.5 py-0.5 text-[11px] font-bold transition active:scale-95 ${moodChip.cls}`}
              >
                <PokemonAvatar id={moodChip.id} mode="sprite" size={22} />
                {moodChip.label}
              </button>
              {totalPendingLoansAll > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    hapticLight();
                    setLedgerTab('loans');
                  }}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border-2 border-[#8A94D6] bg-[#E3E6F8] px-2.5 py-0.5 text-[11px] font-bold text-[#232B66] transition active:scale-95 tabular-nums dark:border-[#6874C4] dark:bg-[#222538] dark:text-[#E6E9FA]"
                >
                  <HandCoins className="h-3 w-3" aria-hidden="true" />
                  Te deben {formatEUR(totalPendingLoansAll)}
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={openPctEditor}
            aria-label="Regla 50/30/20"
            className="liquid-pill flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold text-[#1C1C1E] transition active:scale-95 tabular-nums dark:text-[#F3F1F8]"
          >
            <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
            {currentBudget.pct_fixed}/{currentBudget.pct_leisure}/{currentBudget.pct_savings}
          </button>
        </div>

        {/* Distinct Mid-Tone Editorial Boxes + Snorlax */}
        <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[1.25fr_1fr]">
          <div className="space-y-2.5">
            {/* Box 1: Ingresos */}
            <button
              type="button"
              onClick={() => setShowIncomesModal(true)}
              className="flex w-full cursor-pointer items-center justify-between rounded-2xl border-2 border-[#8A94D6] bg-[#E3E6F8] px-3.5 py-2.5 text-left text-[#232B66] shadow-xs transition hover:brightness-97 active:scale-[0.99] dark:border-[#7B6AC4] dark:bg-[#26213C] dark:text-[#EDE8FF]"
            >
              <div className="flex items-baseline gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wide opacity-85">
                  Ingresos
                </span>
                <AnimatedEuro
                  value={totalIncome}
                  className="font-display text-[22px] font-semibold"
                />
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#232B66] px-2.5 py-1 text-[11px] font-bold text-white dark:bg-[#7B6AC4] dark:text-[#151221]">
                <Pencil className="h-3 w-3" aria-hidden="true" />
                Editar
              </span>
            </button>

            {/* Box 2 (Gastado pagado) + Box 3 (Queda) */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenQuickAdd({ mode: 'expense' })}
                className="group flex cursor-pointer flex-col items-start rounded-2xl border-2 border-[#D97B66] bg-[#F8E0DA] px-3 py-2.5 text-left text-[#6B2416] shadow-xs transition hover:brightness-97 active:scale-[0.98] dark:border-[#CC6470] dark:bg-[#362027] dark:text-[#FDE4E8]"
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="text-[11px] font-bold">Gastado</span>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#6B2416] px-1.5 py-0.5 text-[10px] font-bold text-white dark:bg-[#CC6470] dark:text-[#1E1115]">
                    <Plus className="h-2.5 w-2.5" aria-hidden="true" />
                    Anotar
                  </span>
                </div>
                <AnimatedEuro
                  value={totalActualPaid}
                  className="font-display mt-1.5 text-[23px] font-semibold leading-none"
                />
                {totalPendingExpenses > 0 && (
                  <span className="mt-1 text-[10px] font-bold opacity-85 tabular-nums">
                    Por pagar: {formatEUR(totalPendingExpenses)}
                  </span>
                )}
                {totalLentThisMonth > 0 && (
                  <span className="mt-0.5 text-[10px] font-bold opacity-85 tabular-nums">
                    Prestado: {formatEUR(totalLentThisMonth)}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onOpenQuickAdd({ mode: 'expense', category: 'savings' })}
                className={`flex cursor-pointer flex-col items-start rounded-2xl border-2 px-3 py-2.5 text-left shadow-xs transition hover:brightness-97 active:scale-[0.98] ${
                  remaining >= 0
                    ? 'border-[#4CA37A] bg-[#D5EFE3] text-[#144D33] dark:border-[#42A882] dark:bg-[#1A2F2A] dark:text-[#D8F7EB]'
                    : 'border-[#D1546A] bg-[#F7D7DC] text-[#6E1627] dark:border-[#D45774] dark:bg-[#3A1E28] dark:text-[#FCE3E8]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="text-[11px] font-bold">Queda</span>
                  <span
                    className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white ${
                      remaining >= 0
                        ? 'bg-[#144D33] dark:bg-[#42A882] dark:text-[#0E211A]'
                        : 'bg-[#6E1627] dark:bg-[#D45774] dark:text-[#240D15]'
                    }`}
                  >
                    <Plus className="h-2.5 w-2.5" aria-hidden="true" />
                    Ahorrar
                  </span>
                </div>
                <AnimatedEuro
                  value={remaining}
                  className="font-display mt-1.5 text-[23px] font-semibold leading-none"
                />
                <span className="mt-1 text-[10px] font-bold opacity-80">
                  Solo cuenta lo pagado
                </span>
              </button>
            </div>

            {/* Distinct 50/30/20 bars (paid only) */}
            <div className="space-y-1.5 rounded-2xl border border-[#DFDDD5] bg-[#F6F5F0] p-2.5 dark:border-[#39334F] dark:bg-[#1B1826]">
              {(
                [
                  {
                    label: `Fijos ${currentBudget.pct_fixed}%`,
                    actual: byCategory.fixed + byCategory.debt,
                    target: (totalIncome * currentBudget.pct_fixed) / 100,
                    color: '#CC6652',
                  },
                  {
                    label: `Ocio ${currentBudget.pct_leisure}%`,
                    actual: byCategory.leisure,
                    target: (totalIncome * currentBudget.pct_leisure) / 100,
                    color: '#C9922A',
                  },
                  {
                    label: `Ahorro ${currentBudget.pct_savings}%`,
                    actual: byCategory.savings,
                    target: (totalIncome * currentBudget.pct_savings) / 100,
                    color: '#3E966D',
                  },
                ] as const
              ).map((bar) => {
                const pct = bar.target > 0 ? Math.min(100, (bar.actual / bar.target) * 100) : 0;
                return (
                  <div key={bar.label} className="space-y-0.5">
                    <div className="flex justify-between text-[11px] font-bold text-[#3A3A3E] dark:text-[#DCDCDE]">
                      <span>{bar.label}</span>
                      <span className="tabular-nums">
                        {formatEUR(bar.actual)} / {formatEUR(bar.target)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#DFDDD5] dark:bg-[#312C45]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                        style={{ backgroundColor: bar.color }}
                        className="h-full rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <SnorlaxChart
            byCategory={byCategory}
            totalActual={totalActualPaid}
            spentPct={totalIncome > 0 ? Math.round(spentRatio * 100) : 0}
          />
        </div>
      </section>

      {/* Ledger Category Filter Pills (shown when on Gastos tab) */}
      {ledgerTab === 'expenses' && (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  hapticLight();
                  setFilter(opt.id);
                }}
                className={`relative min-h-[36px] shrink-0 cursor-pointer rounded-full border-2 px-3.5 text-xs font-bold transition active:scale-95 ${
                  active
                    ? 'border-[#1C1C1E] bg-[#FFFFFF] text-[#1C1C1E] shadow-xs dark:border-[#6874C4] dark:bg-[#25283C] dark:text-[#F3F1F8]'
                    : 'border-[#DFDDD5] bg-[#F6F5F0] text-[#5C5C62] dark:border-[#39334F] dark:bg-[#211E2D] dark:text-[#ABA4BF]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Ledger Card: Gastos | Préstamos */}
      <section className="paper-card overflow-hidden rounded-[28px]">
        <div className="space-y-2 border-b-2 border-dashed border-[#DFDDD5] px-3.5 py-3 dark:border-[#39334F] sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1 rounded-2xl bg-[#EFEDE7] p-0.5 dark:bg-[#13111A]">
              <button
                type="button"
                onClick={() => {
                  hapticLight();
                  setLedgerTab('expenses');
                }}
                className={`cursor-pointer whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[11.5px] font-bold transition tabular-nums ${
                  ledgerTab === 'expenses'
                    ? 'bg-white text-[#1C1C1E] shadow-xs dark:bg-[#312C45] dark:text-[#F3F1F8]'
                    : 'text-[#5C5C62] dark:text-[#ABA4BF]'
                }`}
              >
                Gastos {paidCount}/{currentExpenses.length}
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticLight();
                  setLedgerTab('loans');
                }}
                className={`flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[11.5px] font-bold transition tabular-nums ${
                  ledgerTab === 'loans'
                    ? 'bg-[#E3E6F8] text-[#232B66] shadow-xs dark:bg-[#2B2446] dark:text-[#EDE8FF]'
                    : 'text-[#5C5C62] dark:text-[#ABA4BF]'
                }`}
              >
                Préstamos {pendingLoans.length > 0 ? `(${pendingLoans.length})` : ''}
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen((prev) => {
                    if (prev) setSearchQuery('');
                    return !prev;
                  });
                }}
                aria-label="Buscar"
                className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition active:scale-90 ${
                  searchOpen
                    ? 'border-[#3E966D] bg-[#D5EFE3] text-[#144D33] dark:bg-[#1C2E26] dark:text-[#DCF5E8]'
                    : 'border-[#DFDDD5] bg-[#F6F5F0] text-[#5C5C62] dark:border-[#39334F] dark:bg-[#1B1826] dark:text-[#ABA4BF]'
                }`}
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenQuickAdd({
                    mode: ledgerTab === 'loans' ? 'loan' : 'expense',
                    category: filter === 'all' ? 'fixed' : filter,
                  })
                }
                className={`flex min-h-[36px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-3 text-xs font-bold text-white shadow-xs transition hover:brightness-105 active:scale-95 ${
                  ledgerTab === 'loans' ? 'bg-[#6874C4]' : 'bg-[#3E966D]'
                }`}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Añadir
              </button>
            </div>
          </div>

          <AnimatePresence>
            {searchOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="debossed-input flex items-center gap-2 rounded-xl px-3 py-2">
                  <Search className="h-3.5 w-3.5 shrink-0 text-[#5C5C62] dark:text-[#ABA4BF]" />
                  <input
                    type="text"
                    placeholder={
                      ledgerTab === 'loans' ? 'Buscar persona o motivo...' : 'Buscar gasto...'
                    }
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-transparent text-xs font-bold text-[#1C1C1E] placeholder:text-[#8E8E93] focus:outline-none dark:text-[#F3F1F8]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Limpiar búsqueda"
                      className="cursor-pointer text-[#5C5C62] dark:text-[#ABA4BF]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {ledgerTab === 'expenses' ? (
          <>
            <div>
              <AnimatePresence initial={false}>
                {filteredExpenses.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 px-6 py-9 text-center">
                    <PokemonAvatar id={172} mode="artwork" size={58} />
                    <p className="text-sm font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                      {searchQuery ? 'Sin resultados para tu búsqueda' : 'Sin gastos aquí'}
                    </p>
                  </div>
                ) : (
                  filteredExpenses.map((expense, idx) => {
                    const meta = CATEGORY_META[expense.category];
                    return (
                      <motion.div
                        key={expense.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -16 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className={`flex items-center gap-1.5 px-2.5 py-2.5 sm:px-4 ${
                          idx > 0 ? 'perforated-divider' : ''
                        } ${expense.is_paid ? 'bg-[#F0EFE9]/70 dark:bg-[#1B1826]/80' : ''}`}
                      >
                        <button
                          type="button"
                          onClick={() => void handleTogglePaid(expense.id)}
                          aria-label={
                            expense.is_paid
                              ? `Desmarcar ${expense.title}`
                              : `Pagar ${expense.title}`
                          }
                          aria-pressed={expense.is_paid}
                          className="flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl transition active:scale-90"
                        >
                          <motion.span
                            animate={{
                              scale: expense.is_paid ? [1, 1.16, 1] : 1,
                              backgroundColor: expense.is_paid ? '#3E966D' : 'transparent',
                              borderColor: expense.is_paid ? '#3E966D' : '#8E8E93',
                            }}
                            transition={{ duration: 0.22 }}
                            className="flex h-5.5 w-5.5 items-center justify-center rounded-lg border-2"
                          >
                            {expense.is_paid && (
                              <Check
                                className="h-3.5 w-3.5 text-white"
                                strokeWidth={3}
                                aria-hidden="true"
                              />
                            )}
                          </motion.span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setEditingExpense(expense)}
                          className="min-w-0 flex-1 cursor-pointer pr-1 text-left"
                        >
                          <div className="flex items-center gap-1">
                            <span className="relative inline-block max-w-full truncate text-[14px] font-bold text-[#1C1C1E] dark:text-[#F3F1F8]">
                              <span className={expense.is_paid ? 'opacity-55' : ''}>
                                {expense.title}
                              </span>
                              <motion.span
                                aria-hidden="true"
                                initial={false}
                                animate={{ scaleX: expense.is_paid ? 1 : 0 }}
                                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                                className="pointer-events-none absolute inset-x-0 top-1/2 h-[2px] origin-left -translate-y-1/2 rounded-full bg-[#CC6652]"
                              />
                            </span>
                            {expense.is_recurring && (
                              <Repeat
                                className="h-3 w-3 shrink-0 text-[#6874C4]"
                                aria-label="Mensual"
                              />
                            )}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span
                              style={{
                                backgroundColor: meta.bg,
                                color: meta.text,
                                borderColor: meta.border,
                              }}
                              className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold leading-none"
                            >
                              {meta.shortLabel}
                            </span>
                            {expense.due_day && (
                              <span className="text-[11px] font-bold text-[#5C5C62] tabular-nums dark:text-[#ABA4BF]">
                                Día {expense.due_day}
                              </span>
                            )}
                          </div>
                        </button>

                        <InlineEuroInput
                          expense={expense}
                          onCommit={(nextAmount) =>
                            void updateExpense({ ...expense, actual_amount: nextAmount })
                          }
                        />

                        <button
                          type="button"
                          onClick={() => void handleDeleteExpense(expense)}
                          aria-label={`Eliminar ${expense.title}`}
                          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#7A7A82] transition hover:bg-[#F6DDD7] hover:text-[#6B2416] active:scale-90 dark:text-[#9890AE] dark:hover:bg-[#332120] dark:hover:text-[#F07A8E]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </motion.div>
                    );
                  })
                )}
              </AnimatePresence>
            </div>

            <div className="perforated-divider bg-[#F2F1EC] px-4 py-3 dark:bg-[#1B1826] sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#5C5C62] tabular-nums dark:text-[#ABA4BF]">
                <span>Plan {formatEUR(totalBudget)}</span>
                <span>Pagado {formatEUR(totalActualPaid)}</span>
                {totalPendingExpenses > 0 && (
                  <span className="text-[#8F4B16] dark:text-[#E2B466]">
                    Por pagar {formatEUR(totalPendingExpenses)}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between rounded-xl border-2 border-[#DFDDD5] bg-[#FFFFFF] px-3 py-2 text-sm font-bold dark:border-[#39334F] dark:bg-[#211E2D]">
                <span className="text-[#1C1C1E] dark:text-[#F3F1F8]">Queda</span>
                <AnimatedEuro
                  value={remaining}
                  className={
                    remaining >= 0
                      ? 'text-[#144D33] dark:text-[#5DC293]'
                      : 'text-[#6E1627] dark:text-[#F07A8E]'
                  }
                />
              </div>
            </div>
          </>
        ) : (
          /* Préstamos Tab */
          <>
            <div className="px-3 py-2.5 sm:px-4">
              {filteredPendingLoans.length === 0 && filteredReturnedLoans.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
                  <PokemonAvatar id={113} mode="artwork" size={58} />
                  <p className="text-sm font-bold text-[#1C1C1E] dark:text-[#F3F1F8]">
                    Sin préstamos anotados
                  </p>
                  <p className="max-w-xs text-xs font-semibold text-[#5C5C62] dark:text-[#ABA4BF]">
                    Cuando prestes plata a tu mamá, tía o amiga, anótalo aquí para no olvidar cuánto fue. Al devolverte, se tacha y suma a tus ingresos.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredPendingLoans.map((loan) => {
                    const pending = Math.max(
                      0,
                      Number((loan.amount - loan.returned_amount).toFixed(2))
                    );
                    const pct =
                      loan.amount > 0 ? Math.min(100, (loan.returned_amount / loan.amount) * 100) : 0;
                    return (
                      <div
                        key={loan.id}
                        className="rounded-2xl border-2 border-[#BDC4EB] bg-[#F5F6FC] p-3 dark:border-[#4D5691] dark:bg-[#222538]"
                      >
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => void handleToggleLoanReturned(loan)}
                            aria-label={`Marcar devuelto préstamo de ${loan.person}`}
                            className="mt-0.5 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl transition active:scale-90"
                          >
                            <span className="flex h-5.5 w-5.5 items-center justify-center rounded-lg border-2 border-[#6874C4] bg-white dark:bg-[#1A1C2B]" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setEditingLoan(loan)}
                            className="min-w-0 flex-1 cursor-pointer text-left"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="truncate text-[15px] font-bold text-[#1C1C1E] dark:text-[#F3F1F8]">
                                {loan.person}
                              </span>
                              <span className="shrink-0 text-[15px] font-bold text-[#232B66] tabular-nums dark:text-[#E6E9FA]">
                                {formatEUR(pending)}
                              </span>
                            </div>
                            <p className="truncate text-xs font-semibold text-[#5C5C62] dark:text-[#ABA4BF]">
                              {loan.concept} · Prestado el {loan.lent_date}
                              {loan.returned_amount > 0
                                ? ` · Ya volvió ${formatEUR(loan.returned_amount)}`
                                : ''}
                            </p>
                            {loan.due_date && (
                              <span className="mt-1 inline-block rounded-full bg-[#F5E8C8] px-2 py-0.5 text-[10px] font-bold text-[#5E400C] dark:bg-[#332B1A] dark:text-[#F5E8C8]">
                                Recordar: {loan.due_date}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleDeleteLoan(loan)}
                            aria-label={`Eliminar préstamo de ${loan.person}`}
                            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#7A7A82] hover:bg-[#F6DDD7] hover:text-[#6B2416]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        {loan.returned_amount > 0 && (
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#DCE0F4] dark:bg-[#171926]">
                            <div
                              className="h-full rounded-full bg-[#3E966D]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        )}

                        <div className="mt-2.5 flex gap-2 pl-11">
                          <button
                            type="button"
                            onClick={() => handleOpenRepay(loan)}
                            className="liquid-pill min-h-[34px] flex-1 cursor-pointer rounded-xl px-2.5 text-[11px] font-bold text-[#232B66] transition active:scale-95 dark:text-[#E6E9FA]"
                          >
                            + Abono parcial
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleLoanReturned(loan)}
                            className="min-h-[34px] flex-1 cursor-pointer rounded-xl bg-[#3E966D] px-2.5 text-[11px] font-bold text-white shadow-xs transition active:scale-95"
                          >
                            Ya me devolvió
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {filteredReturnedLoans.length > 0 && (
                    <div className="pt-2">
                      <p className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-wide text-[#5C5C62] dark:text-[#ABA4BF]">
                        Devueltos ({filteredReturnedLoans.length})
                      </p>
                      <div className="space-y-1.5">
                        {filteredReturnedLoans.map((loan) => (
                          <div
                            key={loan.id}
                            className="flex items-center gap-2 rounded-2xl border border-[#DFDDD5] bg-[#F0EFE9]/75 px-2.5 py-2 dark:border-[#39334F] dark:bg-[#1B1826]/80"
                          >
                            <button
                              type="button"
                              onClick={() => void handleToggleLoanReturned(loan)}
                              aria-label={`Marcar pendiente préstamo de ${loan.person}`}
                              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#3E966D] text-white"
                            >
                              <Check className="h-4 w-4" strokeWidth={3} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingLoan(loan)}
                              className="min-w-0 flex-1 cursor-pointer text-left"
                            >
                              <span className="block truncate text-sm font-bold text-[#5C5C62] line-through dark:text-[#ABA4BF]">
                                {loan.person} · {loan.concept}
                              </span>
                              <span className="block text-[10.5px] font-semibold text-[#144D33] dark:text-[#5DC293]">
                                Devuelto · sumado a ingresos
                              </span>
                            </button>
                            <span className="shrink-0 text-sm font-bold text-[#144D33] tabular-nums dark:text-[#5DC293]">
                              +{formatEUR(loan.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleDeleteLoan(loan)}
                              aria-label={`Eliminar préstamo de ${loan.person}`}
                              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#7A7A82] hover:bg-[#F6DDD7] hover:text-[#6B2416]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="perforated-divider bg-[#F2F1EC] px-4 py-3 dark:bg-[#1B1826] sm:px-5">
              <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                <span className="text-[#5C5C62] dark:text-[#ABA4BF]">
                  Prestado en {formatMonthShort(currentMonthKey)}: {formatEUR(totalLentThisMonth)}
                </span>
                <span className="text-[#232B66] dark:text-[#D5DBFA]">
                  Te deben: {formatEUR(totalPendingLoansAll)}
                </span>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Edit 50/30/20 Modal */}
      <BottomSheetModal
        open={editingPct}
        onClose={() => setEditingPct(false)}
        title="Regla 50/30/20"
        maxWidthClass="max-w-sm"
        footer={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setPctFixed(50);
                setPctLeisure(30);
                setPctSavings(20);
              }}
              className="min-h-[44px] flex-1 cursor-pointer rounded-2xl border-2 border-[#DFDDD5] bg-[#F6F5F0] text-xs font-bold text-[#3A3A3E] dark:border-[#484163] dark:bg-[#2B273A] dark:text-[#F3F1F8]"
            >
              50/30/20
            </button>
            <button
              type="button"
              disabled={Math.abs(pctSum - 100) > 0.01}
              onClick={() => void savePct()}
              className="min-h-[44px] flex-1 cursor-pointer rounded-2xl bg-[#3E966D] text-xs font-bold text-white shadow-xs disabled:opacity-45"
            >
              Guardar
            </button>
          </div>
        }
      >
        <div className="space-y-3 py-1">
          {[
            { label: 'Fijos', value: pctFixed, set: setPctFixed, color: '#CC6652' },
            { label: 'Ocio', value: pctLeisure, set: setPctLeisure, color: '#C9922A' },
            { label: 'Ahorro', value: pctSavings, set: setPctSavings, color: '#3E966D' },
          ].map((row) => (
            <label key={row.label} className="block">
              <div className="mb-1 flex justify-between text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                <span>{row.label}</span>
                <span className="tabular-nums">{row.value}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={row.value}
                onChange={(e) => row.set(Number(e.target.value))}
                style={{ accentColor: row.color }}
                className="w-full cursor-pointer"
              />
            </label>
          ))}
          <p
            className={`text-center text-xs font-bold tabular-nums ${
              Math.abs(pctSum - 100) < 0.01
                ? 'text-[#144D33] dark:text-[#5DC293]'
                : 'text-[#6E1627] dark:text-[#F07A8E]'
            }`}
          >
            Total: {pctSum}%
          </p>
        </div>
      </BottomSheetModal>

      {/* Edit Incomes Modal */}
      <BottomSheetModal
        open={showIncomesModal}
        onClose={() => setShowIncomesModal(false)}
        title="Ingresos"
        subtitle={formatMonthTitle(currentMonthKey)}
      >
        <div className="space-y-3">
          <div className="space-y-2">
            {currentIncomes.map((inc) => (
              <div
                key={inc.id}
                className="flex items-center gap-2 rounded-2xl border-2 border-[#DFDDD5] bg-[#F6F5F0] p-2 dark:border-[#39334F] dark:bg-[#1B1826]"
              >
                <input
                  type="text"
                  value={inc.label}
                  aria-label="Concepto"
                  onChange={(e) => void updateIncome({ ...inc, label: e.target.value })}
                  className="min-w-0 flex-1 rounded-xl bg-transparent px-2 py-1.5 text-sm font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
                />
                <div className="debossed-input flex w-24 items-center rounded-xl px-2 py-1.5">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={inc.amount}
                    aria-label="Euros"
                    onChange={(e) =>
                      void updateIncome({
                        ...inc,
                        amount: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full bg-transparent text-right text-sm font-bold text-[#144D33] tabular-nums focus:outline-none dark:text-[#5DC293]"
                  />
                  <span className="ml-0.5 text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                    €
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteIncome(inc)}
                  aria-label={`Eliminar ${inc.label}`}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-[#7A7A82] hover:bg-[#F6DDD7] hover:text-[#6B2416] dark:hover:bg-[#332120] dark:hover:text-[#F07A8E]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => void handleAddIncome(e)}
            className="perforated-divider space-y-2 pt-3"
          >
            <span className="block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
              Nuevo ingreso
            </span>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Concepto"
                value={newIncomeLabel}
                onChange={(e) => setNewIncomeLabel(e.target.value)}
                className="debossed-input min-w-0 flex-1 rounded-xl px-3 py-2.5 text-sm font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
              />
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder="€"
                value={newIncomeAmount}
                onChange={(e) => setNewIncomeAmount(e.target.value)}
                className="debossed-input w-24 rounded-xl px-3 py-2.5 text-right text-sm font-bold text-[#1C1C1E] tabular-nums dark:text-[#F3F1F8]"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] w-full cursor-pointer rounded-2xl bg-[#3E966D] text-sm font-bold text-white shadow-xs transition hover:brightness-105"
            >
              Sumar ingreso
            </button>
          </form>
        </div>
      </BottomSheetModal>

      {/* Edit Expense Modal */}
      <BottomSheetModal
        open={Boolean(editingExpense)}
        onClose={() => setEditingExpense(null)}
        title="Editar gasto"
        onSubmit={(e) => void handleSaveExpenseEdit(e)}
        footer={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setEditingExpense(null)}
              className="min-h-[44px] flex-1 cursor-pointer rounded-2xl border-2 border-[#DFDDD5] bg-[#F6F5F0] text-sm font-bold text-[#3A3A3E] dark:border-[#484163] dark:bg-[#2B273A] dark:text-[#F3F1F8]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] flex-1 cursor-pointer rounded-2xl bg-[#3E966D] text-sm font-bold text-white shadow-xs"
            >
              Guardar
            </button>
          </div>
        }
      >
        {editingExpense && (
          <div className="space-y-3 pb-1">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                Concepto
              </span>
              <input
                type="text"
                required
                value={editingExpense.title}
                onChange={(e) => setEditingExpense({ ...editingExpense, title: e.target.value })}
                className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                  Presupuesto (€)
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={editingExpense.budget_amount}
                  onChange={(e) =>
                    setEditingExpense({
                      ...editingExpense,
                      budget_amount: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="debossed-input w-full rounded-xl px-3 py-2.5 text-right text-sm font-bold text-[#1C1C1E] tabular-nums dark:text-[#F3F1F8]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                  Importe real (€)
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={editingExpense.actual_amount}
                  onChange={(e) =>
                    setEditingExpense({
                      ...editingExpense,
                      actual_amount: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="debossed-input w-full rounded-xl px-3 py-2.5 text-right text-sm font-bold text-[#1C1C1E] tabular-nums dark:text-[#F3F1F8]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                  Categoría
                </span>
                <select
                  value={editingExpense.category}
                  onChange={(e) =>
                    setEditingExpense({
                      ...editingExpense,
                      category: e.target.value as ExpenseCategory,
                    })
                  }
                  className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
                >
                  {(Object.keys(CATEGORY_META) as ExpenseCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_META[cat].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                  Día del mes
                </span>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={editingExpense.due_day ?? ''}
                  onChange={(e) =>
                    setEditingExpense({
                      ...editingExpense,
                      due_day: e.target.value
                        ? Math.min(31, Math.max(1, Number(e.target.value)))
                        : null,
                    })
                  }
                  className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1C1C1E] tabular-nums dark:text-[#F3F1F8]"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                Nota (opcional)
              </span>
              <input
                type="text"
                value={editingExpense.note ?? ''}
                onChange={(e) =>
                  setEditingExpense({
                    ...editingExpense,
                    note: e.target.value.trim() ? e.target.value : null,
                  })
                }
                className="debossed-input w-full rounded-xl px-3 py-2 text-sm font-semibold text-[#1C1C1E] dark:text-[#F3F1F8]"
              />
            </label>

            <div className="flex gap-2">
              <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border-2 border-[#DFDDD5] bg-[#F6F5F0] px-3 py-2.5 text-xs font-bold text-[#1C1C1E] dark:border-[#484163] dark:bg-[#2B273A] dark:text-[#F3F1F8]">
                <input
                  type="checkbox"
                  checked={editingExpense.is_paid}
                  onChange={(e) =>
                    setEditingExpense({ ...editingExpense, is_paid: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#3E966D]"
                />
                Pagado
              </label>
              <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border-2 border-[#8A94D6] bg-[#E3E6F8] px-3 py-2.5 text-xs font-bold text-[#232B66] dark:border-[#6874C4] dark:bg-[#222538] dark:text-[#E6E9FA]">
                <input
                  type="checkbox"
                  checked={editingExpense.is_recurring}
                  onChange={(e) =>
                    setEditingExpense({ ...editingExpense, is_recurring: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#3E966D]"
                />
                Fijo mensual
              </label>
            </div>
          </div>
        )}
      </BottomSheetModal>

      {/* Edit Loan Modal */}
      <BottomSheetModal
        open={Boolean(editingLoan)}
        onClose={() => setEditingLoan(null)}
        title="Editar préstamo"
        onSubmit={(e) => void handleSaveLoanEdit(e)}
        footer={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setEditingLoan(null)}
              className="min-h-[44px] flex-1 cursor-pointer rounded-2xl border-2 border-[#DFDDD5] bg-[#F6F5F0] text-sm font-bold text-[#3A3A3E] dark:border-[#484163] dark:bg-[#2B273A] dark:text-[#F3F1F8]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] flex-1 cursor-pointer rounded-2xl bg-[#6874C4] text-sm font-bold text-white shadow-xs"
            >
              Guardar
            </button>
          </div>
        }
      >
        {editingLoan && (
          <div className="space-y-3 pb-1">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                Persona
              </span>
              <input
                type="text"
                required
                value={editingLoan.person}
                onChange={(e) => setEditingLoan({ ...editingLoan, person: e.target.value })}
                className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
              />
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                  Motivo
                </span>
                <input
                  type="text"
                  value={editingLoan.concept}
                  onChange={(e) => setEditingLoan({ ...editingLoan, concept: e.target.value })}
                  className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                  Total (€)
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={editingLoan.amount}
                  onChange={(e) =>
                    setEditingLoan({
                      ...editingLoan,
                      amount: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="debossed-input w-full rounded-xl px-3 py-2.5 text-right text-sm font-bold text-[#1C1C1E] tabular-nums dark:text-[#F3F1F8]"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                  Fecha prestado
                </span>
                <input
                  type="date"
                  value={editingLoan.lent_date}
                  onChange={(e) =>
                    setEditingLoan({
                      ...editingLoan,
                      lent_date: e.target.value,
                      month_key: e.target.value.slice(0, 7) || editingLoan.month_key,
                    })
                  }
                  className="debossed-input w-full rounded-xl px-2.5 py-2 text-xs font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                  Fecha cobro (opc.)
                </span>
                <input
                  type="date"
                  value={editingLoan.due_date ?? ''}
                  onChange={(e) =>
                    setEditingLoan({
                      ...editingLoan,
                      due_date: e.target.value.trim() ? e.target.value.trim() : null,
                    })
                  }
                  className="debossed-input w-full rounded-xl px-2.5 py-2 text-xs font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                Nota
              </span>
              <input
                type="text"
                value={editingLoan.note ?? ''}
                onChange={(e) =>
                  setEditingLoan({
                    ...editingLoan,
                    note: e.target.value.trim() ? e.target.value : null,
                  })
                }
                className="debossed-input w-full rounded-xl px-3 py-2 text-sm font-semibold text-[#1C1C1E] dark:text-[#F3F1F8]"
              />
            </label>
          </div>
        )}
      </BottomSheetModal>

      {/* Partial Repayment Modal */}
      <BottomSheetModal
        open={Boolean(repayingLoan)}
        onClose={() => setRepayingLoan(null)}
        title={repayingLoan ? `Abono de ${repayingLoan.person}` : 'Abono'}
        subtitle={
          repayingLoan
            ? `Pendiente: ${formatEUR(Math.max(0, repayingLoan.amount - repayingLoan.returned_amount))}`
            : undefined
        }
        maxWidthClass="max-w-sm"
        onSubmit={(e) => void handleSubmitRepay(e)}
        footer={
          <button
            type="submit"
            className="min-h-[46px] w-full cursor-pointer rounded-2xl bg-[#3E966D] text-sm font-bold text-white shadow-xs"
          >
            Sumar a Ingresos de {formatMonthShort(currentMonthKey)}
          </button>
        }
      >
        <div className="space-y-3 pb-1">
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
              ¿Cuánto te devolvió? (€)
            </span>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              required
              value={repayAmount}
              onChange={(e) => setRepayAmount(e.target.value)}
              className="debossed-input font-display w-full rounded-xl px-3 py-2.5 text-right text-2xl font-semibold text-[#144D33] tabular-nums dark:text-[#5DC293]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
              Nota (opcional)
            </span>
            <input
              type="text"
              placeholder="Ej: Mitad en efectivo..."
              value={repayNote}
              onChange={(e) => setRepayNote(e.target.value)}
              className="debossed-input w-full rounded-xl px-3 py-2 text-sm font-semibold text-[#1C1C1E] dark:text-[#F3F1F8]"
            />
          </label>
        </div>
      </BottomSheetModal>
    </div>
  );
}
