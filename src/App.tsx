import { Suspense, lazy, useMemo, useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import { PuchitoProvider, usePuchitoStore } from './store/usePuchitoStore';
import type { AppTab, ExpenseCategory } from './types/finance';
import { parseMonthKey } from './lib/format';
import { getSeasonForMonth } from './lib/pokemon';
import { TopHeader } from './components/TopHeader';
import { BottomDock } from './components/BottomDock';
import { NotebookView } from './components/NotebookView';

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
    <div className="paper-card flex h-44 items-center justify-center rounded-[28px] text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
      Cargando...
    </div>
  );
}

function PuchitoShell() {
  const { currentMonthKey, theme } = usePuchitoStore();
  const isDark = theme === 'dark';
  const [activeTab, setActiveTab] = useState<AppTab>('notebook');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickPreset, setQuickPreset] = useState<{
    category?: ExpenseCategory;
    dueDay?: number | null;
  }>({});
  const [authOpen, setAuthOpen] = useState(false);

  const openQuickAdd = (preset?: { category?: ExpenseCategory; dueDay?: number | null }) => {
    setQuickPreset(preset ?? {});
    setQuickAddOpen(true);
  };

  const ambient = useMemo(() => {
    if (activeTab === 'calendar') {
      const { month } = parseMonthKey(currentMonthKey);
      const season = getSeasonForMonth(month);
      return { primary: season.glowPrimary, secondary: season.glowSecondary };
    }
    if (activeTab === 'corkboard') {
      return { primary: '#1F9D68', secondary: '#E8A329' };
    }
    if (activeTab === 'history') {
      return { primary: '#3B6BE8', secondary: '#8A56E2' };
    }
    return isDark
      ? { primary: '#7C5CFF', secondary: '#E85D4A' }
      : { primary: '#E85D4A', secondary: '#7B5CE0' };
  }, [activeTab, currentMonthKey, isDark]);

  return (
    <div className="relative min-h-dvh">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 transition-colors duration-300"
        style={{
          backgroundColor: isDark ? '#171622' : '#F4EDE2',
          backgroundImage: isDark
            ? `
              radial-gradient(circle at 12% 8%, ${ambient.primary}38 0%, transparent 48%),
              radial-gradient(circle at 88% 12%, ${ambient.secondary}30 0%, transparent 50%),
              radial-gradient(ellipse 90% 38% at 50% 100%, ${ambient.primary}38 0%, transparent 75%)
            `
            : `
              radial-gradient(circle at 12% 8%, ${ambient.primary}2E 0%, transparent 46%),
              radial-gradient(circle at 88% 12%, ${ambient.secondary}2C 0%, transparent 48%),
              radial-gradient(ellipse 90% 38% at 50% 100%, ${ambient.primary}32 0%, transparent 76%)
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
              {activeTab === 'history' && <HistoryView onOpenAuth={() => setAuthOpen(true)} />}
            </Suspense>
          )}
        </motion.div>
      </main>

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
