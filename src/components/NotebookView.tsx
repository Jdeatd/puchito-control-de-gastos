import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Check,
  Pencil,
  Plus,
  Repeat,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_META, type Expense, type ExpenseCategory } from '../types/finance';
import { formatEUR, formatMonthTitle } from '../lib/format';
import { usePuchitoStore } from '../store/usePuchitoStore';
import { PokemonAvatar } from './PokemonAvatar';
import { AnimatedEuro } from './AnimatedEuro';
import { SnorlaxChart } from './SnorlaxChart';

interface NotebookViewProps {
  onOpenQuickAdd: (preset?: { category?: ExpenseCategory; dueDay?: number | null }) => void;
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

  const overBudget = expense.actual_amount > expense.budget_amount && expense.budget_amount > 0;

  return (
    <div className="flex shrink-0 flex-col items-end">
      <div className="debossed-input flex h-9 w-[82px] items-center rounded-xl px-2">
        <input
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          aria-label={`Gasto real de ${expense.title}`}
          value={draft}
          onFocus={(e) => {
            setFocused(true);
            e.target.select();
          }}
          onChange={(e) => {
            setDraft(e.target.value);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              (e.target as HTMLInputElement).blur();
            }
          }}
          className={`w-full bg-transparent text-right text-[14px] font-bold focus:outline-none tabular-nums ${
            overBudget
              ? 'text-[#A31D3A] dark:text-[#FF8AA0]'
              : 'text-[#1F1B18] dark:text-[#F5F2EB]'
          }`}
        />
        <span className="ml-0.5 text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">€</span>
      </div>
      <span className="mt-0.5 pr-1 text-[10px] font-bold text-[#524940] tabular-nums dark:text-[#A9A2BC]">
        plan {formatEUR(expense.budget_amount)}
      </span>
    </div>
  );
}

