import springImg from '../assets/seasons/spring.jpg';
import summerImg from '../assets/seasons/summer.jpg';
import autumnImg from '../assets/seasons/autumn.jpg';
import winterImg from '../assets/seasons/winter.jpg';

export interface PokemonCompanion {
  id: number;
  name: string;
  role: string;
  tint: string;
  darkTint: string;
}

export const POKEMON_COMPANIONS: PokemonCompanion[] = [
  { id: 25, name: 'Pikachu', role: 'Guía principal', tint: '#FFE799', darkTint: '#3B3219' },
  { id: 133, name: 'Eevee', role: 'Metas de viaje', tint: '#FCD6B5', darkTint: '#3E2B1E' },
  { id: 39, name: 'Jigglypuff', role: 'Ocio y salidas', tint: '#FCC5D8', darkTint: '#402230' },
  { id: 175, name: 'Togepi', role: 'Ahorro feliz', tint: '#BEEAD4', darkTint: '#1B3A2E' },
  { id: 143, name: 'Snorlax', role: 'Casa y calma', tint: '#C2DCE6', darkTint: '#1F3140' },
  { id: 393, name: 'Piplup', role: 'Planificador', tint: '#BDD8FC', darkTint: '#1E2D47' },
  { id: 1, name: 'Bulbasaur', role: 'Crecimiento', tint: '#BEEAD4', darkTint: '#1B3A2E' },
  { id: 35, name: 'Clefairy', role: 'Deseos', tint: '#FCC8DC', darkTint: '#3E2232' },
  { id: 113, name: 'Chansey', role: 'Fondo cuidado', tint: '#FBCFC3', darkTint: '#402527' },
  { id: 172, name: 'Pichu', role: 'Gasto hormiga', tint: '#FFE799', darkTint: '#3B3219' },
];

export const DARK_POKEMON_COMPANIONS: PokemonCompanion[] = [
  { id: 448, name: 'Lucario', role: 'Aura guía', tint: '#C4D7FF', darkTint: '#1F2F4F' },
  { id: 197, name: 'Umbreon', role: 'Metas nocturnas', tint: '#E5DCFF', darkTint: '#2E2744' },
  { id: 384, name: 'Rayquaza', role: 'Crecimiento', tint: '#BBEAD4', darkTint: '#183C30' },
  { id: 658, name: 'Greninja', role: 'Estrategia', tint: '#BDD8FC', darkTint: '#192E4A' },
  { id: 94, name: 'Gengar', role: 'Ocio y noche', tint: '#DCC8FF', darkTint: '#34224A' },
  { id: 491, name: 'Darkrai', role: 'Control total', tint: '#CFC8EB', darkTint: '#28233C' },
  { id: 778, name: 'Mimikyu', role: 'Ahorro oculto', tint: '#F4E5B8', darkTint: '#38301E' },
  { id: 571, name: 'Zoroark', role: 'Astucia', tint: '#F4C5D0', darkTint: '#421F2D' },
  { id: 359, name: 'Absol', role: 'Alertas', tint: '#D8DDE8', darkTint: '#2C303D' },
  { id: 302, name: 'Sableye', role: 'Gemas', tint: '#D9C5FA', darkTint: '#31234A' },
];

const LIGHT_TO_DARK_MAP: Record<number, number> = {
  25: 448,   // Pikachu -> Lucario
  133: 197,  // Eevee -> Umbreon
  39: 94,    // Jigglypuff -> Gengar
  175: 778,  // Togepi -> Mimikyu
  143: 491,  // Snorlax -> Darkrai
  393: 658,  // Piplup -> Greninja
  1: 384,    // Bulbasaur -> Rayquaza
  35: 571,   // Clefairy -> Zoroark
  113: 359,  // Chansey -> Absol
  172: 302,  // Pichu -> Sableye
};

const DARK_TO_LIGHT_MAP: Record<number, number> = Object.fromEntries(
  Object.entries(LIGHT_TO_DARK_MAP).map(([l, d]) => [d, Number(l)])
);

export function mapPokemonForTheme(id: number, isDark: boolean): number {
  if (isDark) {
    return LIGHT_TO_DARK_MAP[id] ?? id;
  }
  return DARK_TO_LIGHT_MAP[id] ?? id;
}

export function getPokemonArtworkUrl(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

export function getPokemonSpriteUrl(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}

export function getPokemonById(id: number): PokemonCompanion {
  return (
    POKEMON_COMPANIONS.find((p) => p.id === id) ??
    DARK_POKEMON_COMPANIONS.find((p) => p.id === id) ??
    POKEMON_COMPANIONS[0]
  );
}

export type SeasonKey = 'spring' | 'summer' | 'autumn' | 'winter';

export interface SeasonMeta {
  key: SeasonKey;
  label: string;
  image: string;
  pokemonId: number;
  badgeBg: string;
  badgeText: string;
  glowPrimary: string;
  glowSecondary: string;
}

export function getSeasonForMonth(monthIndex1to12: number): SeasonMeta {
  if (monthIndex1to12 >= 3 && monthIndex1to12 <= 5) {
    return {
      key: 'spring',
      label: 'Primavera',
      image: springImg,
      pokemonId: 1, // Bulbasaur / Rayquaza
      badgeBg: 'rgba(255, 224, 236, 0.94)',
      badgeText: '#8E204E',
      glowPrimary: '#EB6B97',
      glowSecondary: '#3BB285',
    };
  }
  if (monthIndex1to12 >= 6 && monthIndex1to12 <= 8) {
    return {
      key: 'summer',
      label: 'Verano',
      image: summerImg,
      pokemonId: 393, // Piplup / Greninja
      badgeBg: 'rgba(215, 243, 249, 0.94)',
      badgeText: '#145B6B',
      glowPrimary: '#26A6B8',
      glowSecondary: '#F28C52',
    };
  }
  if (monthIndex1to12 >= 9 && monthIndex1to12 <= 11) {
    return {
      key: 'autumn',
      label: 'Otoño',
      image: autumnImg,
      pokemonId: 133, // Eevee / Umbreon
      badgeBg: 'rgba(255, 232, 214, 0.94)',
      badgeText: '#873B10',
      glowPrimary: '#E07B39',
      glowSecondary: '#8A56AC',
    };
  }
  return {
    key: 'winter',
    label: 'Invierno',
    image: winterImg,
    pokemonId: 25, // Pikachu / Lucario
    badgeBg: 'rgba(234, 227, 255, 0.94)',
    badgeText: '#3E278E',
    glowPrimary: '#546CE8',
    glowSecondary: '#9B72E0',
  };
}
