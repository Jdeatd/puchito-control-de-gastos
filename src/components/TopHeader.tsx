import { ChevronLeft, ChevronRight, Cloud, CloudOff, Loader2, Moon, Sparkles, Sun } from 'lucide-react';
import { formatMonthShort, shiftMonthKey } from '../lib/format';
import { DARK_POKEMON_COMPANIONS, POKEMON_COMPANIONS } from '../lib/pokemon';
import { hapticLight } from '../lib/haptics';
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
    hapticLight();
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
          cls: 'bg-[#D5EFE3] text-[#144D33] border-[#4CA37A] dark:bg-[#1C2E26] dark:text-[#DCF5E8] dark:border-[#46A378]',
          icon: <Cloud className="h-3.5 w-3.5" aria-hidden="true" />,
        };
      case 'syncing':
        return {
          label: '...',
          cls: 'bg-[#E3E6F8] text-[#232B66] border-[#8A94D6] dark:bg-[#222538] dark:text-[#E6E9FA] dark:border-[#6874C4]',
          icon: <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />,
        };
      case 'offline':
        return {
          label: 'Sin red',
          cls: 'bg-[#F5E8C8] text-[#5E400C] border-[#D4B161] dark:bg-[#332B1A] dark:text-[#F5E8C8] dark:border-[#C9922A]',
          icon: <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />,
        };
      case 'error':
        return {
          label: 'Revisar',
          cls: 'bg-[#F6DDD7] text-[#6B2416] border-[#D97B66] dark:bg-[#332120] dark:text-[#FAE3DF] dark:border-[#CC6652]',
          icon: <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />,
        };
      default:
        return {
          label: user ? 'Nube' : 'Demo',
          cls: 'bg-[#F5E8C8] text-[#5E400C] border-[#D4B161] dark:bg-[#332B1A] dark:text-[#F5E8C8] dark:border-[#B88928]',
          icon: <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />,
        };
    }
  })();

  return (
    <header className="liquid-chrome sticky top-0 z-30 border-b border-[#DFDDD5]/80 [transform:translateZ(0)] dark:border-[#39334F]/80">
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
          <h1 className="font-display truncate text-[21px] font-semibold leading-none text-[#1C1C1E] dark:text-[#F3F1F8]">
            Puchito
          </h1>
        </div>

        {/* Compact Month Switcher */}
        <div className="liquid-pill flex items-center rounded-full p-0.5">
          <button
            type="button"
            onClick={() => setCurrentMonthKey(shiftMonthKey(currentMonthKey, -1))}
            aria-label="Mes anterior"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#3A3A3E] transition hover:bg-black/5 active:scale-95 dark:text-[#F3F1F8] dark:hover:bg-white/10"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="min-w-[54px] px-0.5 text-center text-[11.5px] font-bold capitalize text-[#1C1C1E] tabular-nums dark:text-[#F3F1F8]">
            {formatMonthShort(currentMonthKey)}
          </span>
          <button
            type="button"
            onClick={() => setCurrentMonthKey(shiftMonthKey(currentMonthKey, 1))}
            aria-label="Mes siguiente"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#3A3A3E] transition hover:bg-black/5 active:scale-95 dark:text-[#F3F1F8] dark:hover:bg-white/10"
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
            className="liquid-pill flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#3A3A3E] transition active:scale-90 dark:text-[#E5C158]"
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
