import { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  HandCoins,
  Plus,
  Scissors,
  Trash2,
} from 'lucide-react';
import { CATEGORY_META, type ExpenseCategory, type Loan } from '../types/finance';
import {
  formatEUR,
  formatMonthShort,
  formatMonthTitle,
  getDaysInMonth,
  getFirstWeekdayOffsetMon,
  getMonthKey,
  MONTH_NAMES_ES,
  MONTH_SHORT_ES,
  parseMonthKey,
  shiftMonthKey,
} from '../lib/format';
import { getPlannedAmount } from '../lib/financialCoach';
import { hapticLight, hapticSuccess } from '../lib/haptics';
import { getPokemonForMonth, getSeasonForMonth } from '../lib/pokemon';
import { usePuchitoStore } from '../store/usePuchitoStore';
import { PokemonAvatar } from './PokemonAvatar';
import { BottomSheetModal } from './BottomSheetModal';
import type { QuickAddMode } from './QuickAddModal';

interface CalendarViewProps {
  onOpenQuickAdd: (preset?: {
    mode?: QuickAddMode;
    category?: ExpenseCategory;
    dueDay?: number | null;
  }) => void;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function CalendarView({ onOpenQuickAdd }: CalendarViewProps) {
  const {
    state,
    currentMonthKey,
    setCurrentMonthKey,
    currentExpenses,
    currentIncomes,
    toggleExpensePaid,
    deleteExpense,
    restoreExpense,
    toggleLoanReturned,
    showUndoToast,
    showNotice,
    theme,
  } = usePuchitoStore();
  const isDark = theme === 'dark';

  const [direction, setDirection] = useState<1 | -1>(1);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(() => parseMonthKey(currentMonthKey).year);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const { year, month } = parseMonthKey(currentMonthKey);
  const season = getSeasonForMonth(month);
  const monthPokemon = getPokemonForMonth(month, isDark);
  const daysInMonth = getDaysInMonth(currentMonthKey);
  const offset = getFirstWeekdayOffsetMon(currentMonthKey);

  const expensesByDay = useMemo(() => {
    const map = new Map<number, typeof currentExpenses>();
    for (const e of currentExpenses) {
      if (e.due_day && e.due_day >= 1 && e.due_day <= daysInMonth) {
        const list = map.get(e.due_day) ?? [];
        list.push(e);
        map.set(e.due_day, list);
      }
    }
    return map;
  }, [currentExpenses, daysInMonth]);

  const incomesByDay = useMemo(() => {
    const map = new Map<number, typeof currentIncomes>();
    for (const i of currentIncomes) {
      if (i.day_of_month && i.day_of_month >= 1 && i.day_of_month <= daysInMonth) {
        const list = map.get(i.day_of_month) ?? [];
        list.push(i);
        map.set(i.day_of_month, list);
      }
    }
    return map;
  }, [currentIncomes, daysInMonth]);

  const loansByDay = useMemo(() => {
    const map = new Map<number, Loan[]>();
    for (const l of state.loans ?? []) {
      if (!l.due_date || !l.due_date.startsWith(currentMonthKey + '-')) continue;
      const d = Number(l.due_date.slice(8, 10));
      if (d >= 1 && d <= daysInMonth) {
        const list = map.get(d) ?? [];
        list.push(l);
        map.set(d, list);
      }
    }
    return map;
  }, [state.loans, currentMonthKey, daysInMonth]);

  const upcomingItems = useMemo(() => {
    const items: Array<
      | { kind: 'expense'; day: number; id: string; title: string; amount: number; category: ExpenseCategory }
      | { kind: 'loan'; day: number; id: string; title: string; amount: number; loan: Loan }
    > = [];
    for (const e of currentExpenses) {
      if (!e.is_paid) {
        items.push({
          kind: 'expense',
          day: e.due_day ?? 32,
          id: e.id,
          title: e.title,
          amount: getPlannedAmount(e),
          category: e.category,
        });
      }
    }
    for (const [day, list] of loansByDay.entries()) {
      for (const l of list) {
        if (!l.is_returned) {
          items.push({
            kind: 'loan',
            day,
            id: l.id,
            title: `Cobrar: ${l.person}`,
            amount: Math.max(0, l.amount - l.returned_amount),
            loan: l,
          });
        }
      }
    }
    return items.sort((a, b) => a.day - b.day);
  }, [currentExpenses, loansByDay]);

  const now = new Date();
  const realMonthKey = getMonthKey(now);
  const isCurrentRealMonth = now.getFullYear() === year && now.getMonth() + 1 === month;
  const todayDate = isCurrentRealMonth ? now.getDate() : -1;

  const goPrev = () => {
    hapticLight();
    setDirection(-1);
    setSelectedDay(null);
    setCurrentMonthKey(shiftMonthKey(currentMonthKey, -1));
  };

  const tearToNext = () => {
    setDirection(1);
    setSelectedDay(null);
    hapticLight();
    setCurrentMonthKey(shiftMonthKey(currentMonthKey, 1));
  };

  const goToday = () => {
    hapticLight();
    setDirection(realMonthKey >= currentMonthKey ? 1 : -1);
    setCurrentMonthKey(realMonthKey);
    setSelectedDay(now.getDate());
  };

  const openPicker = () => {
    setPickerYear(year);
    setPickerOpen(true);
  };

  const selectPickerMonth = (mIndex: number) => {
    const nextKey = `${pickerYear}-${String(mIndex + 1).padStart(2, '0')}`;
    setDirection(nextKey >= currentMonthKey ? 1 : -1);
    setSelectedDay(null);
    setCurrentMonthKey(nextKey);
    setPickerOpen(false);
    hapticLight();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const t = e.changedTouches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 58 && Math.abs(dx) > Math.abs(dy) * 1.45) {
      if (dx < 0) tearToNext();
      else goPrev();
    }
  };

