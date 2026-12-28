import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { RotateCcw, X } from 'lucide-react';
import { PuchitoProvider, usePuchitoStore } from './store/usePuchitoStore';
import type { AppTab, ExpenseCategory, NotificationPrefs } from './types/finance';
import { parseMonthKey } from './lib/format';
import { getSeasonForMonth } from './lib/pokemon';
import { consumeTopBackHandler } from './lib/backStack';
import { loadNotificationPrefs, syncScheduledNotifications } from './lib/notifications';
import { TopHeader } from './components/TopHeader';
import { BottomDock } from './components/BottomDock';
import { NotebookView } from './components/NotebookView';
import type { QuickAddMode } from './components/QuickAddModal';

const CalendarView = lazy(() =>
  import('./components/CalendarView').then((m) => ({ default: m.CalendarView }))
);
const CorkboardView = lazy(() =>
  import('./components/CorkboardView').then((m) => ({ default: m.CorkboardView }))
);
const HistoryView = lazy(() =>
  import('./components/HistoryView').then((m) => ({ default: m.HistoryView }))
);
const QuickAddModal = lazy(() =>
  import('./components/QuickAddModal').then((m) => ({ default: m.QuickAddModal }))
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);

function ViewFallback() {
  return (
    <div className="paper-card flex h-44 items-center justify-center rounded-[28px] text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
      Cargando...
    </div>
  );
}

function PuchitoShell() {
  const {
    state,
    currentMonthKey,
    theme,
    undoToast,
    dismissUndoToast,
    noticeToast,
    showNotice,
  } = usePuchitoStore();
  const isDark = theme === 'dark';
  const [activeTab, setActiveTab] = useState<AppTab>('notebook');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickPreset, setQuickPreset] = useState<{
    mode?: QuickAddMode;
    category?: ExpenseCategory;
    dueDay?: number | null;
  }>({});
  const [authOpen, setAuthOpen] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(() => loadNotificationPrefs());

  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const lastBackPressRef = useRef(0);

  const openQuickAdd = (preset?: {
    mode?: QuickAddMode;
    category?: ExpenseCategory;
    dueDay?: number | null;
  }) => {
    setQuickPreset(preset ?? {});
    setQuickAddOpen(true);
  };

  // Native Android smart hardware Back button handling
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let handle: { remove: () => Promise<void> } | null = null;
    const setup = async () => {
      handle = await CapApp.addListener('backButton', () => {
        if (consumeTopBackHandler()) return;
        if (activeTabRef.current !== 'notebook') {
          setActiveTab('notebook');
          return;
        }
        const now = Date.now();
        if (now - lastBackPressRef.current < 2000) {
          void CapApp.exitApp();
          return;
        }
        lastBackPressRef.current = now;
        showNotice('Pulsa atrás otra vez para salir');
      });
    };
    void setup();
    return () => {
      if (handle) void handle.remove();
    };
  }, [showNotice]);

  // Debounced native local notification sync when data or prefs change
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const timer = window.setTimeout(() => {
      void syncScheduledNotifications(state, notifPrefs, currentMonthKey);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [state, notifPrefs, currentMonthKey]);

  const ambient = useMemo(() => {
    if (activeTab === 'calendar') {
      const { month } = parseMonthKey(currentMonthKey);
      const season = getSeasonForMonth(month);
      return { primary: season.glowPrimary, secondary: season.glowSecondary };
    }
    if (activeTab === 'corkboard') {
      return { primary: '#3E966D', secondary: '#C9922A' };
    }
    if (activeTab === 'history') {
      return { primary: '#4A7AB5', secondary: '#6874C4' };
    }
    return { primary: '#6874C4', secondary: '#CC6652' };
  }, [activeTab, currentMonthKey]);

  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 transition-colors duration-300"
        style={{
          backgroundColor: isDark ? '#17151F' : '#F6F5F0',
          backgroundImage: isDark
            ? `
              linear-gradient(180deg, #6E56B828 0%, transparent 36%),
              radial-gradient(ellipse 80% 42% at 85% 4%, ${ambient.secondary}1C 0%, transparent 65%)
            `
            : `
              linear-gradient(180deg, ${ambient.primary}1C 0%, transparent 34%),
              radial-gradient(ellipse 80% 40% at 80% 0%, ${ambient.secondary}18 0%, transparent 65%)
            `,
        }}
      />

      <TopHeader onOpenAuth={() => setAuthOpen(true)} />

      <main className="pb-dock-safe mx-auto w-full max-w-3xl px-3 pt-3 sm:px-5 sm:pt-4">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0.78, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
        >
          {activeTab === 'notebook' && <NotebookView onOpenQuickAdd={openQuickAdd} />}
          {activeTab !== 'notebook' && (
            <Suspense fallback={<ViewFallback />}>
              {activeTab === 'calendar' && <CalendarView onOpenQuickAdd={openQuickAdd} />}
              {activeTab === 'corkboard' && <CorkboardView />}
              {activeTab === 'history' && (
                <HistoryView onOpenAuth={() => setAuthOpen(true)} onPrefsChanged={setNotifPrefs} />
              )}
            </Suspense>
          )}
        </motion.div>
      </main>

      {/* Floating Notice & Undo Toasts above BottomDock */}
      <div
        className="pointer-events-none fixed inset-x-0 z-40 flex flex-col items-center gap-2 px-4"
        style={{ bottom: 'calc(5.2rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <AnimatePresence>
          {noticeToast && (
            <motion.div
              key="notice-toast"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className="pointer-events-auto rounded-full border border-[#4CA37A] bg-[#1C1C1E]/92 px-4 py-2 text-xs font-bold text-[#F6F5F0] shadow-lg dark:border-[#46A378] dark:bg-[#2E2942]/95"
            >
              {noticeToast}
            </motion.div>
          )}

          {undoToast && (
            <motion.div
              key={undoToast.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              className="pointer-events-auto flex w-full max-w-sm items-center justify-between gap-2 rounded-2xl border border-[#484163] bg-[#1C1C1E]/95 px-3.5 py-2.5 text-xs font-bold text-[#F6F5F0] shadow-lg"
            >
              <span className="min-w-0 truncate">{undoToast.label}</span>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    undoToast.onUndo();
                    dismissUndoToast();
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#3E966D] px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Deshacer
                </button>
                <button
                  type="button"
                  onClick={dismissUndoToast}
                  aria-label="Cerrar aviso"
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-white/70 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <BottomDock
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onQuickAdd={() => openQuickAdd()}
        quickAddOpen={quickAddOpen}
      />

      {quickAddOpen && (
        <Suspense fallback={null}>
          <QuickAddModal
            open={quickAddOpen}
            onClose={() => setQuickAddOpen(false)}
            presetMode={quickPreset.mode}
            presetCategory={quickPreset.category}
            presetDueDay={quickPreset.dueDay}
          />
        </Suspense>
      )}

      {authOpen && (
        <Suspense fallback={null}>
          <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <PuchitoProvider>
        <PuchitoShell />
      </PuchitoProvider>
    </MotionConfig>
  );
}
