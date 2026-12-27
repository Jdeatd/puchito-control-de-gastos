import { ChevronLeft, ChevronRight, Cloud, CloudOff, Loader2, Sparkles } from 'lucide-react';
import { formatMonthShort, shiftMonthKey } from '../lib/format';
import { usePuchitoStore } from '../store/usePuchitoStore';
import { PokemonAvatar } from './PokemonAvatar';

interface TopHeaderProps {
  onOpenAuth: () => void;
}

export function TopHeader({ onOpenAuth }: TopHeaderProps) {
  const { currentMonthKey, setCurrentMonthKey, syncStatus, user, state } = usePuchitoStore();

  const statusMeta = (() => {
    switch (syncStatus) {
      case 'synced':
        return {
          label: 'Nube',
          bg: 'bg-[#D7ECDF]/85',
          text: 'text-[#184431]',
          border: 'border-[#B3DAC3]',
          icon: <Cloud className="h-3.5 w-3.5" aria-hidden="true" />,
        };
      case 'syncing':
        return {
          label: 'Guardando',
          bg: 'bg-[#E5E0F6]/85',
          text: 'text-[#35295E]',
          border: 'border-[#CBC2EC]',
          icon: <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />,
        };
      case 'offline':
        return {
          label: 'Sin red',
          bg: 'bg-[#FAECC8]/85',
          text: 'text-[#4F3A0D]',
          border: 'border-[#ECD79F]',
          icon: <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />,
        };
      case 'error':
        return {
          label: 'Revisar',
          bg: 'bg-[#FBE3D8]/85',
          text: 'text-[#5C2818]',
          border: 'border-[#F0C7B5]',
          icon: <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />,
        };
      default:
        return {
          label: user ? 'Nube' : 'Demo',
          bg: 'bg-[#FAECC8]/85',
          text: 'text-[#4F3A0D]',
          border: 'border-[#ECD79F]',
          icon: <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />,
        };
    }
  })();

  return (
    <header className="sticky top-0 z-30 border-b border-white/65 bg-white/75 backdrop-blur-md [transform:translateZ(0)]">
      <div
        className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 pb-1.5 sm:px-5"
        style={{ paddingTop: 'max(0.4rem, env(safe-area-inset-top, 0px))' }}
      >
        {/* Brand + Companion */}
        <div className="flex min-w-0 items-center gap-2">
          <div className="liquid-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl">
            <PokemonAvatar id={state.profile.favorite_pokemon_id || 25} mode="sprite" size={34} />
          </div>
          <h1 className="font-display truncate text-[23px] font-semibold leading-none text-[#231F1B]">
            Puchito
          </h1>
        </div>

        {/* Compact Month Switcher */}
        <div className="liquid-pill flex items-center rounded-full p-0.5">
          <button
            type="button"
            onClick={() => setCurrentMonthKey(shiftMonthKey(currentMonthKey, -1))}
            aria-label="Mes anterior"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#585147] transition hover:bg-white/60 active:scale-95"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="min-w-[58px] px-1 text-center text-xs font-bold capitalize text-[#231F1B] tabular-nums">
            {formatMonthShort(currentMonthKey)}
          </span>
          <button
            type="button"
            onClick={() => setCurrentMonthKey(shiftMonthKey(currentMonthKey, 1))}
            aria-label="Mes siguiente"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#585147] transition hover:bg-white/60 active:scale-95"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Sync Pill */}
        <button
          type="button"
          onClick={onOpenAuth}
          aria-label="Cuenta y nube"
          className={`flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-xs font-bold shadow-xs backdrop-blur-md transition hover:brightness-97 active:scale-95 ${statusMeta.bg} ${statusMeta.text} ${statusMeta.border}`}
        >
          {statusMeta.icon}
          <span className="hidden xs:inline sm:inline">{statusMeta.label}</span>
        </button>
      </div>
    </header>
  );
}