  const handleToggleLoan = async (loan: Loan) => {
    hapticLight();
    const res = await toggleLoanReturned(loan.id, currentMonthKey);
    if (res.returnedNow) {
      hapticSuccess();
      showNotice(`Sumado +${formatEUR(res.amountDelta)} a Ingresos de ${formatMonthShort(currentMonthKey)}`);
    } else {
      showNotice(`"${loan.person}" volvió a pendiente`);
    }
  };

  const selectedDayExpenses = selectedDay ? expensesByDay.get(selectedDay) ?? [] : [];
  const selectedDayIncomes = selectedDay ? incomesByDay.get(selectedDay) ?? [] : [];
  const selectedDayLoans = selectedDay ? loansByDay.get(selectedDay) ?? [] : [];

  return (
    <div className="space-y-4">
      {/* Top controls: Anterior | Hoy | Arrancar hoja */}
      <div className="flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={goPrev}
          className="liquid-pill flex min-h-[38px] cursor-pointer items-center gap-1 rounded-full px-3 text-xs font-bold text-[#1C1C1E] transition active:scale-95 dark:text-[#F3F1F8]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Ant.
        </button>

        <button
          type="button"
          onClick={goToday}
          className="liquid-pill flex min-h-[38px] cursor-pointer items-center gap-1 rounded-full px-3 text-xs font-bold text-[#3E966D] transition active:scale-95 dark:text-[#5DC293]"
        >
          <CalendarIcon className="h-3.5 w-3.5" aria-hidden="true" />
          Hoy
        </button>

        <button
          type="button"
          onClick={tearToNext}
          className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[#CC6652] px-3.5 text-xs font-bold text-white shadow-xs transition hover:brightness-105 active:scale-95"
        >
          <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
          Arrancar hoja
        </button>
      </div>

      {/* Physical Wall Calendar Frame with Binder Rings + Horizontal Swipe */}
      <div
        className="relative pt-4"
        style={{ perspective: 1200 }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 z-20 flex justify-between"
        >
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="spiral-ring" />
          ))}
        </div>

