import { useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { PuchitoProvider, usePuchitoStore } from './store/usePuchitoStore';
import type { AppTab, ExpenseCategory } from './types/finance';
import { parseMonthKey } from './lib/format';
import { getSeasonForMonth } from './lib/pokemon';
import { TopHeader } from './components/TopHeader';
import { BottomDock } from './components/BottomDock';
import { NotebookView } from './components/NotebookView';
import { CalendarView } from './components/CalendarView';
import { CorkboardView } from './components/CorkboardView';
import { HistoryView } from './components/HistoryView';
import { QuickAddModal } from './components/QuickAddModal';
import { AuthModal } from './components/AuthModal';

function PuchitoShell() {
  const { currentMonthKey } = usePuchitoStore();
  const [activeTab, setActiveTab] = useState<AppTab>('notebook');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickPreset, setQuickPreset] = useState<{ category?: ExpenseCategory; dueDay?: number | null }>({});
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
    // notebook (Libreta): complementary Coral + Amethyst
    return { primary: '#E85D4A', secondary: '#7B5CE0' };
  }, [activeTab, currentMonthKey]);

  return (
    <div className="relative min-h-dvh">
      {/* Apple-Music-inspired per-section ambient source-color glow behind Liquid Glass */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#FAF6F0]">
        <motion.div
          animate={{ backgroundColor: ambient.primary }}
          transition={{ duration: 0.65, ease: 'easeInOut' }}
          className="absolute -left-24 -top-24 h-[380px] w-[380px] rounded-full opacity-[0.34] blur-[95px]"
        />
        <motion.div
          animate={{ backgroundColor: ambient.secondary }}
          transition={{ duration: 0.65, ease: 'easeInOut' }}
          className="absolute -right-24 top-16 h-[360px] w-[360px] rounded-full opacity-[0.32] blur-[95px]"
        />
        {/* Rich bottom bloom rising smoothly behind the floating Liquid Glass dock */}
        <motion.div
          animate={{
            background: `radial-gradient(ellipse 85% 65% at 50% 100%, ${ambient.primary}70 0%, ${ambient.secondary}45 45%, transparent 80%)`,
          }}
          transition={{ duration: 0.65, ease: 'easeInOut' }}
          className="absolute inset-x-0 bottom-0 h-[320px] blur-[28px]"
        />
      </div>

      <TopHeader onOpenAuth={() => setAuthOpen(true)} />

      <main className="pb-dock-safe mx-auto w-full max-w-3xl px-3 pt-4 sm:px-5 sm:pt-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.99 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeTab === 'notebook' && <NotebookView onOpenQuickAdd={openQuickAdd} />}
            {activeTab === 'calendar' && <CalendarView onOpenQuickAdd={openQuickAdd} />}
            {activeTab === 'corkboard' && <CorkboardView />}
            {activeTab === 'history' && <HistoryView onOpenAuth={() => setAuthOpen(true)} />}
          </motion.div>
        </AnimatePresence>
      </main>

      <BottomDock
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onQuickAdd={() => openQuickAdd()}
        quickAddOpen={quickAddOpen}
      />

      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        presetCategory={quickPreset.category}
        presetDueDay={quickPreset.dueDay}
      />

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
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