export function NotebookView({ onOpenQuickAdd }: NotebookViewProps) {
  const {
    currentMonthKey,
    currentBudget,
    currentIncomes,
    currentExpenses,
    toggleExpensePaid,
    updateExpense,
    deleteExpense,
    updateBudgetPercentages,
    addIncome,
    updateIncome,
    deleteIncome,
  } = usePuchitoStore();

  const [filter, setFilter] = useState<'all' | ExpenseCategory>('all');
  const [editingPct, setEditingPct] = useState(false);
  const [pctFixed, setPctFixed] = useState(currentBudget.pct_fixed);
  const [pctLeisure, setPctLeisure] = useState(currentBudget.pct_leisure);
  const [pctSavings, setPctSavings] = useState(currentBudget.pct_savings);
  const [showIncomesModal, setShowIncomesModal] = useState(false);
  const [newIncomeLabel, setNewIncomeLabel] = useState('');
  const [newIncomeAmount, setNewIncomeAmount] = useState('');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [celebrationMsg, setCelebrationMsg] = useState<string | null>(null);

  const totalIncome = useMemo(
    () => currentIncomes.reduce((s, i) => s + i.amount, 0),
    [currentIncomes]
  );

  const totalBudget = useMemo(
    () => currentExpenses.reduce((s, e) => s + e.budget_amount, 0),
    [currentExpenses]
  );

  const totalActual = useMemo(
    () => currentExpenses.reduce((s, e) => s + e.actual_amount, 0),
    [currentExpenses]
  );

  const remaining = totalIncome - totalActual;
  const spentRatio = totalIncome > 0 ? totalActual / totalIncome : 0;

  const byCategory = useMemo(() => {
    const sums: Record<ExpenseCategory, number> = {
      fixed: 0,
      leisure: 0,
      savings: 0,
      debt: 0,
    };
    for (const e of currentExpenses) {
      sums[e.category] += e.actual_amount;
    }
    return sums;
  }, [currentExpenses]);

  const filteredExpenses = useMemo(() => {
    const list =
      filter === 'all' ? currentExpenses : currentExpenses.filter((e) => e.category === filter);
    return [...list].sort((a, b) => {
      if (a.is_paid !== b.is_paid) return a.is_paid ? 1 : -1;
      return (a.due_day ?? 32) - (b.due_day ?? 32);
    });
  }, [currentExpenses, filter]);

  const moodChip = useMemo(() => {
    if (remaining < 0) {
      return {
        id: 143,
        label: 'Sobre límite',
        cls: 'bg-[#FBCFC3] text-[#661910] border-[#E3755E] dark:bg-[#4A1E2A] dark:text-[#FFE3E8] dark:border-[#F05A74]',
      };
    }
    if (spentRatio > 0.85) {
      return {
        id: 175,
        label: 'Casi al límite',
        cls: 'bg-[#FCE3A6] text-[#6B3F00] border-[#D9A026] dark:bg-[#423217] dark:text-[#FCE3A6] dark:border-[#E0A92D]',
      };
    }
    return {
      id: 25,
      label: 'En tu plan',
      cls: 'bg-[#BBEAD2] text-[#0A472C] border-[#36A271] dark:bg-[#193A2F] dark:text-[#D8FBE9] dark:border-[#34BE86]',
    };
  }, [remaining, spentRatio]);

  const paidCount = currentExpenses.filter((e) => e.is_paid).length;
  const pctSum = pctFixed + pctLeisure + pctSavings;

  const handleTogglePaid = async (id: string) => {
    const res = await toggleExpensePaid(id);
    if (res.allRecurringPaid) {
      confetti({
        particleCount: 55,
        spread: 62,
        origin: { y: 0.72 },
        colors: ['#E85D4A', '#F2A922', '#1F9D68', '#7B5CE0', '#FCE3A6'],
      });
      setCelebrationMsg('¡Fijos del mes pagados!');
      setTimeout(() => setCelebrationMsg(null), 3200);
    }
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
      day_of_month: 1,
    });
    setNewIncomeLabel('');
    setNewIncomeAmount('');
  };

  const handleSaveExpenseEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExpense) return;
    await updateExpense(editingExpense);
    setEditingExpense(null);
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
            className="flex items-center gap-2 rounded-2xl border-2 border-[#36A271] bg-[#BBEAD2] px-3.5 py-2.5 text-xs font-bold text-[#0A472C] dark:border-[#34BE86] dark:bg-[#193A2F] dark:text-[#D8FBE9]"
          >
            <PokemonAvatar id={25} mode="sprite" size={30} />
            <span>{celebrationMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Summary Hero */}
      <section className="paper-card relative overflow-hidden rounded-[28px] p-4 sm:p-5">
        {/* Header row */}
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-[26px] font-semibold leading-tight text-[#1F1B18] dark:text-[#F5F2EB]">
              {formatMonthTitle(currentMonthKey)}
            </h2>
            <button
              type="button"
              onClick={openPctEditor}
              aria-label="Ajustar regla de presupuesto"
              className={`mt-1 inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border-2 px-2.5 py-0.5 text-[11px] font-bold transition active:scale-95 ${moodChip.cls}`}
            >
              <PokemonAvatar id={moodChip.id} mode="sprite" size={22} />
              {moodChip.label}
            </button>
          </div>
          <button
            type="button"
            onClick={openPctEditor}
            aria-label="Regla 50/30/20"
            className="liquid-pill flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold text-[#1F1B18] transition active:scale-95 tabular-nums dark:text-[#F5F2EB]"
          >
            <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
            {currentBudget.pct_fixed}/{currentBudget.pct_leisure}/{currentBudget.pct_savings}
          </button>
        </div>

        {/* Distinct Mid-Tone Pastel Boxes + Snorlax */}
        <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[1.25fr_1fr]">
          <div className="space-y-2.5">
            {/* Box 1: Ingresos (Distinct Lavender) */}
            <button
              type="button"
              onClick={() => setShowIncomesModal(true)}
              className="flex w-full cursor-pointer items-center justify-between rounded-2xl border-2 border-[#9B85E8] bg-[#DDD3FA] px-3.5 py-2.5 text-left text-[#281766] shadow-xs transition hover:brightness-97 active:scale-[0.99] dark:border-[#8E76E8] dark:bg-[#2C244A] dark:text-[#F1ECFF]"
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
              <span className="inline-flex items-center gap-1 rounded-full bg-[#281766] px-2.5 py-1 text-[11px] font-bold text-white dark:bg-[#8E76E8] dark:text-[#171622]">
                <Pencil className="h-3 w-3" aria-hidden="true" />
                Editar
              </span>
            </button>

            {/* Box 2 (Coral) + Box 3 (Mint/Rose) — unmistakably distinct */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenQuickAdd()}
                className="group flex cursor-pointer flex-col items-start rounded-2xl border-2 border-[#E3755E] bg-[#FBCFC3] px-3 py-2.5 text-left text-[#661910] shadow-xs transition hover:brightness-97 active:scale-[0.98] dark:border-[#E86D58] dark:bg-[#432229] dark:text-[#FFE8E3]"
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="text-[11px] font-bold">Gastado</span>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#7A1F14] px-1.5 py-0.5 text-[10px] font-bold text-white dark:bg-[#E86D58] dark:text-[#1F1215]">
                    <Plus className="h-2.5 w-2.5" aria-hidden="true" />
                    Anotar
                  </span>
                </div>
                <AnimatedEuro
                  value={totalActual}
                  className="font-display mt-1.5 text-[23px] font-semibold leading-none"
                />
              </button>

              <button
                type="button"
                onClick={() => onOpenQuickAdd({ category: 'savings' })}
                className={`flex cursor-pointer flex-col items-start rounded-2xl border-2 px-3 py-2.5 text-left shadow-xs transition hover:brightness-97 active:scale-[0.98] ${
                  remaining >= 0
                    ? 'border-[#36A271] bg-[#BBEAD2] text-[#0A472C] dark:border-[#34BE86] dark:bg-[#193A2F] dark:text-[#D8FBE9]'
                    : 'border-[#D9465F] bg-[#FBC5CE] text-[#6E1224] dark:border-[#F05A74] dark:bg-[#4A1E2A] dark:text-[#FFE3E8]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="text-[11px] font-bold">Queda</span>
                  <span
                    className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white ${
                      remaining >= 0
                        ? 'bg-[#0A4D2F] dark:bg-[#34BE86] dark:text-[#0C261C]'
                        : 'bg-[#8F1D32] dark:bg-[#F05A74] dark:text-[#2A0E15]'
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
              </button>
            </div>

            {/* Distinct 50/30/20 bars */}
            <div className="space-y-1.5 rounded-2xl border border-[#D4C4B0] bg-[#F4EDE2]/70 p-2.5 dark:border-[#3F3A5C] dark:bg-[#191726]/75">
              {(
                [
                  {
                    label: `Fijos ${currentBudget.pct_fixed}%`,
                    actual: byCategory.fixed + byCategory.debt,
                    target: (totalIncome * currentBudget.pct_fixed) / 100,
                    color: 'linear-gradient(90deg, #E85D4A 0%, #7B5CE0 100%)',
                  },
                  {
                    label: `Ocio ${currentBudget.pct_leisure}%`,
                    actual: byCategory.leisure,
                    target: (totalIncome * currentBudget.pct_leisure) / 100,
                    color: 'linear-gradient(90deg, #F5BE42 0%, #E88A1A 100%)',
                  },
                  {
                    label: `Ahorro ${currentBudget.pct_savings}%`,
                    actual: byCategory.savings,
                    target: (totalIncome * currentBudget.pct_savings) / 100,
                    color: 'linear-gradient(90deg, #32C488 0%, #1F9D68 100%)',
                  },
                ] as const
              ).map((bar) => {
                const pct = bar.target > 0 ? Math.min(100, (bar.actual / bar.target) * 100) : 0;
                return (
                  <div key={bar.label} className="space-y-0.5">
                    <div className="flex justify-between text-[11px] font-bold text-[#3A322D] dark:text-[#DFDAED]">
                      <span>{bar.label}</span>
                      <span className="tabular-nums">
                        {formatEUR(bar.actual)} / {formatEUR(bar.target)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#DDD1C0] dark:bg-[#332F4C]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                        style={{ background: bar.color }}
                        className="h-full rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Snorlax / Shadow Snorlax chart */}
          <SnorlaxChart
            byCategory={byCategory}
            totalActual={totalActual}
            spentPct={totalIncome > 0 ? Math.round(spentRatio * 100) : 0}
          />
        </div>
      </section>

      {/* Distinct Bordered Category Filter Pills */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {FILTER_OPTIONS.map((opt) => {
          const active = filter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`relative min-h-[36px] shrink-0 cursor-pointer rounded-full border-2 px-3.5 text-xs font-bold transition active:scale-95 ${
                active
                  ? 'border-[#1F1B18] bg-[#FFFDF9] text-[#1F1B18] shadow-xs dark:border-[#9B85E8] dark:bg-[#332B59] dark:text-[#F5F2EB]'
                  : 'border-[#D4C4B0] bg-[#FAF5EC] text-[#524940] dark:border-[#3D3856] dark:bg-[#232036] dark:text-[#BEB8CE]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Expense Ledger with Direct Inline Real € Input */}
      <section className="paper-card overflow-hidden rounded-[28px]">
        <div className="flex items-center justify-between border-b-2 border-dashed border-[#D2C2AE] px-4 py-3 dark:border-[#454066] sm:px-5">
          <div className="flex items-baseline gap-2">
            <h3 className="font-display text-[20px] font-semibold leading-none text-[#1F1B18] dark:text-[#F5F2EB]">
              Gastos
            </h3>
            <span className="text-[11px] font-bold text-[#524940] tabular-nums dark:text-[#BEB8CE]">
              {paidCount}/{currentExpenses.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenQuickAdd({ category: filter === 'all' ? 'fixed' : filter })}
            className="flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full bg-[#1F9D68] px-3.5 text-xs font-bold text-white shadow-xs transition hover:brightness-105 active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Añadir
          </button>
        </div>

        <div>
          <AnimatePresence initial={false}>
            {filteredExpenses.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-9 text-center">
                <PokemonAvatar id={172} mode="artwork" size={58} />
                <p className="text-sm font-bold text-[#524940] dark:text-[#BEB8CE]">
                  Sin gastos aquí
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
                    } ${expense.is_paid ? 'bg-[#EFE7DA]/55 dark:bg-[#191727]/60' : ''}`}
                  >
                    {/* Checkbox */}
                    <button
                      type="button"
                      onClick={() => void handleTogglePaid(expense.id)}
                      aria-label={expense.is_paid ? `Desmarcar ${expense.title}` : `Pagar ${expense.title}`}
                      aria-pressed={expense.is_paid}
                      className="flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl transition active:scale-90"
                    >
                      <motion.span
                        animate={{
                          scale: expense.is_paid ? [1, 1.16, 1] : 1,
                          backgroundColor: expense.is_paid ? '#1F9D68' : 'transparent',
                          borderColor: expense.is_paid ? '#1F9D68' : '#8F8273',
                        }}
                        transition={{ duration: 0.22 }}
                        className="flex h-5.5 w-5.5 items-center justify-center rounded-lg border-2"
                      >
                        {expense.is_paid && (
                          <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} aria-hidden="true" />
                        )}
                      </motion.span>
                    </button>

                    {/* Title + Tag */}
                    <button
                      type="button"
                      onClick={() => setEditingExpense(expense)}
                      className="min-w-0 flex-1 cursor-pointer pr-1 text-left"
                    >
                      <div className="flex items-center gap-1">
                        <span className="relative inline-block max-w-full truncate text-[14px] font-bold text-[#1F1B18] dark:text-[#F5F2EB]">
                          <span className={expense.is_paid ? 'opacity-55' : ''}>
                            {expense.title}
                          </span>
                          <motion.span
                            aria-hidden="true"
                            initial={false}
                            animate={{ scaleX: expense.is_paid ? 1 : 0 }}
                            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                            className="pointer-events-none absolute inset-x-0 top-1/2 h-[2px] origin-left -translate-y-1/2 rounded-full bg-[#E05A45]"
                          />
                        </span>
                        {expense.is_recurring && (
                          <Repeat className="h-3 w-3 shrink-0 text-[#7B5CE0]" aria-label="Mensual" />
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span
                          style={{ backgroundColor: meta.bg, color: meta.text, borderColor: meta.border }}
                          className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold leading-none"
                        >
                          {meta.shortLabel}
                        </span>
                        {expense.due_day && (
                          <span className="text-[11px] font-bold text-[#524940] tabular-nums dark:text-[#BEB8CE]">
                            {expense.due_day}
                          </span>
                        )}
                      </div>
                    </button>

                    {/* Direct Inline Editable Real € Slot */}
                    <InlineEuroInput
                      expense={expense}
                      onCommit={(nextAmount) =>
                        void updateExpense({ ...expense, actual_amount: nextAmount })
                      }
                    />

                    {/* Delete */}
                    <button
                      type="button"
                      onClick={() => void deleteExpense(expense.id)}
                      aria-label={`Eliminar ${expense.title}`}
                      className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#7C7165] transition hover:bg-[#FBCFC3] hover:text-[#7A1F14] active:scale-90 dark:text-[#9A93B0] dark:hover:bg-[#432229] dark:hover:text-[#FF8AA0]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </motion.div>
                );
              })
            )}
          </AnimatePresence>
        </div>

        {/* Distinct Footer totals */}
        <div className="perforated-divider bg-[#EDE3F8]/70 px-4 py-3 dark:bg-[#231F38] sm:px-5">
          <div className="flex items-center justify-between text-xs font-bold text-[#351E78] tabular-nums dark:text-[#C8B9FA]">
            <span>Plan {formatEUR(totalBudget)}</span>
            <span>Real {formatEUR(totalActual)}</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between rounded-xl border-2 border-[#CBB9A1] bg-[#FFFDF9] px-3 py-2 text-sm font-bold dark:border-[#4B4470] dark:bg-[#191727]">
            <span className="text-[#1F1B18] dark:text-[#F5F2EB]">Queda</span>
            <AnimatedEuro
              value={remaining}
              className={
                remaining >= 0
                  ? 'text-[#0A4D2F] dark:text-[#4AE0A4]'
                  : 'text-[#8F1D32] dark:text-[#FF7A94]'
              }
            />
          </div>
        </div>
      </section>

      {/* Edit 50/30/20 Modal */}
      <AnimatePresence>
        {editingPct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#171622]/55 p-4 backdrop-blur-xs"
            onClick={() => setEditingPct(false)}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="paper-card w-full max-w-sm rounded-3xl p-5"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-[22px] font-semibold text-[#1F1B18] dark:text-[#F5F2EB]">
                  Regla 50/30/20
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingPct(false)}
                  aria-label="Cerrar"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#1F1B18] hover:bg-black/5 dark:text-[#F5F2EB] dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3">
                {[
                  { label: 'Fijos', value: pctFixed, set: setPctFixed, color: '#E85D4A' },
                  { label: 'Ocio', value: pctLeisure, set: setPctLeisure, color: '#F2A922' },
                  { label: 'Ahorro', value: pctSavings, set: setPctSavings, color: '#1F9D68' },
                ].map((row) => (
                  <label key={row.label} className="block">
                    <div className="mb-1 flex justify-between text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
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
                      ? 'text-[#0A4D2F] dark:text-[#4AE0A4]'
                      : 'text-[#8F1D32] dark:text-[#FF7A94]'
                  }`}
                >
                  Total: {pctSum}%
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPctFixed(50);
                      setPctLeisure(30);
                      setPctSavings(20);
                    }}
                    className="min-h-[44px] flex-1 cursor-pointer rounded-2xl border-2 border-[#D4C4B0] bg-[#FAF5EC] text-xs font-bold text-[#3A322D] dark:border-[#4B4470] dark:bg-[#2A2642] dark:text-[#F5F2EB]"
                  >
                    50/30/20
                  </button>
                  <button
                    type="button"
                    disabled={Math.abs(pctSum - 100) > 0.01}
                    onClick={() => void savePct()}
                    className="min-h-[44px] flex-1 cursor-pointer rounded-2xl bg-[#1F9D68] text-xs font-bold text-white shadow-xs disabled:opacity-45"
                  >
                    Guardar
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Incomes Modal */}
      <AnimatePresence>
        {showIncomesModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#171622]/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
            onClick={() => setShowIncomesModal(false)}
          >
            <motion.div
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              drag="y"
              dragConstraints={{ top: 0 }}
              dragElastic={0.18}
              onDragEnd={(_, info) => {
                if (info.offset.y > 90 || info.velocity.y > 400) setShowIncomesModal(false);
              }}
              onClick={(e) => e.stopPropagation()}
              className="paper-card w-full max-w-md rounded-t-[30px] p-5 sm:rounded-[30px]"
            >
              <div aria-hidden="true" className="mx-auto mb-2 h-1.5 w-11 rounded-full bg-[#C9BFA9] sm:hidden" />
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-[22px] font-semibold text-[#1F1B18] dark:text-[#F5F2EB]">
                  Ingresos
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIncomesModal(false)}
                  aria-label="Cerrar"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#1F1B18] hover:bg-black/5 dark:text-[#F5F2EB] dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {currentIncomes.map((inc) => (
                  <div
                    key={inc.id}
                    className="flex items-center gap-2 rounded-2xl border-2 border-[#D4C4B0] bg-[#FAF5EC] p-2 dark:border-[#454066] dark:bg-[#1A1829]"
                  >
                    <input
                      type="text"
                      value={inc.label}
                      aria-label="Concepto"
                      onChange={(e) => void updateIncome({ ...inc, label: e.target.value })}
                      className="min-w-0 flex-1 rounded-xl bg-transparent px-2 py-1.5 text-sm font-bold text-[#1F1B18] dark:text-[#F5F2EB]"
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
                          void updateIncome({ ...inc, amount: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-full bg-transparent text-right text-sm font-bold text-[#0A4D2F] tabular-nums focus:outline-none dark:text-[#4AE0A4]"
                      />
                      <span className="ml-0.5 text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">€</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteIncome(inc.id)}
                      aria-label={`Eliminar ${inc.label}`}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-[#7C7165] hover:bg-[#FBCFC3] hover:text-[#7A1F14] dark:hover:bg-[#432229] dark:hover:text-[#FF8AA0]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <form onSubmit={(e) => void handleAddIncome(e)} className="perforated-divider mt-4 space-y-2 pt-4">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Concepto"
                    value={newIncomeLabel}
                    onChange={(e) => setNewIncomeLabel(e.target.value)}
                    className="debossed-input min-w-0 flex-1 rounded-xl px-3 py-2.5 text-sm font-bold text-[#1F1B18] dark:text-[#F5F2EB]"
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    placeholder="€"
                    value={newIncomeAmount}
                    onChange={(e) => setNewIncomeAmount(e.target.value)}
                    className="debossed-input w-24 rounded-xl px-3 py-2.5 text-right text-sm font-bold text-[#1F1B18] tabular-nums dark:text-[#F5F2EB]"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] w-full cursor-pointer rounded-2xl bg-[#1F9D68] text-sm font-bold text-white shadow-xs transition hover:brightness-105"
                >
                  Sumar ingreso
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Expense Modal */}
      <AnimatePresence>
        {editingExpense && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#171622]/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
            onClick={() => setEditingExpense(null)}
          >
            <motion.form
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              drag="y"
              dragConstraints={{ top: 0 }}
              dragElastic={0.18}
              onDragEnd={(_, info) => {
                if (info.offset.y > 90 || info.velocity.y > 400) setEditingExpense(null);
              }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => void handleSaveExpenseEdit(e)}
              className="paper-card w-full max-w-md space-y-3 rounded-t-[30px] p-5 sm:rounded-[30px]"
            >
              <div aria-hidden="true" className="mx-auto mb-1 h-1.5 w-11 rounded-full bg-[#C9BFA9] sm:hidden" />
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[22px] font-semibold text-[#1F1B18] dark:text-[#F5F2EB]">
                  Editar gasto
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingExpense(null)}
                  aria-label="Cerrar"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#1F1B18] hover:bg-black/5 dark:text-[#F5F2EB] dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                  Concepto
                </span>
                <input
                  type="text"
                  required
                  value={editingExpense.title}
                  onChange={(e) => setEditingExpense({ ...editingExpense, title: e.target.value })}
                  className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1F1B18] dark:text-[#F5F2EB]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                    Plan (€)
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
                    className="debossed-input w-full rounded-xl px-3 py-2.5 text-right text-sm font-bold text-[#1F1B18] tabular-nums dark:text-[#F5F2EB]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                    Real (€)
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
                    className="debossed-input w-full rounded-xl px-3 py-2.5 text-right text-sm font-bold text-[#1F1B18] tabular-nums dark:text-[#F5F2EB]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                    Categoría
                  </span>
                  <select
                    value={editingExpense.category}
                    onChange={(e) =>
                      setEditingExpense({ ...editingExpense, category: e.target.value as ExpenseCategory })
                    }
                    className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1F1B18] dark:text-[#F5F2EB]"
                  >
                    {(Object.keys(CATEGORY_META) as ExpenseCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                    Día
                  </span>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={editingExpense.due_day ?? ''}
                    onChange={(e) =>
                      setEditingExpense({
                        ...editingExpense,
                        due_day: e.target.value ? Math.min(31, Math.max(1, Number(e.target.value))) : null,
                      })
                    }
                    className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1F1B18] tabular-nums dark:text-[#F5F2EB]"
                  />
                </label>
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#9B85E8] bg-[#DDD3FA] px-3 py-2.5 text-xs font-bold text-[#281766] dark:bg-[#2C244A] dark:text-[#EFEAFF]">
                <input
                  type="checkbox"
                  checked={editingExpense.is_recurring}
                  onChange={(e) => setEditingExpense({ ...editingExpense, is_recurring: e.target.checked })}
                  className="h-4 w-4 accent-[#1F9D68]"
                />
                Fijo mensual
              </label>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingExpense(null)}
                  className="min-h-[44px] flex-1 cursor-pointer rounded-2xl border-2 border-[#D4C4B0] bg-[#FAF5EC] text-sm font-bold text-[#3A322D] dark:border-[#4B4470] dark:bg-[#2A2642] dark:text-[#F5F2EB]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] flex-1 cursor-pointer rounded-2xl bg-[#1F9D68] text-sm font-bold text-white shadow-xs"
                >
                  Guardar
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
