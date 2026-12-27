import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Repeat, X } from 'lucide-react';
import { CATEGORY_META, type ExpenseCategory } from '../types/finance';
import { usePuchitoStore } from '../store/usePuchitoStore';

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  presetCategory?: ExpenseCategory;
  presetDueDay?: number | null;
}

const QUICK_AMOUNTS = [5, 10, 20, 50];

export function QuickAddModal({
  open,
  onClose,
  presetCategory,
  presetDueDay,
}: QuickAddModalProps) {
  const { currentMonthKey, addExpense, addIncome } = usePuchitoStore();

  const [mode, setMode] = useState<'expense' | 'income'>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('leisure');
  const [dueDay, setDueDay] = useState<string>(String(new Date().getDate()));
  const [isRecurring, setIsRecurring] = useState(false);
  const [isPaid, setIsPaid] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      if (presetCategory) setCategory(presetCategory);
      setDueDay(String(presetDueDay ?? new Date().getDate()));
    }
  }, [open, presetCategory, presetDueDay]);

  const addChip = (delta: number) => {
    const curr = parseFloat(amount.replace(',', '.')) || 0;
    setAmount(String(Number((curr + delta).toFixed(2))));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount.replace(',', '.'));
    if (!title.trim()) {
      setError('Añade un concepto');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Importe mayor que 0 €');
      return;
    }

    const parsedDay = dueDay ? Math.min(31, Math.max(1, Number(dueDay))) : null;

    if (mode === 'income') {
      await addIncome({
        month_key: currentMonthKey,
        label: title.trim(),
        amount: numericAmount,
        day_of_month: parsedDay,
      });
    } else {
      const numericBudget = parseFloat(budgetAmount.replace(',', '.'));
      await addExpense({
        month_key: currentMonthKey,
        title: title.trim(),
        category,
        budget_amount: Number.isFinite(numericBudget) && numericBudget > 0 ? numericBudget : numericAmount,
        actual_amount: numericAmount,
        is_paid: isPaid,
        is_recurring: isRecurring,
        due_day: parsedDay,
        note: null,
        pokemon_id: CATEGORY_META[category].defaultPokemonId,
      });
    }

    setTitle('');
    setAmount('');
    setBudgetAmount('');
    setIsRecurring(false);
    setIsPaid(true);
    setError(null);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#000000]/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.form
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            drag="y"
            dragConstraints={{ top: 0 }}
            dragElastic={0.18}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 400) onClose();
            }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSubmit(e)}
            className="paper-card w-full max-w-md space-y-3 rounded-t-[32px] p-5 pb-7 sm:rounded-[32px] sm:pb-5"
          >
            <div aria-hidden="true" className="mx-auto mb-1 h-1.5 w-11 rounded-full bg-[#C9C6BE] sm:hidden" />

            <div className="flex items-center justify-between">
              <h3 className="font-display text-[24px] font-semibold leading-none text-[#1C1C1E] dark:text-[#F3F3F6]">
                Anotar
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#1C1C1E] hover:bg-black/5 dark:text-[#F3F3F6] dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#EFEDE7] p-1 dark:bg-[#141417]">
              <button
                type="button"
                onClick={() => setMode('expense')}
                className={`min-h-[38px] cursor-pointer rounded-xl text-xs font-bold transition ${
                  mode === 'expense'
                    ? 'bg-white text-[#1C1C1E] shadow-xs dark:bg-[#2E2E35] dark:text-[#F3F3F6]'
                    : 'text-[#5C5C62] dark:text-[#A2A2AC]'
                }`}
              >
                Gasto
              </button>
              <button
                type="button"
                onClick={() => setMode('income')}
                className={`min-h-[38px] cursor-pointer rounded-xl text-xs font-bold transition ${
                  mode === 'income'
                    ? 'bg-[#D5EFE3] text-[#144D33] shadow-xs dark:bg-[#1C2E26] dark:text-[#DCF5E8]'
                    : 'text-[#5C5C62] dark:text-[#A2A2AC]'
                }`}
              >
                Ingreso
              </button>
            </div>

            <div className="debossed-input rounded-2xl p-3">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="0,00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="font-display w-full bg-transparent text-3xl font-semibold text-[#1C1C1E] placeholder:text-[#8E8E93] focus:outline-none tabular-nums dark:text-[#F3F3F6]"
                />
                <span className="font-display text-2xl font-semibold text-[#3E966D] dark:text-[#5DC293]">
                  €
                </span>
              </div>
              <div className="mt-2.5 flex gap-1.5">
                {QUICK_AMOUNTS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => addChip(val)}
                    className="liquid-pill min-h-[34px] flex-1 cursor-pointer rounded-xl text-xs font-bold text-[#1C1C1E] transition active:scale-95 tabular-nums dark:text-[#F3F3F6]"
                  >
                    +{val}€
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              placeholder={mode === 'expense' ? 'Concepto' : 'Fuente'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1C1C1E] dark:text-[#F3F3F6]"
            />

            {mode === 'expense' && (
              <>
                <div className="grid grid-cols-4 gap-1.5">
                  {(Object.keys(CATEGORY_META) as ExpenseCategory[]).map((cat) => {
                    const meta = CATEGORY_META[cat];
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        style={{
                          backgroundColor: meta.bg,
                          color: meta.text,
                          borderColor: active ? '#1C1C1E' : meta.border,
                        }}
                        className={`min-h-[38px] cursor-pointer rounded-xl border-2 text-xs font-bold transition active:scale-95 ${
                          active ? 'scale-[1.03] shadow-xs' : 'opacity-85'
                        }`}
                      >
                        {meta.shortLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    placeholder="Plan € (opc.)"
                    value={budgetAmount}
                    onChange={(e) => setBudgetAmount(e.target.value)}
                    className="debossed-input w-full rounded-xl px-3 py-2 text-sm font-bold text-[#1C1C1E] tabular-nums dark:text-[#F3F3F6]"
                  />
                  <input
                    type="number"
                    min="1"
                    max="31"
                    aria-label="Día"
                    value={dueDay}
                    onChange={(e) => setDueDay(e.target.value)}
                    className="debossed-input w-full rounded-xl px-3 py-2 text-sm font-bold text-[#1C1C1E] tabular-nums dark:text-[#F3F3F6]"
                  />
                </div>

                <div className="flex gap-2">
                  <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border-2 border-[#DFDDD5] bg-[#F6F5F0] px-3 py-2 text-xs font-bold text-[#1C1C1E] dark:border-[#3E3E47] dark:bg-[#2A2A30] dark:text-[#F3F3F6]">
                    <input
                      type="checkbox"
                      checked={isPaid}
                      onChange={(e) => setIsPaid(e.target.checked)}
                      className="h-4 w-4 accent-[#3E966D]"
                    />
                    Pagado
                  </label>
                  <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border-2 border-[#8A94D6] bg-[#E3E6F8] px-3 py-2 text-xs font-bold text-[#232B66] dark:border-[#6874C4] dark:bg-[#222538] dark:text-[#E6E9FA]">
                    <input
                      type="checkbox"
                      checked={isRecurring}
                      onChange={(e) => setIsRecurring(e.target.checked)}
                      className="h-4 w-4 accent-[#3E966D]"
                    />
                    <Repeat className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Mensual
                  </label>
                </div>
              </>
            )}

            {error && (
              <p className="rounded-xl border border-[#D97B66] bg-[#F8E0DA] px-3 py-2 text-xs font-bold text-[#6B2416] dark:bg-[#332120] dark:text-[#FAE3DF]">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="min-h-[48px] w-full cursor-pointer rounded-2xl bg-[#3E966D] text-sm font-bold text-white shadow-xs transition hover:brightness-105 active:scale-[0.99]"
            >
              Guardar
            </button>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
