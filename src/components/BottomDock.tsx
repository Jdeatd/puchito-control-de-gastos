import { motion } from 'framer-motion';
import { BookOpen, CalendarDays, BarChart3, Pin, Plus } from 'lucide-react';
import type { AppTab } from '../types/finance';

interface BottomDockProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onQuickAdd: () => void;
  quickAddOpen: boolean;
}

interface DockItem {
  id: AppTab;
  label: string;
  icon: typeof BookOpen;
  activeGradient: string;
  activeText: string;
  dotColor: string;
}

const LEFT_ITEMS: DockItem[] = [
  {
    id: 'notebook',
    label: 'Libreta',
    icon: BookOpen,
    activeGradient: 'linear-gradient(135deg, rgba(255,212,204,0.92) 0%, rgba(234,227,255,0.90) 100%)',
    activeText: '#432794',
    dotColor: '#E85D4A',
  },
  {
    id: 'calendar',
    label: 'Calendario',
    icon: CalendarDays,
    activeGradient: 'linear-gradient(135deg, rgba(255,232,190,0.92) 0%, rgba(255,212,226,0.88) 100%)',
    activeText: '#8E204E',
    dotColor: '#EB6B97',
  },
];

const RIGHT_ITEMS: DockItem[] = [
  {
    id: 'corkboard',
    label: 'Corcho',
    icon: Pin,
    activeGradient: 'linear-gradient(135deg, rgba(202,244,224,0.94) 0%, rgba(255,238,194,0.88) 100%)',
    activeText: '#0F5E3B',
    dotColor: '#1F9D68',
  },
  {
    id: 'history',
    label: 'Historial',
    icon: BarChart3,
    activeGradient: 'linear-gradient(135deg, rgba(214,228,255,0.94) 0%, rgba(234,222,255,0.92) 100%)',
    activeText: '#2643A8',
    dotColor: '#3B6BE8',
  },
];

export function BottomDock({ activeTab, onSelectTab, onQuickAdd, quickAddOpen }: BottomDockProps) {
  const handleTab = (tab: AppTab) => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(8);
    }
    onSelectTab(tab);
  };

  const renderTab = (item: DockItem) => {
    const isActive = activeTab === item.id;
    const Icon = item.icon;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleTab(item.id)}
        aria-label={item.label}
        aria-current={isActive ? 'page' : undefined}
        className="relative flex min-h-[54px] flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl px-1 transition-colors select-none"
      >
        {isActive && (
          <motion.span
            layoutId="puchitoDockPill"
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            style={{ background: item.activeGradient }}
            className="absolute inset-x-0.5 inset-y-1 rounded-2xl border border-white/88 shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.94),0_6px_14px_-6px_rgba(35,31,27,0.20)]"
          />
        )}
        <motion.span
          animate={{ y: isActive ? -1.5 : 0, scale: isActive ? 1.07 : 1 }}
          transition={{ type: 'spring', stiffness: 520, damping: 28 }}
          style={{ color: isActive ? item.activeText : '#4D453E' }}
          className="relative z-10 flex flex-col items-center gap-0.5"
        >
          <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.3 : 1.9} aria-hidden="true" />
          <span className="text-[11px] font-bold leading-none tracking-tight">{item.label}</span>
        </motion.span>
        {isActive && (
          <motion.span
            layoutId="puchitoDockDot"
            transition={{ type: 'spring', stiffness: 480, damping: 30 }}
            style={{ backgroundColor: item.dotColor }}
            className="relative z-10 mt-1 h-1 w-4 rounded-full"
          />
        )}
      </button>
    );
  };

  return (
    <nav
      aria-label="Navegación principal"
      className="dock-safe-bottom pointer-events-none fixed inset-x-0 z-40 flex justify-center px-3"
    >
      <div className="liquid-dock pointer-events-auto relative flex w-full max-w-[460px] items-center gap-1 rounded-[30px] px-2 py-1.5">
        <div className="flex flex-1 items-center gap-0.5">{LEFT_ITEMS.map(renderTab)}</div>

        {/* Classic Red & White Pokéball FAB */}
        <div className="relative -mt-6 flex shrink-0 items-center justify-center px-1">
          <motion.button
            type="button"
            onClick={() => {
              if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                navigator.vibrate(12);
              }
              onQuickAdd();
            }}
            whileHover={{ scale: 1.08, y: -2 }}
            whileTap={{ scale: 0.9 }}
            aria-label={quickAddOpen ? 'Cerrar' : 'Anotar'}
            className="relative flex h-[58px] w-[58px] cursor-pointer items-center justify-center overflow-hidden rounded-full border-[3px] border-white shadow-[0_12px_26px_-6px_rgba(220,40,32,0.55),0_4px_12px_rgba(35,31,27,0.20),inset_0_2px_2px_rgba(255,255,255,0.65)]"
          >
            {/* Classic Red top half */}
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-[#FF524A] via-[#E62E25] to-[#C21B13]"
            />
            {/* Classic White bottom half */}
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-b from-[#FFFFFF] to-[#E6ECEF]"
            />
            {/* Black center band */}
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-1/2 h-[4px] -translate-y-1/2 bg-[#1F1C1A]"
            />
            {/* Glossy top specular glass highlight */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 right-2.5 top-1 h-4 rounded-full bg-gradient-to-b from-white/65 to-transparent"
            />
            {/* Center button ring with + */}
            <motion.span
              animate={{ rotate: quickAddOpen ? 45 : 0 }}
              transition={{ type: 'spring', stiffness: 440, damping: 24 }}
              className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-[3px] border-[#1F1C1A] bg-white text-[#1F1C1A] shadow-[0_1px_3px_rgba(0,0,0,0.22)]"
            >
              <Plus className="h-[17px] w-[17px]" strokeWidth={2.8} aria-hidden="true" />
            </motion.span>
          </motion.button>
        </div>

        <div className="flex flex-1 items-center gap-0.5">{RIGHT_ITEMS.map(renderTab)}</div>
      </div>
    </nav>
  );
}
