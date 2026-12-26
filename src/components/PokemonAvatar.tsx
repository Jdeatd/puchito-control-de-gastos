import { useState } from 'react';
import { getPokemonArtworkUrl, getPokemonById, getPokemonSpriteUrl } from '../lib/pokemon';

interface PokemonAvatarProps {
  id: number;
  mode?: 'artwork' | 'sprite';
  size?: number;
  className?: string;
  alt?: string;
}

export function PokemonAvatar({
  id,
  mode = 'artwork',
  size = 44,
  className = '',
  alt,
}: PokemonAvatarProps) {
  const [failedStage, setFailedStage] = useState<0 | 1 | 2>(0);
  const info = getPokemonById(id);
  const label = alt ?? info.name;

  if (failedStage === 2) {
    return (
      <span
        role="img"
        aria-label={label}
        style={{ width: size, height: size, backgroundColor: info.tint }}
        className={`inline-flex shrink-0 items-center justify-center rounded-full border border-[#E6DACB] text-xs font-bold text-[#3A322D] ${className}`}
      >
        {info.name.slice(0, 2)}
      </span>
    );
  }

  const src =
    failedStage === 0
      ? mode === 'sprite'
        ? getPokemonSpriteUrl(id)
        : getPokemonArtworkUrl(id)
      : mode === 'sprite'
        ? getPokemonArtworkUrl(id)
        : getPokemonSpriteUrl(id);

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
      className={`shrink-0 object-contain select-none ${mode === 'sprite' ? 'sprite-crisp' : ''} ${className}`}
    />
  );
}
