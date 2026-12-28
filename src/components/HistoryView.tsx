import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Heart,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  Settings2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { formatEUR, formatMonthShort, parseMonthKey } from '../lib/format';
import { exportAnnualExcel, exportBackupJSON, exportMonthToCSV } from '../lib/exportExcel';
import {
  buildAnnualSummary,
  buildMonthlySummary,
  type CoachTip,
} from '../lib/financialCoach';
import {
  PUCHITO_APPS_SCRIPT_CODE,
  clearSheetsConfig,
  loadSheetsConfig,
  openGoogleSheet,
  saveSheetsConfig,
  syncToGoogleSheets,
  type GoogleSheetsConfig,
} from '../lib/googleSheets';
import {
  getNotificationPermissionState,
  loadNotificationPrefs,
  requestNotificationPermission,
  saveNotificationPrefs,
  sendTestNotification,
  syncScheduledNotifications,
} from '../lib/notifications';
import { hapticLight, hapticSuccess } from '../lib/haptics';
import { DARK_POKEMON_COMPANIONS, POKEMON_COMPANIONS } from '../lib/pokemon';
import { usePuchitoStore } from '../store/usePuchitoStore';
import {
  CATEGORY_META,
  type ExpenseCategory,
  type NotificationPrefs,
  type PuchitoDataState,
} from '../types/finance';
import { PokemonAvatar } from './PokemonAvatar';

interface HistoryViewProps {
  onOpenAuth: () => void;
  onPrefsChanged?: (prefs: NotificationPrefs) => void;
}

function tipStyle(tone: CoachTip['tone']) {
  if (tone === 'cheer') {
    return 'border-[#4CA37A] bg-[#D5EFE3]/85 text-[#144D33] dark:border-[#42A882] dark:bg-[#1A2F2A] dark:text-[#D8F7EB]';
  }
  if (tone === 'care') {
    return 'border-[#D97B66] bg-[#F8E0DA]/85 text-[#6B2416] dark:border-[#CC6470] dark:bg-[#362027] dark:text-[#FDE4E8]';
  }
  return 'border-[#8A94D6] bg-[#E3E6F8]/85 text-[#232B66] dark:border-[#6874C4] dark:bg-[#222538] dark:text-[#E6E9FA]';
}

