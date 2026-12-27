import { useMemo, useRef, useState } from 'react';
import {
  Cloud,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { formatEUR, formatMonthShort } from '../lib/format';
import { exportBackupJSON, exportMonthToCSV, exportMonthToExcel } from '../lib/exportExcel';
import { DARK_POKEMON_COMPANIONS, POKEMON_COMPANIONS } from '../lib/pokemon';
import { usePuchitoStore } from '../store/usePuchitoStore';
import { CATEGORY_META, type ExpenseCategory, type PuchitoDataState } from '../types/finance';
import { PokemonAvatar } from './PokemonAvatar';

interface HistoryViewProps {
  onOpenAuth: () => void;
}

export function HistoryView({ onOpenAuth }: HistoryViewProps) {
  const {
    state,
    currentMonthKey,
    currentBudget,
    currentIncomes,
    currentExpenses,
    user,
    theme,
    syncStatus,
    lastSyncError,
    signOut,
    syncNow,
    updateFavoritePokemon,
    importBackupState,
    resetToDemo,
  } = usePuchitoStore();
  const isDark = theme === 'dark';

  const companionList = isDark ? DARK_POKEMON_COMPANIONS : POKEMON_COMPANIONS;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [exporting, setExporting] = useState<'xlsx' | 'csv' | 'json' | null>(null);
  const [exportToast, setExportToast] = useState<{ ok: boolean; text: string } | null>(null);

  const monthlySeries = useMemo(() => {
    const keys = Array.from(
      new Set([
        ...state.budgetMonths.map((b) => b.month_key),
        ...state.incomes.map((i) => i.month_key),
        ...state.expenses.map((e) => e.month_key),
      ])
    ).sort();

    return keys.slice(-6).map((key) => {
      const inc = state.incomes
        .filter((i) => i.month_key === key)
        .reduce((s, i) => s + i.amount, 0);
      const exps = state.expenses.filter((e) => e.month_key === key);
      const spent = exps
        .filter((e) => e.category !== 'savings')
        .reduce((s, e) => s + e.actual_amount, 0);
      const saved = exps
        .filter((e) => e.category === 'savings')
        .reduce((s, e) => s + e.actual_amount, 0);
      return {
        month: formatMonthShort(key),
        Ingresos: Number(inc.toFixed(2)),
        Gastos: Number(spent.toFixed(2)),
        Ahorro: Number(saved.toFixed(2)),
      };
    });
  }, [state]);

  const maxChartVal = useMemo(() => {
    let max = 100;
    for (const row of monthlySeries) {
      if (row.Ingresos > max) max = row.Ingresos;
      if (row.Gastos > max) max = row.Gastos;
      if (row.Ahorro > max) max = row.Ahorro;
    }
    return Math.ceil(max / 200) * 200;
  }, [monthlySeries]);

  const categoryTotals = useMemo(() => {
    const total = currentExpenses.reduce((s, e) => s + e.actual_amount, 0);
    return (Object.keys(CATEGORY_META) as ExpenseCategory[]).map((cat) => {
      const val = currentExpenses
        .filter((e) => e.category === cat)
        .reduce((s, e) => s + e.actual_amount, 0);
      return {
        key: cat,
        label: CATEGORY_META[cat].label,
        color: CATEGORY_META[cat].chartColor,
        value: val,
        pct: total > 0 ? Math.round((val / total) * 100) : 0,
      };
    });
  }, [currentExpenses]);

  const showToast = (ok: boolean, text: string) => {
    setExportToast({ ok, text });
    window.setTimeout(() => setExportToast(null), 3200);
  };

  const handleExportExcel = async () => {
    setExporting('xlsx');
    const res = await exportMonthToExcel(
      currentMonthKey,
      currentBudget,
      currentIncomes,
      currentExpenses,
      state.corkNotes
    );
    setExporting(null);
    showToast(res.ok, res.message);
  };

  const handleExportCSV = async () => {
    setExporting('csv');
    const res = await exportMonthToCSV(currentMonthKey, currentExpenses);
    setExporting(null);
    showToast(res.ok, res.message);
  };

  const handleExportJSON = async () => {
    setExporting('json');
    const res = await exportBackupJSON(state);
    setExporting(null);
    showToast(res.ok, res.message);
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PuchitoDataState;
      if (Array.isArray(parsed.expenses) && Array.isArray(parsed.incomes)) {
        await importBackupState(parsed);
        showToast(true, 'Respaldo importado');
      } else {
        showToast(false, 'Archivo JSON inválido');
      }
    } catch {
      showToast(false, 'Error al leer el archivo');
    } finally {
      e.target.value = '';
    }
  };

  const activeRow =
    selectedIdx !== null && monthlySeries[selectedIdx] ? monthlySeries[selectedIdx] : null;

  const svgW = 340;
  const svgH = 185;
  const padL = 38;
  const padR = 8;
  const padT = 12;
  const padB = 26;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const groupCount = Math.max(1, monthlySeries.length);
  const groupW = plotW / groupCount;
  const barW = Math.min(11, Math.max(5, (groupW - 14) / 3));

  return (
    <div className="space-y-4">
      {/* Multi-month pure-SVG evolution chart */}
      <section className="paper-card rounded-[28px] p-4 sm:p-5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-[24px] font-semibold leading-none text-[#1C1C1E] dark:text-[#F3F3F6]">
            <span className="highlighter-mint px-1">Evolución</span>
          </h2>
          <PokemonAvatar id={393} mode="artwork" size={48} />
        </div>

        <div className="mb-2 flex min-h-[24px] flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold">
          {activeRow ? (
            <>
              <span className="text-[#1C1C1E] dark:text-[#F3F3F6]">{activeRow.month}:</span>
              <span className="text-[#4A7AB5] tabular-nums dark:text-[#7DA4D6]">
                {formatEUR(activeRow.Ingresos)}
              </span>
              <span className="text-[#CC6652] tabular-nums dark:text-[#E28573]">
                {formatEUR(activeRow.Gastos)}
              </span>
              <span className="text-[#3E966D] tabular-nums dark:text-[#5DC293]">
                {formatEUR(activeRow.Ahorro)}
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1 text-[#5C5C62] dark:text-[#A2A2AC]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#4A7AB5]" /> Ingresos
              </span>
              <span className="inline-flex items-center gap-1 text-[#5C5C62] dark:text-[#A2A2AC]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#CC6652]" /> Gastos
              </span>
              <span className="inline-flex items-center gap-1 text-[#5C5C62] dark:text-[#A2A2AC]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#3E966D]" /> Ahorro
              </span>
            </>
          )}
        </div>

        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label="Evolución mensual de ingresos, gastos y ahorro"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + plotH * (1 - t);
            const val = Math.round(maxChartVal * t);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={svgW - padR}
                  y2={y}
                  stroke={
                    isDark
                      ? t === 0
                        ? '#44444E'
                        : '#2C2C33'
                      : t === 0
                        ? '#CFCBC2'
                        : '#E6E4DD'
                  }
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 5}
                  y={y + 3.5}
                  textAnchor="end"
                  fill={isDark ? '#8E8E98' : '#5C5C62'}
                  fontSize="9.5"
                  fontWeight="700"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {monthlySeries.map((row, idx) => {
            const gx = padL + idx * groupW;
            const totalBarsW = barW * 3 + 4;
            const startX = gx + (groupW - totalBarsW) / 2;
            const isActive = selectedIdx === idx;
            const bars = [
              { val: row.Ingresos, color: '#4A7AB5' },
              { val: row.Gastos, color: '#CC6652' },
              { val: row.Ahorro, color: '#3E966D' },
            ];

            return (
              <g
                key={row.month}
                onClick={() => setSelectedIdx((prev) => (prev === idx ? null : idx))}
                className="cursor-pointer"
              >
                <rect
                  x={gx + 1}
                  y={padT}
                  width={Math.max(4, groupW - 2)}
                  height={plotH + 22}
                  rx="8"
                  fill={
                    isActive
                      ? isDark
                        ? 'rgba(91,136,189,0.16)'
                        : 'rgba(74,122,181,0.10)'
                      : 'transparent'
                  }
                />
                {bars.map((b, bi) => {
                  const h = maxChartVal > 0 ? Math.max(0, (b.val / maxChartVal) * plotH) : 0;
                  const bx = startX + bi * (barW + 2);
                  const by = padT + plotH - h;
                  return (
                    <rect
                      key={bi}
                      x={bx}
                      y={by}
                      width={barW}
                      height={h}
                      rx={Math.min(4, barW / 2)}
                      fill={b.color}
                      opacity={selectedIdx === null || isActive ? 1 : 0.4}
                    />
                  );
                })}
                <text
                  x={gx + groupW / 2}
                  y={svgH - 7}
                  textAnchor="middle"
                  fill={isDark ? (isActive ? '#F3F3F6' : '#A2A2AC') : isActive ? '#1C1C1E' : '#5C5C62'}
                  fontSize="10"
                  fontWeight="700"
                >
                  {row.month}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="perforated-divider mt-3 space-y-2 pt-3">
          <p className="text-xs font-bold text-[#5C5C62] dark:text-[#A2A2AC]">
            Distribución de {formatMonthShort(currentMonthKey)}
          </p>
          {categoryTotals.map((row) => (
            <div key={row.key} className="space-y-0.5">
              <div className="flex justify-between text-xs font-bold text-[#1C1C1E] dark:text-[#F3F3F6]">
                <span>{row.label}</span>
                <span className="tabular-nums">
                  {formatEUR(row.value)} ({row.pct}%)
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-[#E6E4DD] dark:bg-[#2E2E35]">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{ width: `${row.pct}%`, backgroundColor: row.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Export to Excel / Google Drive / Sheets */}
      <section className="paper-card rounded-[28px] p-4 sm:p-5">
        <h3 className="font-display text-[20px] font-semibold leading-none text-[#1C1C1E] dark:text-[#F3F3F6]">
          Exportar / Google Drive
        </h3>

        {exportToast && (
          <p
            className={`mt-2.5 rounded-xl border px-3 py-2 text-xs font-bold ${
              exportToast.ok
                ? 'border-[#4CA37A] bg-[#D5EFE3] text-[#144D33] dark:bg-[#1C2E26] dark:text-[#DCF5E8]'
                : 'border-[#D97B66] bg-[#F8E0DA] text-[#6B2416] dark:bg-[#332120] dark:text-[#FAE3DF]'
            }`}
          >
            {exportToast.text}
          </p>
        )}

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => void handleExportExcel()}
            className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#3E966D] px-4 text-sm font-bold text-white shadow-xs transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
          >
            {exporting === 'xlsx' ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            )}
            Excel / Google Sheets (.xlsx)
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => void handleExportCSV()}
            className="liquid-pill flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold text-[#1C1C1E] transition active:scale-[0.98] disabled:opacity-60 dark:text-[#F3F3F6]"
          >
            {exporting === 'csv' ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileText className="h-4 w-4" aria-hidden="true" />
            )}
            Exportar CSV
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => void handleExportJSON()}
            className="flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#DFDDD5] bg-[#F6F5F0] px-3 text-xs font-bold text-[#3A3A3E] dark:border-[#3E3E47] dark:bg-[#2A2A30] dark:text-[#F3F3F6]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Respaldo JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#DFDDD5] bg-[#F6F5F0] px-3 text-xs font-bold text-[#3A3A3E] dark:border-[#3E3E47] dark:bg-[#2A2A30] dark:text-[#F3F3F6]"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Importar JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleImportJSON(e)}
            className="hidden"
          />
        </div>
      </section>

      {/* Companion Pokémon Picker (swaps to Dark/Aura/Legendary Pokémon in Dark Mode!) */}
      <section className="paper-card rounded-[28px] p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-[20px] font-semibold leading-none text-[#1C1C1E] dark:text-[#F3F3F6]">
            {isDark ? 'Compañeros nocturnos' : 'Compañero'}
          </h3>
        </div>
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
          {companionList.map((p) => {
            const active = (state.profile.favorite_pokemon_id || 25) === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => void updateFavoritePokemon(p.id)}
                style={{ backgroundColor: isDark ? p.darkTint : p.tint }}
                className={`flex min-w-[78px] shrink-0 cursor-pointer flex-col items-center rounded-2xl border-2 p-2 transition active:scale-95 ${
                  active
                    ? isDark
                      ? 'border-[#F3F3F6] shadow-xs'
                      : 'border-[#1C1C1E] shadow-xs'
                    : 'border-transparent opacity-85'
                }`}
              >
                <PokemonAvatar id={p.id} mode="artwork" size={44} respectTheme={false} />
                <span className="mt-1 text-[10.5px] font-bold text-[#1C1C1E] dark:text-[#F3F3F6]">
                  {p.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Supabase Cloud Account Card */}
      <section className="paper-card rounded-[28px] p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-[20px] font-semibold leading-none text-[#1C1C1E] dark:text-[#F3F3F6]">
              Nube
            </h3>
            <p className="mt-1 text-xs font-bold text-[#5C5C62] dark:text-[#A2A2AC]">
              {user ? user.email : 'Modo demo local'}
            </p>
          </div>
          <Cloud className="h-5 w-5 shrink-0 text-[#6874C4]" aria-hidden="true" />
        </div>

        {lastSyncError && (
          <p className="mt-2 rounded-xl border border-[#D97B66] bg-[#F8E0DA] px-3 py-2 text-xs font-bold text-[#6B2416] dark:bg-[#332120] dark:text-[#FAE3DF]">
            {lastSyncError}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => void syncNow()}
                className="flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-2 border-[#8A94D6] bg-[#E3E6F8] px-4 text-xs font-bold text-[#232B66] transition active:scale-95 dark:border-[#6874C4] dark:bg-[#222538] dark:text-[#E6E9FA]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Sincronizar
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-2 border-[#DFDDD5] bg-[#F6F5F0] px-4 text-xs font-bold text-[#3A3A3E] hover:bg-[#F6DDD7] hover:text-[#6B2416] dark:border-[#3E3E47] dark:bg-[#2A2A30] dark:text-[#F3F3F6]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Salir
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onOpenAuth}
                className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-[#6874C4] px-4 text-sm font-bold text-white shadow-xs transition hover:brightness-105 active:scale-[0.99]"
              >
                <Cloud className="h-4 w-4" aria-hidden="true" />
                Conectar cuenta
              </button>
              <button
                type="button"
                onClick={resetToDemo}
                className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-2 border-[#DFDDD5] bg-[#F6F5F0] px-3 text-xs font-bold text-[#3A3A3E] dark:border-[#3E3E47] dark:bg-[#2A2A30] dark:text-[#F3F3F6]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reiniciar demo
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
