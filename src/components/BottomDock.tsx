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
    lightBg: '#E3E6F8',
    lightBorder: '#8A94D6',
    lightText: '#232B66',
    darkBg: '#25283C',
    darkBorder: '#6874C4',
    darkText: '#E6E9FA',
    dotColor: '#6874C4',
  },
  {
    id: 'calendar',
    label: 'Calendario',
    icon: CalendarDays,
    lightBg: '#F6DDD7',
    lightBorder: '#D97B66',
    lightText: '#6B2416',
    darkBg: '#362321',
    darkBorder: '#CC6652',
    darkText: '#FAE3DF',
    dotColor: '#CC6652',
  },
];

const RIGHT_ITEMS: DockItem[] = [
  {
    id: 'corkboard',
    label: 'Corcho',
    icon: Pin,
    lightBg: '#D5EFE3',
    lightBorder: '#4CA37A',
    lightText: '#144D33',
    darkBg: '#1D2F27',
    darkBorder: '#46A378',
    darkText: '#DCF5E8',
    dotColor: '#46A378',
  },
  {
    id: 'history',
    label: 'Historial',
    icon: BarChart3,
    lightBg: '#DCE8F5',
    lightBorder: '#6B96C8',
    lightText: '#1D3E63',
    darkBg: '#1F2A38',
    darkBorder: '#5B88BD',
    darkText: '#DFECFA',
    dotColor: '#5B88BD',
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
                ? '#A2A2AC'
                : '#5C5C62',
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
        className="flex w-full max-w-3xl items-center gap-1 rounded-t-[24px] border-x border-t border-[#DFDDD5] bg-[#FFFFFF]/96 px-2 pt-1.5 shadow-[0_-4px_18px_-10px_rgba(28,28,30,0.14)] [transform:translateZ(0)] dark:border-[#32323A] dark:bg-[#1C1C20]/96 dark:shadow-[0_-6px_20px_-10px_rgba(0,0,0,0.55)]"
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
            className="relative flex h-[52px] w-[52px] cursor-pointer items-center justify-center overflow-hidden rounded-full border-[3px] border-white shadow-[0_6px_16px_-4px_rgba(200,38,32,0.42),0_2px_8px_rgba(28,28,30,0.20)] dark:border-[#2C2C33]"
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
