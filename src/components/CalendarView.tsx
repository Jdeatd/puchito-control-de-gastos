import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, ChevronLeft, Plus, Scissors, X } from 'lucide-react';
import { CATEGORY_META, type ExpenseCategory } from '../types/finance';
import {
  formatEUR,
  formatMonthTitle,
  getDaysInMonth,
  getFirstWeekdayOffsetMon,
  MONTH_NAMES_ES,
  parseMonthKey,
  shiftMonthKey,
} from '../lib/format';
import { getSeasonForMonth } from '../lib/pokemon';
import { usePuchitoStore } from '../store/usePuchitoStore';
import { PokemonAvatar } from './PokemonAvatar';

interface CalendarViewProps {
  onOpenQuickAdd: (preset?: { category?: ExpenseCategory; dueDay?: number | null }) => void;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function CalendarView({ onOpenQuickAdd }: CalendarViewProps) {
  const {
    currentMonthKey,
    setCurrentMonthKey,
    currentExpenses,
    currentIncomes,
    toggleExpensePaid,
    theme,
  } = usePuchitoStore();
  const isDark = theme === 'dark';

  const [direction, setDirection] = useState<1 | -1>(1);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const { year, month } = parseMonthKey(currentMonthKey);
  const season = getSeasonForMonth(month);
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

  const now = new Date();
  const isCurrentRealMonth = now.getFullYear() === year && now.getMonth() + 1 === month;
  const todayDate = isCurrentRealMonth ? now.getDate() : -1;

  const goPrev = () => {
    setDirection(-1);
    setSelectedDay(null);
    setCurrentMonthKey(shiftMonthKey(currentMonthKey, -1));
  };

  const tearToNext = () => {
    setDirection(1);
    setSelectedDay(null);
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([8, 25, 10]);
    }
    setCurrentMonthKey(shiftMonthKey(currentMonthKey, 1));
  };

  const selectedDayExpenses = selectedDay ? expensesByDay.get(selectedDay) ?? [] : [];
  const selectedDayIncomes = selectedDay ? incomesByDay.get(selectedDay) ?? [] : [];

