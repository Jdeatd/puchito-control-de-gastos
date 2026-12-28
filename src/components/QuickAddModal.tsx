import { useEffect, useMemo, useState } from 'react';
import { HandCoins, Repeat } from 'lucide-react';
import { CATEGORY_META, type ExpenseCategory } from '../types/finance';
import { getMonthKey, parseMonthKey } from '../lib/format';
import { hapticLight, hapticSuccess } from '../lib/haptics';
import { usePuchitoStore } from '../store/usePuchitoStore';
import { BottomSheetModal } from './BottomSheetModal';

export type QuickAddMode = 'expense' | 'income' | 'loan';

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  presetMode?: QuickAddMode;
  presetCategory?: ExpenseCategory;
  presetDueDay?: number | null;
}

const QUICK_AMOUNTS = [5, 10, 20, 50];
const DEFAULT_PEOPLE = ['Mamá', 'Tía', 'Papá', 'Hermana'];

export function QuickAddModal({
  open,
  onClose,
  presetMode,
  presetCategory,
  presetDueDay,
}: QuickAddModalProps) {
  const { state, currentMonthKey, addExpense, addIncome, addLoan, showNotice } = usePuchitoStore();

  const [mode, setMode] = useState<QuickAddMode>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('leisure');
  const [dueDay, setDueDay] = useState<string>(String(new Date().getDate()));
  const [isRecurring, setIsRecurring] = useState(false);
  const [isPaid, setIsPaid] = useState(true);
  const [paidTouchedManually, setPaidTouchedManually] = useState(false);

  // Loan-specific fields
  const [person, setPerson] = useState('');
  const [lentDate, setLentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loanDueDate, setLoanDueDate] = useState('');
  const [loanNote, setLoanNote] = useState('');

  const [error, setError] = useState<string | null>(null);

  const isFutureDateChoice = (dayStr: string, monthKey: string) => {
    const now = new Date();
    const realKey = getMonthKey(now);
    if (monthKey > realKey) return true;
    if (monthKey < realKey) return false;
    const d = Number(dayStr);
    return Number.isFinite(d) && d > now.getDate();
  };

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPaidTouchedManually(false);

    const nextMode: QuickAddMode = presetMode ?? 'expense';
    setMode(nextMode);
    if (presetCategory) setCategory(presetCategory);

    const now = new Date();
    const defaultDay = presetDueDay ?? now.getDate();
    const dayStr = String(defaultDay);
    setDueDay(dayStr);

    const defaultPaid = !isFutureDateChoice(dayStr, currentMonthKey);
    setIsPaid(defaultPaid);

    const { year, month } = parseMonthKey(currentMonthKey);
    const paddedDay = String(Math.min(28, Math.max(1, defaultDay))).padStart(2, '0');
    const todayIso = now.toISOString().slice(0, 10);
    setLentDate(currentMonthKey === getMonthKey(now) ? todayIso : `${year}-${String(month).padStart(2, '0')}-${paddedDay}`);
    setLoanDueDate('');
    setLoanNote('');
  }, [open, presetMode, presetCategory, presetDueDay, currentMonthKey]);

  const recentPeople = useMemo(() => {
    const set = new Set<string>();
    for (const l of state.loans ?? []) {
      if (l.person.trim()) set.add(l.person.trim());
    }
    for (const p of DEFAULT_PEOPLE) set.add(p);
    return Array.from(set).slice(0, 6);
  }, [state.loans]);

  const addChip = (delta: number) => {
    hapticLight();
    const curr = parseFloat(amount.replace(',', '.')) || 0;
    setAmount(String(Number((curr + delta).toFixed(2))));
  };

  const handleToggleRecurring = (checked: boolean) => {
    setIsRecurring(checked);
    if (checked && !paidTouchedManually) {
      setIsPaid(false);
    }
  };

  const handleDueDayChange = (val: string) => {
    setDueDay(val);
    if (!paidTouchedManually) {
      setIsPaid(!isRecurring && !isFutureDateChoice(val, currentMonthKey));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount.replace(',', '.'));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Escribe un importe mayor que 0 €');
      return;
    }

    if (mode === 'loan') {
      if (!person.trim()) {
        setError('Escribe a quién le prestaste');
        return;
      }
      const useDate = lentDate || new Date().toISOString().slice(0, 10);
      await addLoan({
        month_key: useDate.slice(0, 7),
        person: person.trim(),
        concept: title.trim() || 'Préstamo',
        amount: Math.round(numericAmount * 100) / 100,
        lent_date: useDate,
        due_date: loanDueDate.trim() ? loanDueDate.trim() : null,
        note: loanNote.trim() || null,
      });
      hapticSuccess();
      showNotice(`Préstamo a ${person.trim()} anotado`);
    } else if (mode === 'income') {
      if (!title.trim()) {
        setError('Escribe de dónde vino este ingreso');
        return;
      }
      const parsedDay = dueDay ? Math.min(31, Math.max(1, Number(dueDay))) : null;
      await addIncome({
        month_key: currentMonthKey,
        label: title.trim(),
        amount: Math.round(numericAmount * 100) / 100,
        day_of_month: parsedDay,
      });
      hapticSuccess();
      showNotice('Ingreso añadido');
    } else {
      if (!title.trim()) {
        setError('Añade un concepto');
        return;
      }
      const parsedDay = dueDay ? Math.min(31, Math.max(1, Number(dueDay))) : null;
      const numericBudget = parseFloat(budgetAmount.replace(',', '.'));
      await addExpense({
        month_key: currentMonthKey,
        title: title.trim(),
        category,
        budget_amount:
          Number.isFinite(numericBudget) && numericBudget > 0
            ? Math.round(numericBudget * 100) / 100
            : Math.round(numericAmount * 100) / 100,
        actual_amount: Math.round(numericAmount * 100) / 100,
        is_paid: isPaid,
        is_recurring: isRecurring,
        due_day: parsedDay,
        note: null,
        pokemon_id: CATEGORY_META[category].defaultPokemonId,
      });
      hapticSuccess();
      showNotice(isPaid ? 'Gasto pagado y restado de Queda' : 'Anotado como pendiente');
    }

    setTitle('');
    setAmount('');
    setBudgetAmount('');
    setPerson('');
    setLoanNote('');
    setLoanDueDate('');
    setIsRecurring(false);
    setIsPaid(true);
    setPaidTouchedManually(false);
    setError(null);
    onClose();
  };

  const modalTitle =
    mode === 'expense' ? 'Anotar gasto' : mode === 'income' ? 'Anotar ingreso' : 'Anotar préstamo';

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title={modalTitle}
      onSubmit={(e) => void handleSubmit(e)}
      footer={
        <div className="space-y-2">
          {error && (
            <p className="rounded-xl border border-[#D97B66] bg-[#F8E0DA] px-3 py-2 text-xs font-bold text-[#6B2416] dark:bg-[#332120] dark:text-[#FAE3DF]">
              {error}
            </p>
          )}
          <button
            type="submit"
            className={`min-h-[48px] w-full cursor-pointer rounded-2xl text-sm font-bold text-white shadow-xs transition hover:brightness-105 active:scale-[0.99] ${
              mode === 'loan' ? 'bg-[#6874C4]' : 'bg-[#3E966D]'
            }`}
          >
            {mode === 'loan'
              ? 'Guardar préstamo'
              : mode === 'income'
                ? 'Guardar ingreso'
                : isPaid
                  ? 'Guardar como pagado'
                  : 'Guardar como pendiente'}
          </button>
        </div>
      }
    >
      <div className="space-y-3 pb-1">
        {/* 3-way mode switch: Gasto | Ingreso | Préstamo */}
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#EFEDE7] p-1 dark:bg-[#13111A]">
          <button
            type="button"
            onClick={() => {
              hapticLight();
              setMode('expense');
              setError(null);
            }}
            className={`min-h-[38px] cursor-pointer rounded-xl text-xs font-bold transition ${
              mode === 'expense'
                ? 'bg-white text-[#1C1C1E] shadow-xs dark:bg-[#312C45] dark:text-[#F3F1F8]'
                : 'text-[#5C5C62] dark:text-[#ABA4BF]'
            }`}
          >
            Gasto
          </button>
          <button
            type="button"
            onClick={() => {
              hapticLight();
              setMode('income');
              setError(null);
            }}
            className={`min-h-[38px] cursor-pointer rounded-xl text-xs font-bold transition ${
              mode === 'income'
                ? 'bg-[#D5EFE3] text-[#144D33] shadow-xs dark:bg-[#1C2E26] dark:text-[#DCF5E8]'
                : 'text-[#5C5C62] dark:text-[#ABA4BF]'
            }`}
          >
            Ingreso
          </button>
          <button
            type="button"
            onClick={() => {
              hapticLight();
              setMode('loan');
              setError(null);
            }}
            className={`flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-xl text-xs font-bold transition ${
              mode === 'loan'
                ? 'bg-[#E3E6F8] text-[#232B66] shadow-xs dark:bg-[#2B2446] dark:text-[#EDE8FF]'
                : 'text-[#5C5C62] dark:text-[#ABA4BF]'
            }`}
          >
            <HandCoins className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Préstamo
          </button>
        </div>

        {/* Amount Box */}
        <div className="debossed-input rounded-2xl p-3">
          <span className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-[#5C5C62] dark:text-[#ABA4BF]">
            {mode === 'loan' ? '¿Cuánto prestaste?' : mode === 'income' ? '¿Cuánto entró?' : 'Importe (€)'}
          </span>
          <div className="flex items-center gap-2">
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="font-display w-full bg-transparent text-3xl font-semibold text-[#1C1C1E] placeholder:text-[#8E8E93] focus:outline-none tabular-nums dark:text-[#F3F1F8]"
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
                className="liquid-pill min-h-[34px] flex-1 cursor-pointer rounded-xl text-xs font-bold text-[#1C1C1E] transition active:scale-95 tabular-nums dark:text-[#F3F1F8]"
              >
                +{val}€
              </button>
            ))}
          </div>
        </div>

        {mode === 'loan' ? (
          <>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                ¿A quién le prestaste?
              </span>
              <input
                type="text"
                placeholder="Ej: Mamá, Tía..."
                value={person}
                onChange={(e) => setPerson(e.target.value)}
                className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
              />
            </label>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
              {recentPeople.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    hapticLight();
                    setPerson(p);
                  }}
                  className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold transition active:scale-95 ${
                    person.trim().toLowerCase() === p.toLowerCase()
                      ? 'border-[#6874C4] bg-[#E3E6F8] text-[#232B66] dark:bg-[#2B2446] dark:text-[#EDE8FF]'
                      : 'border-[#DFDDD5] bg-[#F6F5F0] text-[#5C5C62] dark:border-[#39334F] dark:bg-[#1B1826] dark:text-[#ABA4BF]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                Motivo (opcional)
              </span>
              <input
                type="text"
                placeholder="Ej: Farmacia, súper, taxi..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                  Fecha prestado
                </span>
                <input
                  type="date"
                  value={lentDate}
                  onChange={(e) => setLentDate(e.target.value)}
                  className="debossed-input w-full rounded-xl px-2.5 py-2 text-xs font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                  Fecha cobro (opc.)
                </span>
                <input
                  type="date"
                  value={loanDueDate}
                  onChange={(e) => setLoanDueDate(e.target.value)}
                  className="debossed-input w-full rounded-xl px-2.5 py-2 text-xs font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
                />
              </label>
            </div>
            <p className="rounded-xl bg-[#E3E6F8]/70 px-3 py-2 text-[11px] font-semibold text-[#232B66] dark:bg-[#222538] dark:text-[#DCDFF5]">
              Descuenta de tu &ldquo;Queda&rdquo; este mes. Si dejas la fecha de cobro vacía, no te molestará con notificaciones diarias; cuando te devuelvan, táchalo y suma solito a tus ingresos.
            </p>
          </>
        ) : (
          <>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                {mode === 'expense' ? 'Concepto' : 'Fuente del ingreso'}
              </span>
              <input
                type="text"
                placeholder={mode === 'expense' ? 'Ej: Luz, café, súper...' : 'Ej: Sueldo, extra...'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
              />
            </label>

            {mode === 'income' && (
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                  Día del mes
                </span>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  className="debossed-input w-full rounded-xl px-3 py-2 text-sm font-bold text-[#1C1C1E] tabular-nums dark:text-[#F3F1F8]"
                />
              </label>
            )}

            {mode === 'expense' && (
              <>
                <div>
                  <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                    Categoría
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(Object.keys(CATEGORY_META) as ExpenseCategory[]).map((cat) => {
                      const meta = CATEGORY_META[cat];
                      const active = category === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            hapticLight();
                            setCategory(cat);
                          }}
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
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                      Presupuesto (opc.)
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      placeholder="Igual al importe"
                      value={budgetAmount}
                      onChange={(e) => setBudgetAmount(e.target.value)}
                      className="debossed-input w-full rounded-xl px-3 py-2 text-sm font-bold text-[#1C1C1E] tabular-nums dark:text-[#F3F1F8]"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                      Día del mes
                    </span>
                    <input
                      type="number"
                      min="1"
                      max="31"
                      value={dueDay}
                      onChange={(e) => handleDueDayChange(e.target.value)}
                      className="debossed-input w-full rounded-xl px-3 py-2 text-sm font-bold text-[#1C1C1E] tabular-nums dark:text-[#F3F1F8]"
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border-2 border-[#DFDDD5] bg-[#F6F5F0] px-3 py-2 text-xs font-bold text-[#1C1C1E] dark:border-[#484163] dark:bg-[#2B273A] dark:text-[#F3F1F8]">
                    <input
                      type="checkbox"
                      checked={isPaid}
                      onChange={(e) => {
                        setPaidTouchedManually(true);
                        setIsPaid(e.target.checked);
                      }}
                      className="h-4 w-4 accent-[#3E966D]"
                    />
                    Pagado
                  </label>
                  <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border-2 border-[#8A94D6] bg-[#E3E6F8] px-3 py-2 text-xs font-bold text-[#232B66] dark:border-[#6874C4] dark:bg-[#222538] dark:text-[#E6E9FA]">
                    <input
                      type="checkbox"
                      checked={isRecurring}
                      onChange={(e) => handleToggleRecurring(e.target.checked)}
                      className="h-4 w-4 accent-[#3E966D]"
                    />
                    <Repeat className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Mensual
                  </label>
                </div>

                <p className="rounded-xl bg-[#F5E8C8]/70 px-3 py-2 text-[11px] font-semibold text-[#5E400C] dark:bg-[#332B1A]/75 dark:text-[#F5E8C8]">
                  Solo se resta de &ldquo;Queda&rdquo; cuando está marcado como <strong>Pagado</strong>. Si lo dejas sin marcar, queda anotado como pendiente.
                </p>
              </>
            )}
          </>
        )}
      </div>
    </BottomSheetModal>
  );
}
