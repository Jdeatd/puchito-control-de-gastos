import { useMemo, useRef } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Cloud,
  Download,
  FileSpreadsheet,
  FileText,
  LogOut,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { formatEUR, formatMonthShort } from '../lib/format';
import { exportBackupJSON, exportMonthToCSV, exportMonthToExcel } from '../lib/exportExcel';
import { POKEMON_COMPANIONS } from '../lib/pokemon';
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
    syncStatus,
    lastSyncError,
    signOut,
    syncNow,
    updateFavoritePokemon,
    importBackupState,
    resetToDemo,
  } = usePuchitoStore();

  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PuchitoDataState;
      if (Array.isArray(parsed.expenses) && Array.isArray(parsed.incomes)) {
        await importBackupState(parsed);
      }
    } catch {
      // ignore invalid file
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4">
      {/* Multi-month evolution chart */}
      <section className="paper-card rounded-[28px] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-display text-[24px] font-semibold leading-none text-[#231F1B]">
              <span className="highlighter-mint px-1">Evolución</span>
            </h2>
          </div>
          <PokemonAvatar id={393} mode="artwork" size={44} />
        </div>

        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlySeries} margin={{ top: 8, right: 6, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DA" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: '#6E625A', fontSize: 11, fontWeight: 700 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#6E625A', fontSize: 11, fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(val: number) => formatEUR(val)}
                contentStyle={{
                  backgroundColor: '#FFFDF9',
                  border: '1px solid #E6DACB',
                  borderRadius: '14px',
                  fontSize: '12px',
                  fontWeight: 700,
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 700 }} />
              <Bar dataKey="Ingresos" fill="#3B6BE8" radius={[8, 8, 0, 0]} />
              <Bar dataKey="Gastos" fill="#E85D4A" radius={[8, 8, 0, 0]} />
              <Bar dataKey="Ahorro" fill="#1F9D68" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Category breakdown bars for active month */}
        <div className="mt-4 space-y-2 border-t border-[#EFE6DA] pt-3">
          <p className="text-xs font-bold text-[#5A4E46]">
            Distribución de {formatMonthShort(currentMonthKey)}
          </p>
          {categoryTotals.map((row) => (
            <div key={row.key} className="space-y-0.5">
              <div className="flex justify-between text-xs font-bold text-[#3A322D]">
                <span>{row.label}</span>
                <span className="tabular-nums">
                  {formatEUR(row.value)} ({row.pct}%)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#F2E9DB]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${row.pct}%`, backgroundColor: row.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Export to Excel / Google Sheets */}
      <section className="paper-card rounded-[28px] p-4 sm:p-5">
        <h3 className="font-display text-[20px] font-semibold leading-none text-[#231F1B]">
          Exportar
        </h3>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() =>
              exportMonthToExcel(
                currentMonthKey,
                currentBudget,
                currentIncomes,
                currentExpenses,
                state.corkNotes
              )
            }
            className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#1B6B42] px-4 text-sm font-bold text-white shadow-xs transition hover:brightness-105 active:scale-[0.98]"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Descargar Excel (.xlsx)
          </button>

          <button
            type="button"
            onClick={() => exportMonthToCSV(currentMonthKey, currentExpenses)}
            className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#E6DACB] bg-[#FAF5EC] px-4 text-sm font-bold text-[#3A322D] transition hover:bg-[#F2E9DB] active:scale-[0.98]"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            Exportar CSV
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportBackupJSON(state)}
            className="flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E6DACB] bg-[#FFFDF9] px-3 text-xs font-bold text-[#5A4E46] hover:bg-[#FAF5EC]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Respaldo JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E6DACB] bg-[#FFFDF9] px-3 text-xs font-bold text-[#5A4E46] hover:bg-[#FAF5EC]"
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

      {/* Companion Pokémon Picker */}
      <section className="paper-card rounded-[28px] p-4 sm:p-5">
        <h3 className="font-display text-[20px] font-semibold leading-none text-[#231F1B]">
          Compañero
        </h3>
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
          {POKEMON_COMPANIONS.map((p) => {
            const active = (state.profile.favorite_pokemon_id || 25) === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => void updateFavoritePokemon(p.id)}
                style={{ backgroundColor: p.tint }}
                className={`flex min-w-[74px] shrink-0 cursor-pointer flex-col items-center rounded-2xl border-2 p-2 transition active:scale-95 ${
                  active ? 'border-[#3A322D] shadow-xs' : 'border-transparent opacity-80'
                }`}
              >
                <PokemonAvatar id={p.id} mode="sprite" size={40} />
                <span className="mt-1 text-[10px] font-bold text-[#3A322D]">{p.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Supabase Cloud Account Card */}
      <section className="paper-card rounded-[28px] p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-[20px] font-semibold leading-none text-[#231F1B]">
              Nube
            </h3>
            <p className="mt-1 text-xs font-bold text-[#585147]">
              {user ? user.email : 'Modo demo local'}
            </p>
          </div>
          <Cloud className="h-5 w-5 shrink-0 text-[#8B6CC1]" aria-hidden="true" />
        </div>

        {lastSyncError && (
          <p className="mt-2 rounded-xl bg-[#FCE4E8] px-3 py-2 text-xs font-bold text-[#A32948]">
            {lastSyncError}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => void syncNow()}
                className="flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-[#EDE4FA] px-4 text-xs font-bold text-[#5B3896] transition hover:brightness-97 active:scale-95"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Sincronizar ahora
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[#E6DACB] bg-[#FFFDF9] px-4 text-xs font-bold text-[#6E625A] hover:bg-[#FCE4E8] hover:text-[#A32948]"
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
                className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-[#8B6CC1] px-4 text-sm font-bold text-white shadow-xs transition hover:brightness-105 active:scale-[0.99]"
              >
                <Cloud className="h-4 w-4" aria-hidden="true" />
                Conectar cuenta (Correo y clave)
              </button>
              <button
                type="button"
                onClick={resetToDemo}
                className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[#E6DACB] bg-[#FAF5EC] px-3 text-xs font-bold text-[#5A4E46] hover:bg-[#F2E9DB]"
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
