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
        className="relative flex min-h-[48px] flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl px-1 transition-colors select-none"
      >
        {isActive && (
          <motion.span
            layoutId="puchitoDockPill"
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            style={{ background: item.activeGradient }}
            className="absolute inset-x-0.5 inset-y-0.5 rounded-xl border border-white/90 shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_4px_10px_-4px_rgba(35,31,27,0.18)]"
          />
        )}
        <motion.span
          animate={{ y: isActive ? -1 : 0, scale: isActive ? 1.05 : 1 }}
          transition={{ type: 'spring', stiffness: 520, damping: 28 }}
          style={{ color: isActive ? item.activeText : '#4D453E' }}
          className="relative z-10 flex flex-col items-center gap-0.5"
        >
          <Icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2.3 : 1.9} aria-hidden="true" />
          <span className="text-[10.5px] font-bold leading-none tracking-tight">{item.label}</span>
        </motion.span>
        {isActive && (
          <motion.span
            layoutId="puchitoDockDot"
            transition={{ type: 'spring', stiffness: 480, damping: 30 }}
            style={{ backgroundColor: item.dotColor }}
            className="relative z-10 mt-0.5 h-1 w-3.5 rounded-full"
          />
        )}
      </button>
    );
  };

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 flex justify-center"
    >
      <div
        className="flex w-full max-w-3xl items-center gap-1 rounded-t-[24px] border-x border-t border-white/90 px-2 pt-1.5 shadow-[0_-10px_28px_-12px_rgba(35,31,27,0.18),inset_0_1.5px_0_rgba(255,255,255,0.96)] backdrop-blur-md [transform:translateZ(0)]"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,252,248,0.92) 0%, rgba(252,247,241,0.97) 100%)',
          paddingBottom: 'max(0.35rem, env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div className="flex flex-1 items-center gap-0.5">{LEFT_ITEMS.map(renderTab)}</div>

        {/* Classic Red & White Pokéball FAB */}
        <div className="relative -mt-5 flex shrink-0 items-center justify-center px-1">
          <motion.button
            type="button"
            onClick={() => {
              if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                navigator.vibrate(12);
              }
              onQuickAdd();
            }}
            whileHover={{ scale: 1.07, y: -1 }}
            whileTap={{ scale: 0.91 }}
            aria-label={quickAddOpen ? 'Cerrar' : 'Anotar'}
            className="relative flex h-[52px] w-[52px] cursor-pointer items-center justify-center overflow-hidden rounded-full border-[3px] border-white shadow-[0_8px_20px_-5px_rgba(220,40,32,0.52),0_3px_10px_rgba(35,31,27,0.20),inset_0_2px_2px_rgba(255,255,255,0.65)]"
          >
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-[#FF524A] via-[#E62E25] to-[#C21B13]"
            />
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-b from-[#FFFFFF] to-[#E6ECEF]"
            />
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-1/2 h-[3.5px] -translate-y-1/2 bg-[#1F1C1A]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-2 right-2 top-1 h-3 rounded-full bg-gradient-to-b from-white/65 to-transparent"
            />
            <motion.span
              animate={{ rotate: quickAddOpen ? 45 : 0 }}
              transition={{ type: 'spring', stiffness: 440, damping: 24 }}
              className="relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-[2.5px] border-[#1F1C1A] bg-white text-[#1F1C1A] shadow-[0_1px_3px_rgba(0,0,0,0.22)]"
            >
              <Plus className="h-[15px] w-[15px]" strokeWidth={2.8} aria-hidden="true" />
            </motion.span>
          </motion.button>
        </div>

        <div className="flex flex-1 items-center gap-0.5">{RIGHT_ITEMS.map(renderTab)}</div>
      </div>
    </nav>
  );
}
