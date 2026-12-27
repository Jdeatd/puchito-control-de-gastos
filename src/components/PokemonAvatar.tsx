import { useState } from 'react';
import {
  getPokemonArtworkUrl,
  getPokemonById,
  getPokemonSpriteUrl,
  mapPokemonForTheme,
} from '../lib/pokemon';
import { usePuchitoStore } from '../store/usePuchitoStore';

interface PokemonAvatarProps {
  id: number;
  mode?: 'artwork' | 'sprite';
  size?: number;
  className?: string;
  alt?: string;
  respectTheme?: boolean;
}

export function PokemonAvatar({
  id,
  mode = 'artwork',
  size = 44,
  className = '',
  alt,
  respectTheme = true,
}: PokemonAvatarProps) {
  const { theme } = usePuchitoStore();
  const isDark = theme === 'dark';
  const resolvedId = respectTheme ? mapPokemonForTheme(id, isDark) : id;

  const [failedStage, setFailedStage] = useState<0 | 1 | 2>(0);
  const info = getPokemonById(resolvedId);
  const label = alt ?? info.name;

  if (failedStage === 2) {
    return (
      <span
        role="img"
        aria-label={label}
        style={{ width: size, height: size, backgroundColor: isDark ? info.darkTint : info.tint }}
        className={`inline-flex shrink-0 items-center justify-center rounded-full border border-[#DFDDD5] text-xs font-bold text-[#1C1C1E] dark:border-[#484163] dark:text-[#F3F1F8] ${className}`}
      >
        {info.name.slice(0, 2)}
      </span>
    );
  }

  const src =
    failedStage === 0
      ? mode === 'sprite'
        ? getPokemonSpriteUrl(resolvedId)
        : getPokemonArtworkUrl(resolvedId)
      : mode === 'sprite'
        ? getPokemonArtworkUrl(resolvedId)
        : getPokemonSpriteUrl(resolvedId);

  return (
    <img
      src={src}
      alt={label}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailedStage((prev) => (prev === 0 ? 1 : 2))}
      style={{ width: size, height: size }}
      className={`shrink-0 object-contain select-none ${mode === 'sprite' ? 'sprite-crisp' : ''} ${
        isDark && respectTheme ? 'aura-glow' : ''
      } ${className}`}
    />
  );
}
