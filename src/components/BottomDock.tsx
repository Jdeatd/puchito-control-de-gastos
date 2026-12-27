import { motion } from 'framer-motion';
import { BookOpen, CalendarDays, BarChart3, Pin, Plus } from 'lucide-react';
import type { AppTab } from '../types/finance';
import { usePuchitoStore } from '../store/usePuchitoStore';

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
  lightBg: string;
  lightBorder: string;
  lightText: string;
  darkBg: string;
  darkBorder: string;
  darkText: string;
  dotColor: string;
}

const LEFT_ITEMS: DockItem[] = [
  {
    id: 'notebook',
    label: 'Libreta',
    icon: BookOpen,
    lightBg: '#DDD3FA',
    lightBorder: '#9B85E8',
    lightText: '#281766',
    darkBg: '#2F2552',
    darkBorder: '#8E76E8',
    darkText: '#EFEAFF',
    dotColor: '#8E76E8',
  },
  {
    id: 'calendar',
    label: 'Calendario',
    icon: CalendarDays,
    lightBg: '#FBCFC3',
    lightBorder: '#E3755E',
    lightText: '#661910',
    darkBg: '#472433',
    darkBorder: '#E86D88',
    darkText: '#FFE6EC',
    dotColor: '#E86D88',
  },
];

const RIGHT_ITEMS: DockItem[] = [
  {
    id: 'corkboard',
    label: 'Corcho',
    icon: Pin,
    lightBg: '#BBEAD2',
    lightBorder: '#36A271',
    lightText: '#0A472C',
    darkBg: '#193C31',
    darkBorder: '#34BE86',
    darkText: '#D8FBE9',
    dotColor: '#34BE86',
  },
  {
    id: 'history',
    label: 'Historial',
    icon: BarChart3,
    lightBg: '#C8DCFF',
    lightBorder: '#5080E8',
    lightText: '#14337A',
    darkBg: '#1F2F54',
    darkBorder: '#5D8BFF',
    darkText: '#E2ECFF',
    dotColor: '#5D8BFF',
  },
];

export function BottomDock({ activeTab, onSelectTab, onQuickAdd, quickAddOpen }: BottomDockProps) {
  const { theme } = usePuchitoStore();
  const isDark = theme === 'dark';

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
            style={{
              backgroundColor: isDark ? item.darkBg : item.lightBg,
              borderColor: isDark ? item.darkBorder : item.lightBorder,
            }}
            className="absolute inset-x-0.5 inset-y-0.5 rounded-xl border-2 shadow-xs"
          />
        )}
        <motion.span
          animate={{ y: isActive ? -1 : 0, scale: isActive ? 1.05 : 1 }}
          transition={{ type: 'spring', stiffness: 520, damping: 28 }}
          style={{
            color: isActive
              ? isDark
                ? item.darkText
                : item.lightText
              : isDark
                ? '#BEB8CE'
                : '#4A4139',
          }}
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
        className="flex w-full max-w-3xl items-center gap-1 rounded-t-[24px] border-x-2 border-t-2 border-[#D4C4B0] bg-[#FAF5EC]/97 px-2 pt-1.5 shadow-[0_-8px_24px_-10px_rgba(35,31,27,0.18)] [transform:translateZ(0)] dark:border-[#433D64] dark:bg-[#1E1C2E]/97 dark:shadow-[0_-10px_28px_-10px_rgba(0,0,0,0.65)]"
        style={{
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
            className="relative flex h-[52px] w-[52px] cursor-pointer items-center justify-center overflow-hidden rounded-full border-[3px] border-white shadow-[0_8px_20px_-5px_rgba(220,40,32,0.55),0_3px_10px_rgba(35,31,27,0.22)] dark:border-[#2C2846]"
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
              className="relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-[2.5px] border-[#1F1C1A] bg-white text-[#1F1C1A]"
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