export function HistoryView({ onOpenAuth, onPrefsChanged }: HistoryViewProps) {
  const {
    state,
    currentMonthKey,
    currentBudget,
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
  const [summaryMode, setSummaryMode] = useState<'month' | 'year'>('month');
  const [selectedYear, setSelectedYear] = useState<number>(() => parseMonthKey(currentMonthKey).year);

  const [exporting, setExporting] = useState<'xlsx' | 'csv' | 'json' | null>(null);
  const [exportToast, setExportToast] = useState<{ ok: boolean; text: string } | null>(null);

  const [sheetsConfig, setSheetsConfig] = useState<GoogleSheetsConfig>(() => loadSheetsConfig());
  const [editingSheets, setEditingSheets] = useState(false);
  const [draftWebAppUrl, setDraftWebAppUrl] = useState(() => loadSheetsConfig().webAppUrl);
  const [draftSheetUrl, setDraftSheetUrl] = useState(() => loadSheetsConfig().sheetUrl);
  const [sheetsSyncing, setSheetsSyncing] = useState(false);
  const [sheetsStatus, setSheetsStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [scriptCopied, setScriptCopied] = useState(false);

  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(() => loadNotificationPrefs());
  const [notifPerm, setNotifPerm] = useState<'granted' | 'denied' | 'prompt' | 'web'>('web');
  const [notifToast, setNotifToast] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    void getNotificationPermissionState().then(setNotifPerm);
  }, []);

  const monthlySummary = useMemo(
    () => buildMonthlySummary(state, currentMonthKey),
    [state, currentMonthKey]
  );

  const annualSummary = useMemo(
    () => buildAnnualSummary(state, selectedYear),
    [state, selectedYear]
  );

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
      const exps = state.expenses.filter((e) => e.month_key === key && e.is_paid);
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
    const paid = currentExpenses.filter((e) => e.is_paid);
    const total = paid.reduce((s, e) => s + e.actual_amount, 0);
    return (Object.keys(CATEGORY_META) as ExpenseCategory[]).map((cat) => {
      const val = paid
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

  const updateNotifPref = async (patch: Partial<NotificationPrefs>) => {
    hapticLight();
    const next: NotificationPrefs = { ...notifPrefs, ...patch };
    setNotifPrefs(next);
    saveNotificationPrefs(next);
    onPrefsChanged?.(next);

    if (patch.enabled === true && notifPerm !== 'granted' && notifPerm !== 'web') {
      const ok = await requestNotificationPermission();
      setNotifPerm(ok ? 'granted' : 'denied');
    }
    const res = await syncScheduledNotifications(state, next, currentMonthKey);
    if (res.permission !== 'web') {
      setNotifPerm(res.permission);
      setNotifToast({
        ok: res.permission === 'granted',
        text:
          res.permission === 'granted'
            ? next.enabled
              ? `${res.scheduled} recordatorios programados`
              : 'Notificaciones pausadas'
            : 'Activa el permiso de notificaciones en Ajustes del celular',
      });
      window.setTimeout(() => setNotifToast(null), 3200);
    }
  };

  const handleTestNotification = async () => {
    hapticSuccess();
    const res = await sendTestNotification(state, currentMonthKey);
    setNotifToast({ ok: res.ok, text: res.text });
    window.setTimeout(() => setNotifToast(null), 5000);
  };

  const handleCopyScript = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(PUCHITO_APPS_SCRIPT_CODE);
      } else {
        const ta = document.createElement('textarea');
        ta.value = PUCHITO_APPS_SCRIPT_CODE;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setScriptCopied(true);
      setSheetsStatus({ ok: true, text: '¡Script anual copiado!' });
      window.setTimeout(() => setScriptCopied(false), 2600);
    } catch {
      setSheetsStatus({ ok: false, text: 'No se pudo copiar automáticamente' });
    }
  };

  const runSheetsSync = async (cfg: GoogleSheetsConfig) => {
    setSheetsSyncing(true);
    setSheetsStatus(null);
    const res = await syncToGoogleSheets(cfg, {
      year: selectedYear,
      monthKey: currentMonthKey,
      budget: currentBudget,
      incomes: state.incomes,
      expenses: state.expenses,
      loans: state.loans ?? [],
      corkNotes: state.corkNotes,
      tips: annualSummary.tips,
    });
    setSheetsSyncing(false);
    setSheetsStatus({ ok: res.ok, text: res.message });
    if (res.ok) {
      const updated = loadSheetsConfig();
      setSheetsConfig(updated);
      setDraftWebAppUrl(updated.webAppUrl);
      setDraftSheetUrl(updated.sheetUrl);
      setEditingSheets(false);
    }
  };

  const handleSaveAndSyncSheets = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextCfg: GoogleSheetsConfig = {
      webAppUrl: draftWebAppUrl.trim(),
      sheetUrl: draftSheetUrl.trim(),
      lastSyncedAt: sheetsConfig.lastSyncedAt,
    };
    saveSheetsConfig(nextCfg);
    setSheetsConfig(nextCfg);
    await runSheetsSync(nextCfg);
  };

  const handleDisconnectSheets = () => {
    const empty = clearSheetsConfig();
    setSheetsConfig(empty);
    setDraftWebAppUrl('');
    setDraftSheetUrl('');
    setEditingSheets(false);
    setSheetsStatus({ ok: true, text: 'Google Sheets desconectado' });
  };

  const handleExportExcel = async () => {
    setExporting('xlsx');
    const res = await exportAnnualExcel(state, selectedYear, currentMonthKey, currentBudget);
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
  const activeTips = summaryMode === 'month' ? monthlySummary.tips : annualSummary.tips;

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
      {/* Resumen & Consejos de Puchito (Monthly / Annual) */}
      <section className="paper-card rounded-[28px] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display flex items-center gap-1.5 text-[21px] font-semibold leading-tight text-[#1C1C1E] dark:text-[#F3F1F8]">
              <Heart className="h-4.5 w-4.5 shrink-0 text-[#CC6652]" aria-hidden="true" />
              Resumen y Consejos
            </h2>
            <p className="mt-0.5 text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
              Solo gastos pagados · con cariño
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1 rounded-2xl bg-[#EFEDE7] p-0.5 dark:bg-[#13111A]">
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setSummaryMode('month');
              }}
              className={`cursor-pointer whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${
                summaryMode === 'month'
                  ? 'bg-white text-[#1C1C1E] shadow-xs dark:bg-[#312C45] dark:text-[#F3F1F8]'
                  : 'text-[#5C5C62] dark:text-[#ABA4BF]'
              }`}
            >
              Mes
            </button>
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setSummaryMode('year');
              }}
              className={`cursor-pointer whitespace-nowrap rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${
                summaryMode === 'year'
                  ? 'bg-white text-[#1C1C1E] shadow-xs dark:bg-[#312C45] dark:text-[#F3F1F8]'
                  : 'text-[#5C5C62] dark:text-[#ABA4BF]'
              }`}
            >
              Año {selectedYear}
            </button>
          </div>
        </div>

        {summaryMode === 'year' && (
          <div className="mb-3 flex items-center justify-between rounded-2xl bg-[#EFEDE7] px-2 py-1 dark:bg-[#13111A]">
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y - 1)}
              aria-label="Año anterior"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white text-[#1C1C1E] shadow-xs dark:bg-[#312C45] dark:text-[#F3F1F8]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-base font-semibold text-[#1C1C1E] tabular-nums dark:text-[#F3F1F8]">
              Todo el año {selectedYear}
            </span>
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y + 1)}
              aria-label="Año siguiente"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white text-[#1C1C1E] shadow-xs dark:bg-[#312C45] dark:text-[#F3F1F8]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#8A94D6] bg-[#E3E6F8]/70 px-3 py-2 text-[#232B66] dark:bg-[#222538] dark:text-[#E6E9FA]">
            <span className="block text-[10px] font-bold uppercase opacity-80">Ingresos</span>
            <span className="font-display text-lg font-semibold tabular-nums">
              {formatEUR(summaryMode === 'month' ? monthlySummary.incomeTotal : annualSummary.incomeTotal)}
            </span>
          </div>
          <div className="rounded-2xl border border-[#D97B66] bg-[#F8E0DA]/75 px-3 py-2 text-[#6B2416] dark:bg-[#362027] dark:text-[#FDE4E8]">
            <span className="block text-[10px] font-bold uppercase opacity-80">Gastado</span>
            <span className="font-display text-lg font-semibold tabular-nums">
              {formatEUR(
                summaryMode === 'month'
                  ? monthlySummary.spentExSavings
                  : annualSummary.spentExSavingsTotal
              )}
            </span>
          </div>
          <div className="rounded-2xl border border-[#4CA37A] bg-[#D5EFE3]/80 px-3 py-2 text-[#144D33] dark:bg-[#1A2F2A] dark:text-[#D8F7EB]">
            <span className="block text-[10px] font-bold uppercase opacity-80">Ahorro</span>
            <span className="font-display text-lg font-semibold tabular-nums">
              {formatEUR(summaryMode === 'month' ? monthlySummary.savedPaid : annualSummary.savingsTotal)}
            </span>
          </div>
          <div className="rounded-2xl border border-[#D4B161] bg-[#F5E8C8]/80 px-3 py-2 text-[#5E400C] dark:bg-[#332B1A] dark:text-[#F5E8C8]">
            <span className="block text-[10px] font-bold uppercase opacity-80">Te deben</span>
            <span className="font-display text-lg font-semibold tabular-nums">
              {formatEUR(
                summaryMode === 'month'
                  ? monthlySummary.pendingLoansAll
                  : annualSummary.pendingLoansAll
              )}
            </span>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          {activeTips.map((tip) => (
            <div
              key={tip.id}
              className={`rounded-2xl border px-3.5 py-2.5 text-xs font-semibold leading-snug ${tipStyle(
                tip.tone
              )}`}
            >
              <p className="flex items-center gap-1.5 font-bold">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {tip.title}
              </p>
              <p className="mt-0.5 opacity-95">{tip.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Multi-month pure-SVG evolution chart */}
      <section className="paper-card rounded-[28px] p-4 sm:p-5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-[24px] font-semibold leading-none text-[#1C1C1E] dark:text-[#F3F1F8]">
            <span className="highlighter-mint px-1">Evolución</span>
          </h2>
          <PokemonAvatar id={393} mode="artwork" size={48} />
        </div>

        <div className="mb-2 flex min-h-[24px] flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold">
          {activeRow ? (
            <>
              <span className="text-[#1C1C1E] dark:text-[#F3F1F8]">{activeRow.month}:</span>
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
              <span className="inline-flex items-center gap-1 text-[#5C5C62] dark:text-[#ABA4BF]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#4A7AB5]" /> Ingresos
              </span>
              <span className="inline-flex items-center gap-1 text-[#5C5C62] dark:text-[#ABA4BF]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#CC6652]" /> Gastos pagados
              </span>
              <span className="inline-flex items-center gap-1 text-[#5C5C62] dark:text-[#ABA4BF]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#3E966D]" /> Ahorro
              </span>
            </>
          )}
        </div>

        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label="Evolución mensual de ingresos, gastos pagados y ahorro"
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
                        ? '#484163'
                        : '#2F2B40'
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
                  fill={isDark ? '#9890AE' : '#5C5C62'}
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
                  fill={isDark ? (isActive ? '#F3F1F8' : '#ABA4BF') : isActive ? '#1C1C1E' : '#5C5C62'}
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
          <p className="text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
            Distribución pagada de {formatMonthShort(currentMonthKey)}
          </p>
          {categoryTotals.map((row) => (
            <div key={row.key} className="space-y-0.5">
              <div className="flex justify-between text-xs font-bold text-[#1C1C1E] dark:text-[#F3F1F8]">
                <span>{row.label}</span>
                <span className="tabular-nums">
                  {formatEUR(row.value)} ({row.pct}%)
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-[#E6E4DD] dark:bg-[#312C45]">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{ width: `${row.pct}%`, backgroundColor: row.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Notificaciones locales nativas (100% offline) */}
      <section className="paper-card rounded-[28px] p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display flex items-center gap-1.5 text-[20px] font-semibold leading-none text-[#1C1C1E] dark:text-[#F3F1F8]">
              {notifPrefs.enabled ? (
                <Bell className="h-4.5 w-4.5 text-[#3E966D]" aria-hidden="true" />
              ) : (
                <BellOff className="h-4.5 w-4.5 text-[#8E8E93]" aria-hidden="true" />
              )}
              Notificaciones
            </h3>
            <p className="mt-1 text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
              {notifPerm === 'granted'
                ? 'Permiso activo en el celular'
                : notifPerm === 'denied'
                  ? 'Bloqueado en Ajustes del celular'
                  : '100% locales, sin internet'}
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[#DFDDD5] bg-[#F6F5F0] px-2.5 py-1 text-[11px] font-bold text-[#1C1C1E] dark:border-[#484163] dark:bg-[#2B273A] dark:text-[#F3F1F8]">
            <input
              type="checkbox"
              checked={notifPrefs.enabled}
              onChange={(e) => void updateNotifPref({ enabled: e.target.checked })}
              className="h-4 w-4 accent-[#3E966D]"
            />
            Activas
          </label>
        </div>

        {notifToast && (
          <p
            className={`mt-2.5 rounded-xl border px-3 py-2 text-xs font-bold ${
              notifToast.ok
                ? 'border-[#4CA37A] bg-[#D5EFE3] text-[#144D33] dark:border-[#42A882] dark:bg-[#1A2F2A] dark:text-[#D8F7EB]'
                : 'border-[#D97B66] bg-[#F8E0DA] text-[#6B2416] dark:border-[#CC6470] dark:bg-[#362027] dark:text-[#FDE4E8]'
            }`}
          >
            {notifToast.text}
          </p>
        )}

        <div className={`mt-3 space-y-2 ${!notifPrefs.enabled ? 'opacity-55' : ''}`}>
          {(
            [
              {
                key: 'monthEndSummary',
                label: 'Resumen de fin de mes',
                desc: 'Tus ingresos, gastado, préstamos y consejo cariñoso',
              },
              {
                key: 'yearEndSummary',
                label: 'Resumen anual (31 de diciembre)',
                desc: 'Total sumado de todo tu año en Puchito',
              },
              {
                key: 'forgotLogReminder',
                label: 'Aviso si olvido anotar gastos',
                desc: 'Un empujoncito suave tras 5 días sin entrar',
              },
              {
                key: 'dueBillsAndLoans',
                label: 'Pagos fijos y préstamos con fecha',
                desc: 'Solo recuerda préstamos si les pones fecha de cobro',
              },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#DFDDD5] bg-[#F6F5F0] px-3 py-2.5 dark:border-[#39334F] dark:bg-[#1B1826]"
            >
              <div className="min-w-0">
                <span className="block text-xs font-bold text-[#1C1C1E] dark:text-[#F3F1F8]">
                  {item.label}
                </span>
                <span className="block text-[10.5px] font-semibold text-[#5C5C62] dark:text-[#ABA4BF]">
                  {item.desc}
                </span>
              </div>
              <input
                type="checkbox"
                disabled={!notifPrefs.enabled}
                checked={notifPrefs[item.key]}
                onChange={(e) => void updateNotifPref({ [item.key]: e.target.checked })}
                className="h-4.5 w-4.5 shrink-0 accent-[#3E966D]"
              />
            </label>
          ))}

          <div className="flex items-center justify-between gap-2 pt-1">
            <label className="flex items-center gap-2 text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
              Hora preferida
              <select
                disabled={!notifPrefs.enabled}
                value={notifPrefs.preferredHour}
                onChange={(e) => void updateNotifPref({ preferredHour: Number(e.target.value) })}
                className="debossed-input rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
              >
                {Array.from({ length: 14 }, (_, i) => i + 9).map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => void handleTestNotification()}
              className="liquid-pill min-h-[38px] cursor-pointer rounded-xl px-3 text-xs font-bold text-[#1C1C1E] transition active:scale-95 dark:text-[#F3F1F8]"
            >
              Probar aviso
            </button>
          </div>
        </div>
      </section>

      {/* Google Sheets Annual Live Sync (6 tabs + 2 native charts) */}
      <section className="paper-card rounded-[28px] p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-[20px] font-semibold leading-none text-[#1C1C1E] dark:text-[#F3F1F8]">
              Google Sheets Anual {selectedYear}
            </h3>
            <p className="mt-1 text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
              {sheetsConfig.webAppUrl
                ? sheetsConfig.lastSyncedAt
                  ? `Último envío: ${new Date(sheetsConfig.lastSyncedAt).toLocaleString('es-ES', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : 'Conectado · 6 pestañas con gráficos'
                : '6 pestañas + gráficos anuales sin tokens'}
            </p>
          </div>
          {sheetsConfig.webAppUrl && !editingSheets && (
            <button
              type="button"
              onClick={() => {
                setDraftWebAppUrl(sheetsConfig.webAppUrl);
                setDraftSheetUrl(sheetsConfig.sheetUrl);
                setEditingSheets(true);
              }}
              aria-label="Configurar Google Sheets"
              className="liquid-pill flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#3A3A3E] dark:text-[#F3F1F8]"
            >
              <Settings2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {sheetsStatus && (
          <p
            className={`mt-2.5 rounded-xl border px-3 py-2 text-xs font-bold ${
              sheetsStatus.ok
                ? 'border-[#4CA37A] bg-[#D5EFE3] text-[#144D33] dark:border-[#42A882] dark:bg-[#1A2F2A] dark:text-[#D8F7EB]'
                : 'border-[#D97B66] bg-[#F8E0DA] text-[#6B2416] dark:border-[#CC6470] dark:bg-[#362027] dark:text-[#FDE4E8]'
            }`}
          >
            {sheetsStatus.text}
          </p>
        )}

        {sheetsConfig.webAppUrl && !editingSheets ? (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={sheetsSyncing}
              onClick={() => void runSheetsSync(sheetsConfig)}
              className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#3E966D] px-4 text-sm font-bold text-white shadow-xs transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
            >
              {sheetsSyncing ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              )}
              Sincronizar año {selectedYear}
            </button>
            <button
              type="button"
              disabled={!sheetsConfig.sheetUrl}
              onClick={() => openGoogleSheet(sheetsConfig.sheetUrl)}
              className="liquid-pill flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold text-[#1C1C1E] transition active:scale-[0.98] disabled:opacity-50 dark:text-[#F3F1F8]"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Abrir en Google Sheets
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSaveAndSyncSheets(e)} className="mt-3 space-y-2.5">
            <ol className="space-y-1 rounded-2xl border border-[#DFDDD5] bg-[#F6F5F0] p-3 text-[11.5px] font-semibold leading-snug text-[#3A3A3E] dark:border-[#39334F] dark:bg-[#1B1826] dark:text-[#CFC9E0]">
              <li>1. Abre tu hoja en Google Sheets → <strong>Extensiones → Apps Script</strong>.</li>
              <li>2. Toca <strong>Copiar script anual</strong>, reemplaza el código y guarda.</li>
              <li>3. Implementa como <strong>App web → Cualquier persona</strong> y pega la URL <code>/exec</code>.</li>
            </ol>

            <button
              type="button"
              onClick={() => void handleCopyScript()}
              className="liquid-pill flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-[#1C1C1E] transition active:scale-[0.98] dark:text-[#F3F1F8]"
            >
              {scriptCopied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#3E966D]" aria-hidden="true" />
                  ¡Script anual copiado!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copiar script anual (6 pestañas + gráficos)
                </>
              )}
            </button>

            <input
              type="url"
              required
              placeholder="URL de App Web (https://script.google.com/macros/s/...)"
              value={draftWebAppUrl}
              onChange={(e) => setDraftWebAppUrl(e.target.value)}
              className="debossed-input w-full rounded-xl px-3 py-2.5 text-xs font-bold text-[#1C1C1E] placeholder:text-[#8E8E93] dark:text-[#F3F1F8] dark:placeholder:text-[#9890AE]"
            />

            <input
              type="url"
              placeholder="Enlace de tu hoja (opcional, se llena solo)"
              value={draftSheetUrl}
              onChange={(e) => setDraftSheetUrl(e.target.value)}
              className="debossed-input w-full rounded-xl px-3 py-2.5 text-xs font-bold text-[#1C1C1E] placeholder:text-[#8E8E93] dark:text-[#F3F1F8] dark:placeholder:text-[#9890AE]"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={sheetsSyncing}
                className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-[#3E966D] px-4 text-xs font-bold text-white shadow-xs transition hover:brightness-105 disabled:opacity-60"
              >
                {sheetsSyncing && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                Guardar y sincronizar {selectedYear}
              </button>
              {sheetsConfig.webAppUrl && (
                <button
                  type="button"
                  onClick={handleDisconnectSheets}
                  className="flex min-h-[44px] cursor-pointer items-center justify-center rounded-2xl border-2 border-[#D97B66] bg-[#F8E0DA] px-3 text-xs font-bold text-[#6B2416] dark:border-[#CC6470] dark:bg-[#362027] dark:text-[#FDE4E8]"
                >
                  Desconectar
                </button>
              )}
            </div>
          </form>
        )}
      </section>

      {/* Export to Excel Annual / CSV / JSON */}
      <section className="paper-card rounded-[28px] p-4 sm:p-5">
        <h3 className="font-display text-[20px] font-semibold leading-none text-[#1C1C1E] dark:text-[#F3F1F8]">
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
            Excel Anual {selectedYear} (.xlsx)
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => void handleExportCSV()}
            className="liquid-pill flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold text-[#1C1C1E] transition active:scale-[0.98] disabled:opacity-60 dark:text-[#F3F1F8]"
          >
            {exporting === 'csv' ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileText className="h-4 w-4" aria-hidden="true" />
            )}
            Exportar CSV (mes)
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => void handleExportJSON()}
            className="flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#DFDDD5] bg-[#F6F5F0] px-3 text-xs font-bold text-[#3A3A3E] dark:border-[#484163] dark:bg-[#2B273A] dark:text-[#F3F1F8]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Respaldo JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#DFDDD5] bg-[#F6F5F0] px-3 text-xs font-bold text-[#3A3A3E] dark:border-[#484163] dark:bg-[#2B273A] dark:text-[#F3F1F8]"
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
        <div className="flex items-center justify-between">
          <h3 className="font-display text-[20px] font-semibold leading-none text-[#1C1C1E] dark:text-[#F3F1F8]">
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
                      ? 'border-[#F3F1F8] shadow-xs'
                      : 'border-[#1C1C1E] shadow-xs'
                    : 'border-transparent opacity-85'
                }`}
              >
                <PokemonAvatar id={p.id} mode="artwork" size={44} respectTheme={false} />
                <span className="mt-1 text-[10.5px] font-bold text-[#1C1C1E] dark:text-[#F3F1F8]">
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
            <h3 className="font-display text-[20px] font-semibold leading-none text-[#1C1C1E] dark:text-[#F3F1F8]">
              Nube
            </h3>
            <p className="mt-1 text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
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
                className="flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-2 border-[#DFDDD5] bg-[#F6F5F0] px-4 text-xs font-bold text-[#3A3A3E] hover:bg-[#F6DDD7] hover:text-[#6B2416] dark:border-[#484163] dark:bg-[#2B273A] dark:text-[#F3F1F8]"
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
                className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-2 border-[#DFDDD5] bg-[#F6F5F0] px-3 text-xs font-bold text-[#3A3A3E] dark:border-[#484163] dark:bg-[#2B273A] dark:text-[#F3F1F8]"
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