        <div
          aria-hidden="true"
          className="absolute inset-x-2 -bottom-2 top-6 rounded-[28px] border-2 border-[#DFDDD5] bg-[#EAE8E0] shadow-xs dark:border-[#39334F] dark:bg-[#1B1826]"
        />

        <div className="relative min-h-[430px]">
          <AnimatePresence mode="popLayout" custom={direction}>
            <motion.article
              key={currentMonthKey}
              custom={direction}
              initial={
                direction === 1
                  ? { opacity: 0.9, y: -6, scale: 0.985, rotate: 0 }
                  : { opacity: 0, y: -44, rotate: -5, scale: 0.96 }
              }
              animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
              exit={
                direction === 1
                  ? {
                      opacity: 0,
                      y: 140,
                      x: 20,
                      rotate: 10,
                      scale: 0.94,
                      transition: { duration: 0.45, ease: [0.42, 0, 0.58, 1] },
                    }
                  : { opacity: 0, y: 24, scale: 0.96, transition: { duration: 0.22 } }
              }
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              style={{ transformOrigin: '16% 0%' }}
              className="paper-card relative z-10 overflow-hidden rounded-[28px]"
            >
              {/* Seasonal 2D Pastel Village Banner */}
              <div className="relative h-44 overflow-hidden sm:h-52">
                <img
                  src={season.image}
                  alt={`Pueblo pastel de ${season.label}`}
                  className={`h-full w-full object-cover object-center ${
                    isDark ? 'brightness-75 contrast-110' : ''
                  }`}
                />
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 ${
                    isDark
                      ? 'bg-gradient-to-t from-[#211E2D] via-[#211E2D]/35 to-transparent'
                      : 'bg-gradient-to-t from-[#FFFFFF] via-[#FFFFFF]/25 to-transparent'
                  }`}
                />

                <div className="absolute bottom-2 left-4 right-4 flex items-end justify-between">
                  <button
                    type="button"
                    onClick={openPicker}
                    aria-label="Elegir mes y año"
                    className="cursor-pointer text-left transition active:scale-95"
                  >
                    <span
                      style={{ backgroundColor: season.badgeBg, color: season.badgeText }}
                      className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow-xs"
                    >
                      {season.label} · {year} ▾
                    </span>
                    <h2 className="font-display text-[30px] font-semibold leading-none text-[#1C1C1E] dark:text-[#F3F1F8]">
                      {MONTH_NAMES_ES[month - 1]}
                    </h2>
                  </button>
                  <div
                    title={monthPokemon.name}
                    className="rounded-full border-2 border-white bg-white/90 p-1 shadow-sm dark:border-[#484163] dark:bg-[#211E2D]/95"
                  >
                    <PokemonAvatar
                      id={monthPokemon.id}
                      alt={monthPokemon.name}
                      mode="artwork"
                      size={50}
                      respectTheme={false}
                    />
                  </div>
                </div>
              </div>

              {/* Weekday row */}
              <div className="grid grid-cols-7 border-b-2 border-[#DFDDD5] px-1.5 pb-2 pt-1 dark:border-[#39334F] sm:px-3">
                {WEEKDAYS.map((day, idx) => (
                  <div
                    key={day}
                    className={`min-w-0 text-center text-[10.5px] font-bold uppercase tracking-wide sm:text-[11px] ${
                      idx >= 5
                        ? 'text-[#CC6652] dark:text-[#E28573]'
                        : 'text-[#5C5C62] dark:text-[#ABA4BF]'
                    }`}
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Days Grid — tightened for 360px phones so column 7 (Dom) never clips */}
              <div className="grid grid-cols-7 gap-1 px-1.5 py-2 sm:gap-1.5 sm:p-3">
                {Array.from({ length: offset }).map((_, i) => (
                  <div
                    key={`empty-${i}`}
                    className="min-h-[54px] min-w-0 rounded-xl bg-[#EAE8E0]/45 dark:bg-[#1B1826]/55"
                  />
                ))}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const dayNum = i + 1;
                  const dayExpenses = expensesByDay.get(dayNum) ?? [];
                  const dayIncomes = incomesByDay.get(dayNum) ?? [];
                  const dayLoans = loansByDay.get(dayNum) ?? [];
                  const hasItems =
                    dayExpenses.length > 0 || dayIncomes.length > 0 || dayLoans.length > 0;
                  const isToday = dayNum === todayDate;
                  const firstExpense = dayExpenses[0];
                  const dayTotal = dayExpenses.reduce((s, e) => s + getPlannedAmount(e), 0);
                  const allPaid = dayExpenses.length > 0 && dayExpenses.every((e) => e.is_paid);
                  const hasPendingLoan = dayLoans.some((l) => !l.is_returned);

                  return (
                    <button
                      key={dayNum}
                      type="button"
                      onClick={() => setSelectedDay(dayNum)}
                      aria-label={`Día ${dayNum}, ${dayExpenses.length} gastos, ${dayIncomes.length} ingresos, ${dayLoans.length} préstamos`}
                      className={`relative flex min-h-[56px] min-w-0 cursor-pointer flex-col items-center justify-between overflow-hidden rounded-xl border p-0.5 text-left transition active:scale-95 sm:min-h-[58px] sm:border-2 sm:p-1 ${
                        isToday
                          ? 'border-[#CC6652] bg-[#F8E0DA]/75 dark:border-[#CC6652] dark:bg-[#332120]'
                          : hasItems
                            ? 'border-[#D8D5CC] bg-[#FFFFFF] dark:border-[#484163] dark:bg-[#2B273A]'
                            : 'border-transparent bg-[#F2F1EC]/75 hover:border-[#DFDDD5] dark:bg-[#1B1826] dark:hover:border-[#39334F]'
                      }`}
                    >
                      <div className="flex w-full min-w-0 items-center justify-between px-0.5">
                        <span
                          className={`text-[10.5px] font-bold leading-none tabular-nums sm:text-[11px] ${
                            isToday
                              ? 'rounded-full bg-[#CC6652] px-1.5 py-0.5 text-white'
                              : 'text-[#1C1C1E] dark:text-[#F3F1F8]'
                          }`}
                        >
                          {dayNum}
                        </span>
                        {allPaid ? (
                          <span
                            aria-hidden="true"
                            className="flex h-3 w-3 shrink-0 items-center justify-center rounded-full bg-[#3E966D] text-white sm:h-3.5 sm:w-3.5"
                          >
                            <Check className="h-2 w-2 sm:h-2.5 sm:w-2.5" strokeWidth={3} />
                          </span>
                        ) : (
                          <span className="flex items-center gap-0.5">
                            {dayIncomes.length > 0 && (
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 rounded-full bg-[#3E966D]"
                              />
                            )}
                            {hasPendingLoan && (
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 rounded-full bg-[#6874C4]"
                              />
                            )}
                          </span>
                        )}
                      </div>

                      {firstExpense ? (
                        <span
                          style={{
                            backgroundColor: allPaid
                              ? '#D5EFE3'
                              : CATEGORY_META[firstExpense.category].bg,
                            color: allPaid
                              ? '#144D33'
                              : CATEGORY_META[firstExpense.category].text,
                            transform: `rotate(${dayNum % 2 === 0 ? -1.5 : 1.5}deg)`,
                          }}
                          className="postit-card mt-0.5 flex w-full min-w-0 items-center justify-center rounded-md px-0.5 py-0.5 text-[8.5px] font-bold leading-none tabular-nums sm:py-1 sm:text-[9px]"
                        >
                          <span className="truncate">{Math.round(dayTotal)}€</span>
                        </span>
                      ) : dayIncomes.length > 0 ? (
                        <span className="postit-card mt-0.5 flex w-full min-w-0 -rotate-1 items-center justify-center rounded-md bg-[#D5EFE3] px-0.5 py-0.5 text-[8.5px] font-bold leading-none text-[#144D33] tabular-nums sm:py-1 sm:text-[9px]">
                          <span className="truncate">
                            +{Math.round(dayIncomes.reduce((s, x) => s + x.amount, 0))}€
                          </span>
                        </span>
                      ) : dayLoans.length > 0 ? (
                        <span className="postit-card mt-0.5 flex w-full min-w-0 rotate-1 items-center justify-center rounded-md bg-[#E3E6F8] px-0.5 py-0.5 text-[8.5px] font-bold leading-none text-[#232B66] tabular-nums sm:py-1 sm:text-[9px]">
                          <span className="truncate">
                            {Math.round(
                              dayLoans.reduce((s, l) => s + Math.max(0, l.amount - l.returned_amount), 0)
                            )}
                            €
                          </span>
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="perforated-divider flex flex-wrap items-center justify-between gap-2 bg-[#F2F1EC]/80 px-4 py-2 text-[10.5px] font-bold text-[#5C5C62] dark:bg-[#1B1826]/80 dark:text-[#ABA4BF]">
                <span>Desliza ↔ para cambiar de mes</span>
                <span className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1 text-[#144D33] dark:text-[#5DC293]">
                    <span className="h-2 w-2 rounded-full bg-[#3E966D]" /> Ingreso/Pagado
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#232B66] dark:text-[#AEB7EE]">
                    <span className="h-2 w-2 rounded-full bg-[#6874C4]" /> Préstamo
                  </span>
                </span>
              </div>
            </motion.article>
          </AnimatePresence>
        </div>
      </div>

      {/* Upcoming Due Items Card */}
      <section className="paper-card rounded-[28px] p-4 sm:p-5">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="font-display text-[20px] font-semibold leading-none text-[#1C1C1E] dark:text-[#F3F1F8]">
            Próximos vencimientos
          </h3>
          <span className="text-[11px] font-bold text-[#5C5C62] tabular-nums dark:text-[#ABA4BF]">
            {upcomingItems.length} pendientes
          </span>
        </div>

        {upcomingItems.length === 0 ? (
          <p className="rounded-2xl bg-[#D5EFE3]/70 px-3.5 py-2.5 text-xs font-bold text-[#144D33] dark:bg-[#1C2E26] dark:text-[#DCF5E8]">
            ¡Todo al día en {formatMonthTitle(currentMonthKey)}! No quedan pagos ni cobros pendientes.
          </p>
        ) : (
          <div className="space-y-2">
            {upcomingItems.slice(0, 6).map((item) => {
              const isLoan = item.kind === 'loan';
              return (
                <div
                  key={`${item.kind}-${item.id}`}
                  className="flex items-center gap-2.5 rounded-2xl border border-[#DFDDD5] bg-[#F6F5F0] px-3 py-2 dark:border-[#39334F] dark:bg-[#1B1826]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (item.kind === 'loan') {
                        void handleToggleLoan(item.loan);
                      } else {
                        hapticLight();
                        void toggleExpensePaid(item.id);
                      }
                    }}
                    aria-label={`Marcar ${item.title}`}
                    className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 ${
                      isLoan ? 'border-[#6874C4] bg-white dark:bg-[#222538]' : 'border-[#8E8E93]'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-[#1C1C1E] dark:text-[#F3F1F8]">
                      {item.title}
                    </span>
                    <span className="text-[11px] font-bold text-[#5C5C62] tabular-nums dark:text-[#ABA4BF]">
                      {item.day <= 31 ? `Día ${item.day}` : 'Sin día'} ·{' '}
                      {isLoan ? 'Préstamo por cobrar' : CATEGORY_META[item.category].shortLabel}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-bold tabular-nums ${
                      isLoan
                        ? 'text-[#232B66] dark:text-[#D5DBFA]'
                        : 'text-[#6B2416] dark:text-[#F5B7AB]'
                    }`}
                  >
                    {formatEUR(item.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick Month / Year Picker Modal */}
      <BottomSheetModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Ir a mes y año"
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-3 pb-2">
          <div className="flex items-center justify-between rounded-2xl bg-[#EFEDE7] p-1.5 dark:bg-[#13111A]">
            <button
              type="button"
              onClick={() => setPickerYear((y) => y - 1)}
              aria-label="Año anterior"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white text-[#1C1C1E] shadow-xs dark:bg-[#312C45] dark:text-[#F3F1F8]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-xl font-semibold text-[#1C1C1E] tabular-nums dark:text-[#F3F1F8]">
              {pickerYear}
            </span>
            <button
              type="button"
              onClick={() => setPickerYear((y) => y + 1)}
              aria-label="Año siguiente"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white text-[#1C1C1E] shadow-xs dark:bg-[#312C45] dark:text-[#F3F1F8]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {MONTH_SHORT_ES.map((label, idx) => {
              const key = `${pickerYear}-${String(idx + 1).padStart(2, '0')}`;
              const isSelected = key === currentMonthKey;
              const isReal = key === realMonthKey;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => selectPickerMonth(idx)}
                  className={`min-h-[44px] cursor-pointer rounded-xl border-2 text-sm font-bold transition active:scale-95 ${
                    isSelected
                      ? 'border-[#3E966D] bg-[#D5EFE3] text-[#144D33] dark:bg-[#1C2E26] dark:text-[#DCF5E8]'
                      : isReal
                        ? 'border-[#CC6652] bg-[#F8E0DA] text-[#6B2416] dark:bg-[#332120] dark:text-[#FAE3DF]'
                        : 'border-[#DFDDD5] bg-[#F6F5F0] text-[#1C1C1E] dark:border-[#39334F] dark:bg-[#1B1826] dark:text-[#F3F1F8]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </BottomSheetModal>

      {/* Selected Day Detail Sheet */}
      <BottomSheetModal
        open={selectedDay !== null}
        onClose={() => setSelectedDay(null)}
        title={selectedDay !== null ? `${selectedDay} de ${formatMonthTitle(currentMonthKey)}` : ''}
        subtitle={`${selectedDayExpenses.length} gastos · ${selectedDayIncomes.length} ingresos · ${selectedDayLoans.length} préstamos`}
        footer={
          selectedDay !== null ? (
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const d = selectedDay;
                  setSelectedDay(null);
                  onOpenQuickAdd({ mode: 'expense', dueDay: d });
                }}
                className="flex min-h-[42px] cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#CC6652] px-2 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Gasto
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = selectedDay;
                  setSelectedDay(null);
                  onOpenQuickAdd({ mode: 'income', dueDay: d });
                }}
                className="flex min-h-[42px] cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#3E966D] px-2 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Ingreso
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = selectedDay;
                  setSelectedDay(null);
                  onOpenQuickAdd({ mode: 'loan', dueDay: d });
                }}
                className="flex min-h-[42px] cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#6874C4] px-2 text-xs font-bold text-white"
              >
                <HandCoins className="h-3.5 w-3.5" /> Préstamo
              </button>
            </div>
          ) : undefined
        }
      >
        <div className="space-y-2 pb-1">
          {selectedDayIncomes.map((inc) => (
            <div
              key={inc.id}
              className="flex items-center justify-between rounded-2xl border-2 border-[#4CA37A] bg-[#D5EFE3] px-3.5 py-2.5 text-[#144D33]"
            >
              <div>
                <span className="block text-[10px] font-bold uppercase opacity-80">Ingreso</span>
                <span className="text-sm font-bold">{inc.label}</span>
              </div>
              <span className="text-sm font-bold tabular-nums">+{formatEUR(inc.amount)}</span>
            </div>
          ))}

          {selectedDayLoans.map((loan) => {
            const pending = Math.max(0, loan.amount - loan.returned_amount);
            return (
              <div
                key={loan.id}
                className="flex items-center gap-2.5 rounded-2xl border-2 border-[#8A94D6] bg-[#E3E6F8] px-3 py-2.5 text-[#232B66]"
              >
                <button
                  type="button"
                  onClick={() => void handleToggleLoan(loan)}
                  aria-label={`Marcar devuelto ${loan.person}`}
                  className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 ${
                    loan.is_returned ? 'border-[#3E966D] bg-[#3E966D] text-white' : 'border-[#6874C4] bg-white'
                  }`}
                >
                  {loan.is_returned && <Check className="h-4 w-4" strokeWidth={3} />}
                </button>
                <div className="min-w-0 flex-1">
                  <span className={`block truncate text-sm font-bold ${loan.is_returned ? 'line-through opacity-65' : ''}`}>
                    {loan.person} · {loan.concept}
                  </span>
                  <span className="text-[10px] font-bold uppercase opacity-80">
                    {loan.is_returned ? 'Devuelto' : 'Cobro de préstamo'}
                  </span>
                </div>
                <span className="text-sm font-bold tabular-nums">{formatEUR(loan.is_returned ? loan.amount : pending)}</span>
              </div>
            );
          })}

          {selectedDayExpenses.map((exp) => {
            const meta = CATEGORY_META[exp.category];
            return (
              <div
                key={exp.id}
                className="flex items-center gap-2 rounded-2xl border-2 border-[#DFDDD5] bg-[#F6F5F0] px-3 py-2.5 dark:border-[#39334F] dark:bg-[#1B1826]"
              >
                <button
                  type="button"
                  onClick={() => {
                    hapticLight();
                    void toggleExpensePaid(exp.id);
                  }}
                  aria-label={`Marcar ${exp.title}`}
                  className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 ${
                    exp.is_paid
                      ? 'border-[#3E966D] bg-[#3E966D] text-white'
                      : 'border-[#8E8E93] bg-transparent'
                  }`}
                >
                  {exp.is_paid && <Check className="h-4 w-4" strokeWidth={3} />}
                </button>
                <div className="min-w-0 flex-1">
                  <span
                    className={`block truncate text-sm font-bold ${
                      exp.is_paid
                        ? 'text-[#7A7A82] line-through dark:text-[#787882]'
                        : 'text-[#1C1C1E] dark:text-[#F3F1F8]'
                    }`}
                  >
                    {exp.title}
                  </span>
                  <span
                    style={{ backgroundColor: meta.bg, color: meta.text }}
                    className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold"
                  >
                    {meta.shortLabel} · {exp.is_paid ? 'Pagado' : 'Pendiente'}
                  </span>
                </div>
                <span className="text-sm font-bold text-[#1C1C1E] tabular-nums dark:text-[#F3F1F8]">
                  {formatEUR(getPlannedAmount(exp))}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void deleteExpense(exp.id);
                    showUndoToast(`Eliminado: ${exp.title}`, () => {
                      void restoreExpense(exp);
                    });
                  }}
                  aria-label={`Eliminar ${exp.title}`}
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#7A7A82] hover:bg-[#F6DDD7] hover:text-[#6B2416]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}

          {selectedDayExpenses.length === 0 &&
            selectedDayIncomes.length === 0 &&
            selectedDayLoans.length === 0 && (
              <div className="flex flex-col items-center gap-2 py-6 text-center">
                <PokemonAvatar
                  id={monthPokemon.id}
                  alt={monthPokemon.name}
                  mode="artwork"
                  size={56}
                  respectTheme={false}
                />
                <p className="text-sm font-bold text-[#5C5C62] dark:text-[#ABA4BF]">Día libre</p>
              </div>
            )}
        </div>
      </BottomSheetModal>
    </div>
  );
}