  return (
    <div className="space-y-4">
      {/* Top tear-off controls */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={goPrev}
          className="liquid-pill flex min-h-[38px] cursor-pointer items-center gap-1 rounded-full px-3.5 text-xs font-bold text-[#1F1B18] transition active:scale-95 dark:text-[#F5F2EB]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Anterior
        </button>

        <button
          type="button"
          onClick={tearToNext}
          className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[#D96B52] px-4 text-xs font-bold text-white shadow-[0_6px_14px_-4px_rgba(217,107,82,0.48)] transition hover:brightness-105 active:scale-95"
        >
          <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
          Arrancar hoja
        </button>
      </div>

      {/* Physical Wall Calendar Frame with Binder Rings */}
      <div className="relative pt-4" style={{ perspective: 1200 }}>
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
          className="absolute inset-x-2 -bottom-2 top-6 rounded-[28px] border-2 border-[#D4C4B0] bg-[#EAE0D0] shadow-sm dark:border-[#3A3554] dark:bg-[#191727]"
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
                      ? 'bg-gradient-to-t from-[#211F33] via-[#211F33]/35 to-transparent'
                      : 'bg-gradient-to-t from-[#FFFDF9] via-[#FFFDF9]/25 to-transparent'
                  }`}
                />

                <div className="absolute bottom-2 left-4 right-4 flex items-end justify-between">
                  <div>
                    <span
                      style={{ backgroundColor: season.badgeBg, color: season.badgeText }}
                      className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow-xs"
                    >
                      {season.label} · {year}
                    </span>
                    <h2 className="font-display text-[30px] font-semibold leading-none text-[#1F1B18] dark:text-[#F5F2EB]">
                      {MONTH_NAMES_ES[month - 1]}
                    </h2>
                  </div>
                  <div className="rounded-full border-2 border-white bg-white/85 p-1 shadow-md dark:border-[#7C65E8] dark:bg-[#1E1B31]/90">
                    <PokemonAvatar id={season.pokemonId} mode="artwork" size={50} />
                  </div>
                </div>
              </div>

              {/* Weekday row */}
              <div className="grid grid-cols-7 border-b-2 border-[#E4D7C5] px-2 pb-2 pt-1 dark:border-[#3A3554] sm:px-3">
                {WEEKDAYS.map((day, idx) => (
                  <div
                    key={day}
                    className={`text-center text-[11px] font-bold uppercase tracking-wide ${
                      idx >= 5
                        ? 'text-[#D45E45] dark:text-[#FF8A75]'
                        : 'text-[#524940] dark:text-[#BEB8CE]'
                    }`}
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Days Grid */}
              <div className="grid grid-cols-7 gap-1 p-2 sm:gap-1.5 sm:p-3">
                {Array.from({ length: offset }).map((_, i) => (
                  <div
                    key={`empty-${i}`}
                    className="min-h-[54px] rounded-xl bg-[#EAE0D0]/35 dark:bg-[#181625]/50"
                  />
                ))}
                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const dayNum = i + 1;
                  const dayExpenses = expensesByDay.get(dayNum) ?? [];
                  const dayIncomes = incomesByDay.get(dayNum) ?? [];
                  const hasItems = dayExpenses.length > 0 || dayIncomes.length > 0;
                  const isToday = dayNum === todayDate;
                  const firstExpense = dayExpenses[0];
                  const dayTotal = dayExpenses.reduce((s, e) => s + e.actual_amount, 0);
                  const allPaid = dayExpenses.length > 0 && dayExpenses.every((e) => e.is_paid);

                  return (
                    <button
                      key={dayNum}
                      type="button"
                      onClick={() => setSelectedDay(dayNum)}
                      aria-label={`Día ${dayNum}, ${dayExpenses.length} ${dayExpenses.length === 1 ? 'gasto' : 'gastos'}`}
                      className={`relative flex min-h-[58px] cursor-pointer flex-col items-center justify-between rounded-xl border-2 p-1 text-left transition active:scale-95 ${
                        isToday
                          ? 'border-[#E05A45] bg-[#FBCFC3]/55 dark:border-[#FF7A66] dark:bg-[#432229]'
                          : hasItems
                            ? 'border-[#D4C4B0] bg-[#FFFDF9] dark:border-[#4B4470] dark:bg-[#2B2742]'
                            : 'border-transparent bg-[#EFE6D8]/55 hover:border-[#D4C4B0] dark:bg-[#1F1D30] dark:hover:border-[#454066]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className={`text-[11px] font-bold leading-none tabular-nums ${
                            isToday
                              ? 'rounded-full bg-[#E05A45] px-1.5 py-0.5 text-white'
                              : 'text-[#1F1B18] dark:text-[#F5F2EB]'
                          }`}
                        >
                          {dayNum}
                        </span>
                        {allPaid && (
                          <span
                            aria-hidden="true"
                            className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#1F9D68] text-white"
                          >
                            <Check className="h-2.5 w-2.5" strokeWidth={3} />
                          </span>
                        )}
                      </div>

                      {firstExpense ? (
                        <span
                          style={{
                            backgroundColor: allPaid
                              ? '#BBEAD2'
                              : CATEGORY_META[firstExpense.category].bg,
                            color: allPaid
                              ? '#0A472C'
                              : CATEGORY_META[firstExpense.category].text,
                            transform: `rotate(${dayNum % 2 === 0 ? -2.5 : 2.5}deg)`,
                          }}
                          className="postit-card mt-0.5 flex w-full items-center justify-center rounded-md px-0.5 py-1 text-[9px] font-bold leading-none tabular-nums"
                        >
                          <span className="truncate">{Math.round(dayTotal)}€</span>
                        </span>
                      ) : dayIncomes.length > 0 ? (
                        <span className="postit-card mt-0.5 flex w-full -rotate-2 items-center justify-center rounded-md bg-[#FCE3A6] px-0.5 py-1 text-[9px] font-bold leading-none text-[#6B3F00] tabular-nums">
                          +{Math.round(dayIncomes.reduce((s, x) => s + x.amount, 0))}€
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="perforated-divider flex items-center justify-end bg-[#FAF5EC]/60 px-4 py-2 text-[11px] font-bold text-[#0A4D2F] dark:bg-[#191727]/60 dark:text-[#4AE0A4]">
                <span className="inline-flex items-center gap-1">
                  <Check className="h-3 w-3" /> Pagado
                </span>
              </div>
            </motion.article>
          </AnimatePresence>
        </div>
      </div>

      {/* Selected Day Detail Sheet */}
      <AnimatePresence>
        {selectedDay !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#171622]/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
            onClick={() => setSelectedDay(null)}
          >
            <motion.div
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="paper-card w-full max-w-md rounded-t-3xl p-5 sm:rounded-3xl"
            >
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-[22px] font-semibold leading-none text-[#1F1B18] dark:text-[#F5F2EB]">
                    {selectedDay} de {formatMonthTitle(currentMonthKey)}
                  </h3>
                  <p className="mt-1 text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                    {selectedDayExpenses.length} {selectedDayExpenses.length === 1 ? 'gasto' : 'gastos'} · {selectedDayIncomes.length} {selectedDayIncomes.length === 1 ? 'ingreso' : 'ingresos'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  aria-label="Cerrar día"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#1F1B18] hover:bg-black/5 dark:text-[#F5F2EB] dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-64 space-y-2 overflow-y-auto">
                {selectedDayIncomes.map((inc) => (
                  <div
                    key={inc.id}
                    className="flex items-center justify-between rounded-2xl border-2 border-[#D9A026] bg-[#FCE3A6] px-3.5 py-2.5 text-[#4F2E00]"
                  >
                    <div>
                      <span className="block text-[10px] font-bold uppercase opacity-80">
                        Ingreso
                      </span>
                      <span className="text-sm font-bold">{inc.label}</span>
                    </div>
                    <span className="text-sm font-bold tabular-nums">+{formatEUR(inc.amount)}</span>
                  </div>
                ))}

                {selectedDayExpenses.map((exp) => {
                  const meta = CATEGORY_META[exp.category];
                  return (
                    <div
                      key={exp.id}
                      className="flex items-center gap-2.5 rounded-2xl border-2 border-[#D4C4B0] bg-[#FAF5EC] px-3 py-2.5 dark:border-[#454066] dark:bg-[#191727]"
                    >
                      <button
                        type="button"
                        onClick={() => void toggleExpensePaid(exp.id)}
                        aria-label={`Marcar ${exp.title}`}
                        className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 ${
                          exp.is_paid
                            ? 'border-[#1F9D68] bg-[#1F9D68] text-white'
                            : 'border-[#8F8273] bg-transparent'
                        }`}
                      >
                        {exp.is_paid && <Check className="h-4 w-4" strokeWidth={3} />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-sm font-bold ${
                            exp.is_paid
                              ? 'text-[#7C7165] line-through dark:text-[#7E7796]'
                              : 'text-[#1F1B18] dark:text-[#F5F2EB]'
                          }`}
                        >
                          {exp.title}
                        </span>
                        <span
                          style={{ backgroundColor: meta.bg, color: meta.text }}
                          className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold"
                        >
                          {meta.shortLabel}
                        </span>
                      </div>
                      <span className="text-sm font-bold text-[#1F1B18] tabular-nums dark:text-[#F5F2EB]">
                        {formatEUR(exp.actual_amount)}
                      </span>
                    </div>
                  );
                })}

                {selectedDayExpenses.length === 0 && selectedDayIncomes.length === 0 && (
                  <div className="flex flex-col items-center gap-2 py-6 text-center">
                    <PokemonAvatar id={season.pokemonId} mode="artwork" size={56} />
                    <p className="text-sm font-bold text-[#524940] dark:text-[#BEB8CE]">
                      Día libre
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  const d = selectedDay;
                  setSelectedDay(null);
                  onOpenQuickAdd({ dueDay: d });
                }}
                className="mt-4 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-[#D96B52] text-sm font-bold text-white shadow-xs transition hover:brightness-105 active:scale-[0.99]"
              >
                <Plus className="h-4 w-4" />
                Añadir en día {selectedDay}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
