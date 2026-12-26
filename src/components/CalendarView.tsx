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
  const { currentMonthKey, setCurrentMonthKey, currentExpenses, currentIncomes, toggleExpensePaid } =
    usePuchitoStore();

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
          className="liquid-pill flex min-h-[38px] cursor-pointer items-center gap-1 rounded-full px-3.5 text-xs font-bold text-[#231F1B] transition active:scale-95"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Anterior
        </button>

        <button
          type="button"
          onClick={tearToNext}
          className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[#D4785A] px-4 text-xs font-bold text-white shadow-[0_6px_14px_-4px_rgba(212,120,90,0.48)] transition hover:brightness-105 active:scale-95"
        >
          <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
          Arrancar hoja
        </button>
      </div>

      {/* Physical Wall Calendar Frame with Binder Rings */}
      <div className="relative pt-4" style={{ perspective: 1200 }}>
        {/* Binder Rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 z-20 flex justify-between"
        >
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="spiral-ring" />
          ))}
        </div>

        {/* Stacked paper shadow behind active sheet */}
        <div
          aria-hidden="true"
          className="absolute inset-x-2 -bottom-2 top-6 rounded-[28px] border border-[#E2D4C3] bg-[#F5EDE0] shadow-sm"
        />

        {/* Animated Tear-off Calendar Sheet */}
        <div className="relative min-h-[440px]">
          <AnimatePresence mode="popLayout" custom={direction}>
            <motion.article
              key={currentMonthKey}
              custom={direction}
              initial={
                direction === 1
                  ? { opacity: 0.9, y: -6, scale: 0.985, rotate: 0 }
                  : { opacity: 0, y: -50, rotate: -6, scale: 0.96 }
              }
              animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
              exit={
                direction === 1
                  ? {
                      opacity: 0,
                      y: 160,
                      x: 24,
                      rotate: 11,
                      rotateX: -28,
                      scale: 0.94,
                      transition: { duration: 0.52, ease: [0.42, 0, 0.58, 1] },
                    }
                  : {
                      opacity: 0,
                      y: 28,
                      scale: 0.96,
                      transition: { duration: 0.25 },
                    }
              }
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              style={{ transformOrigin: '16% 0%' }}
              className="paper-card relative z-10 overflow-hidden rounded-[28px] bg-[#FFFDF9]"
            >
              {/* Seasonal 2D Pastel Village Banner */}
              <div className="relative h-44 overflow-hidden sm:h-52">
                <img
                  src={season.image}
                  alt={`Pueblo pastel de ${season.label}`}
                  className="h-full w-full object-cover object-center"
                />
                {/* Soft paper gradient fade at bottom */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#FFFDF9] via-[#FFFDF9]/25 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-[#3A322D]/25 to-transparent"
                />

                {/* Month & Year overlay */}
                <div className="absolute bottom-2 left-4 right-4 flex items-end justify-between">
                  <div>
                    <span
                      style={{ backgroundColor: season.badgeBg, color: season.badgeText }}
                      className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow-xs"
                    >
                      {season.label} · {year}
                    </span>
                    <h2 className="font-display text-[30px] font-semibold leading-none text-[#231F1B] drop-shadow-[0_1px_6px_rgba(255,253,249,0.95)]">
                      {MONTH_NAMES_ES[month - 1]}
                    </h2>
                  </div>
                  <motion.div
                    animate={{ y: [0, -4, 0] }}
                    transition={{ repeat: Infinity, duration: 3.6, ease: 'easeInOut' }}
                    className="rounded-full border-2 border-[#FFFDF9] bg-[#FFFDF9]/85 p-1 shadow-md backdrop-blur-xs"
                  >
                    <PokemonAvatar id={season.pokemonId} mode="artwork" size={50} />
                  </motion.div>
                </div>
              </div>

              {/* Weekday row */}
              <div className="grid grid-cols-7 border-b border-[#EFE6DA] px-2 pb-2 pt-1 sm:px-3">
                {WEEKDAYS.map((day, idx) => (
                  <div
                    key={day}
                    className={`text-center text-[11px] font-bold uppercase tracking-wide ${
                      idx >= 5 ? 'text-[#D96B52]' : 'text-[#6E625A]'
                    }`}
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Days Grid */}
              <div className="grid grid-cols-7 gap-1 p-2 sm:gap-1.5 sm:p-3">
                {Array.from({ length: offset }).map((_, i) => (
                  <div key={`empty-${i}`} className="min-h-[54px] rounded-xl bg-[#FAF5EC]/40" />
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
                      className={`relative flex min-h-[58px] cursor-pointer flex-col items-center justify-between rounded-xl border p-1 text-left transition active:scale-95 ${
                        isToday
                          ? 'border-[#D96B52] bg-[#FFF4EE] shadow-xs'
                          : hasItems
                            ? 'border-[#E6DACB] bg-[#FFFDF9] hover:bg-[#FAF5EC]'
                            : 'border-transparent bg-[#FAF5EC]/55 hover:border-[#E6DACB]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className={`text-[11px] font-bold leading-none tabular-nums ${
                            isToday
                              ? 'rounded-full bg-[#D96B52] px-1.5 py-0.5 text-white'
                              : 'text-[#3A322D]'
                          }`}
                        >
                          {dayNum}
                        </span>
                        {allPaid && (
                          <span
                            aria-hidden="true"
                            className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#68D391] text-white"
                          >
                            <Check className="h-2.5 w-2.5" strokeWidth={3} />
                          </span>
                        )}
                      </div>

                      {/* Mini pastel post-it sticker on days with bills */}
                      {firstExpense ? (
                        <span
                          style={{
                            backgroundColor: allPaid
                              ? '#DCF5E7'
                              : CATEGORY_META[firstExpense.category].bg,
                            color: allPaid
                              ? '#1B6B42'
                              : CATEGORY_META[firstExpense.category].text,
                            transform: `rotate(${dayNum % 2 === 0 ? -2.5 : 2.5}deg)`,
                          }}
                          className="postit-card mt-0.5 flex w-full items-center justify-center rounded-md px-0.5 py-1 text-[9px] font-bold leading-none tabular-nums"
                        >
                          <span className="truncate">{Math.round(dayTotal)}€</span>
                        </span>
                      ) : dayIncomes.length > 0 ? (
                        <span className="postit-card mt-0.5 flex w-full -rotate-2 items-center justify-center rounded-md bg-[#FFF3B8] px-0.5 py-1 text-[9px] font-bold leading-none text-[#73510A] tabular-nums">
                          +{Math.round(dayIncomes.reduce((s, x) => s + x.amount, 0))}€
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {/* Tiny legend */}
              <div className="perforated-divider flex items-center justify-end bg-white/40 px-4 py-2 text-[11px] font-bold text-[#184431]">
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
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#3A322D]/40 p-0 backdrop-blur-xs sm:items-center sm:p-4"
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
                  <h3 className="font-hand text-[30px] font-bold leading-none text-[#3A322D]">
                    {selectedDay} de {formatMonthTitle(currentMonthKey)}
                  </h3>
                  <p className="text-xs font-semibold text-[#6E625A]">
                    {selectedDayExpenses.length} gastos · {selectedDayIncomes.length} ingresos
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  aria-label="Cerrar día"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full hover:bg-[#F2E9DB]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-64 space-y-2 overflow-y-auto">
                {selectedDayIncomes.map((inc) => (
                  <div
                    key={inc.id}
                    className="flex items-center justify-between rounded-2xl border border-[#EEDB8A] bg-[#FFF3B8]/80 px-3.5 py-2.5"
                  >
                    <div>
                      <span className="block text-[10px] font-bold uppercase text-[#73510A]">
                        Ingreso
                      </span>
                      <span className="text-sm font-bold text-[#3A322D]">{inc.label}</span>
                    </div>
                    <span className="text-sm font-bold text-[#1B6B42] tabular-nums">
                      +{formatEUR(inc.amount)}
                    </span>
                  </div>
                ))}

                {selectedDayExpenses.map((exp) => {
                  const meta = CATEGORY_META[exp.category];
                  return (
                    <div
                      key={exp.id}
                      className="flex items-center gap-2.5 rounded-2xl border border-[#E6DACB] bg-[#FAF5EC] px-3 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => void toggleExpensePaid(exp.id)}
                        aria-label={`Marcar ${exp.title}`}
                        className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 ${
                          exp.is_paid
                            ? 'border-[#3D9970] bg-[#68D391] text-white'
                            : 'border-[#CFC0AF] bg-[#FFFDF9]'
                        }`}
                      >
                        {exp.is_paid && <Check className="h-4 w-4" strokeWidth={3} />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-sm font-bold ${
                            exp.is_paid ? 'text-[#8B7D72] line-through' : 'text-[#3A322D]'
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
                      <span className="text-sm font-bold text-[#3A322D] tabular-nums">
                        {formatEUR(exp.actual_amount)}
                      </span>
                    </div>
                  );
                })}

                {selectedDayExpenses.length === 0 && selectedDayIncomes.length === 0 && (
                  <div className="flex flex-col items-center gap-2 py-6 text-center">
                    <PokemonAvatar id={season.pokemonId} mode="artwork" size={56} />
                    <p className="text-sm font-bold text-[#5A4E46]">Día libre de pagos</p>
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
                Añadir gasto para el día {selectedDay}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
