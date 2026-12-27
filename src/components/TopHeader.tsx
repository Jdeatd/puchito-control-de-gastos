import { ChevronLeft, ChevronRight, Cloud, CloudOff, Loader2, Moon, Sparkles, Sun } from 'lucide-react';
import { formatMonthShort, shiftMonthKey } from '../lib/format';
import { DARK_POKEMON_COMPANIONS, POKEMON_COMPANIONS } from '../lib/pokemon';
import { usePuchitoStore } from '../store/usePuchitoStore';
import { PokemonAvatar } from './PokemonAvatar';

interface TopHeaderProps {
  onOpenAuth: () => void;
}

export function TopHeader({ onOpenAuth }: TopHeaderProps) {
  const {
    currentMonthKey,
    setCurrentMonthKey,
    syncStatus,
    user,
    state,
    theme,
    toggleTheme,
    updateFavoritePokemon,
  } = usePuchitoStore();

  const isDark = theme === 'dark';

  const cycleCompanion = () => {
    const list = isDark ? DARK_POKEMON_COMPANIONS : POKEMON_COMPANIONS;
    const currentId = state.profile.favorite_pokemon_id || 25;
    const idx = list.findIndex((p) => p.id === currentId);
    const next = list[(idx + 1) % list.length];
    void updateFavoritePokemon(next.id);
  };

  const statusMeta = (() => {
    switch (syncStatus) {
      case 'synced':
        return {
          label: 'Nube',
          cls: 'bg-[#BBEAD2] text-[#0A4D2F] border-[#36A271] dark:bg-[#193A2F] dark:text-[#D8FBE9] dark:border-[#34BE86]',
          icon: <Cloud className="h-3.5 w-3.5" aria-hidden="true" />,
        };
      case 'syncing':
        return {
          label: '...',
          cls: 'bg-[#DDD3FA] text-[#351E78] border-[#9B85E8] dark:bg-[#2C244A] dark:text-[#EAE4FF] dark:border-[#8E76E8]',
          icon: <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />,
        };
      case 'offline':
        return {
          label: 'Sin red',
          cls: 'bg-[#FCE3A6] text-[#6B3F00] border-[#D9A026] dark:bg-[#3F2F16] dark:text-[#FCE3A6] dark:border-[#D9A026]',
          icon: <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />,
        };
      case 'error':
        return {
          label: 'Revisar',
          cls: 'bg-[#FBCFC3] text-[#7A1F14] border-[#E05A45] dark:bg-[#432229] dark:text-[#FFE8E3] dark:border-[#E86D58]',
          icon: <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />,
        };
      default:
        return {
          label: user ? 'Nube' : 'Demo',
          cls: 'bg-[#FCE3A6] text-[#6B3F00] border-[#D9A026] dark:bg-[#382E18] dark:text-[#FCE3A6] dark:border-[#C99B32]',
          icon: <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />,
        };
    }
  })();

  return (
    <header className="sticky top-0 z-30 border-b border-[#D4C4B0] bg-[#FAF5EC]/92 backdrop-blur-md [transform:translateZ(0)] dark:border-[#3A3554] dark:bg-[#1B1929]/92">
      <div
        className="mx-auto flex max-w-3xl items-center justify-between gap-1.5 px-2.5 pb-1.5 sm:px-5"
        style={{ paddingTop: 'max(0.4rem, env(safe-area-inset-top, 0px))' }}
      >
        {/* Brand + Interactive Companion Button */}
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={cycleCompanion}
            aria-label="Cambiar compañero Pokémon"
            className="liquid-pill flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-2xl transition active:scale-90"
          >
            <PokemonAvatar id={state.profile.favorite_pokemon_id || 25} mode="sprite" size={34} />
          </button>
          <h1 className="font-display truncate text-[21px] font-semibold leading-none text-[#1F1B18] dark:text-[#F5F2EB]">
            Puchito
          </h1>
        </div>

        {/* Compact Month Switcher */}
        <div className="liquid-pill flex items-center rounded-full p-0.5">
          <button
            type="button"
            onClick={() => setCurrentMonthKey(shiftMonthKey(currentMonthKey, -1))}
            aria-label="Mes anterior"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#3A322D] transition hover:bg-black/5 active:scale-95 dark:text-[#F5F2EB] dark:hover:bg-white/10"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="min-w-[54px] px-0.5 text-center text-[11.5px] font-bold capitalize text-[#1F1B18] tabular-nums dark:text-[#F5F2EB]">
            {formatMonthShort(currentMonthKey)}
          </span>
          <button
            type="button"
            onClick={() => setCurrentMonthKey(shiftMonthKey(currentMonthKey, 1))}
            aria-label="Mes siguiente"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#3A322D] transition hover:bg-black/5 active:scale-95 dark:text-[#F5F2EB] dark:hover:bg-white/10"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Theme toggle + Sync pill */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="liquid-pill flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#3A322D] transition active:scale-90 dark:text-[#FFD873]"
          >
            {isDark ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenAuth}
            aria-label="Cuenta y nube"
            className={`flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1 rounded-full border-2 px-2 text-[11px] font-bold shadow-xs transition active:scale-95 ${statusMeta.cls}`}
          >
            {statusMeta.icon}
            <span className="hidden sm:inline">{statusMeta.label}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
