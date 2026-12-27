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

const EXTRA_MONTHLY_POKEMON: PokemonCompanion[] = [
  { id: 4, name: 'Charmander', role: 'Verano cálido', tint: '#FAD8C3', darkTint: '#3A2322' },
  { id: 6, name: 'Charizard', role: 'Fuego nocturno', tint: '#F5CBB5', darkTint: '#3D2220' },
  { id: 7, name: 'Squirtle', role: 'Brisa fresca', tint: '#C9E1F5', darkTint: '#1F2B3F' },
  { id: 54, name: 'Psyduck', role: 'Idea clara', tint: '#F7E7B8', darkTint: '#363022' },
  { id: 150, name: 'Mewtwo', role: 'Mente maestra', tint: '#DFD6F2', darkTint: '#2E2544' },
  { id: 151, name: 'Mew', role: 'Ilusión', tint: '#F4D4E4', darkTint: '#382234' },
  { id: 318, name: 'Carvanha', role: 'Agosto especial', tint: '#CBDDF2', darkTint: '#242B42' },
];

export interface MonthlyPokemon {
  lightId: number;
  lightName: string;
  darkId: number;
  darkName: string;
}

export const MONTHLY_POKEMON: Record<number, MonthlyPokemon> = {
  1: { lightId: 25, lightName: 'Pikachu', darkId: 448, darkName: 'Lucario' },
  2: { lightId: 133, lightName: 'Eevee', darkId: 197, darkName: 'Umbreon' },
  3: { lightId: 1, lightName: 'Bulbasaur', darkId: 384, darkName: 'Rayquaza' },
  4: { lightId: 39, lightName: 'Jigglypuff', darkId: 94, darkName: 'Gengar' },
  5: { lightId: 7, lightName: 'Squirtle', darkId: 658, darkName: 'Greninja' },
  6: { lightId: 4, lightName: 'Charmander', darkId: 6, darkName: 'Charizard' },
  7: { lightId: 143, lightName: 'Snorlax', darkId: 491, darkName: 'Darkrai' },
  8: { lightId: 318, lightName: 'Carvanha', darkId: 318, darkName: 'Carvanha' },
  9: { lightId: 54, lightName: 'Psyduck', darkId: 150, darkName: 'Mewtwo' },
  10: { lightId: 94, lightName: 'Gengar', darkId: 778, darkName: 'Mimikyu' },
  11: { lightId: 151, lightName: 'Mew', darkId: 571, darkName: 'Zoroark' },
  12: { lightId: 175, lightName: 'Togepi', darkId: 359, darkName: 'Absol' },
};

export function getPokemonForMonth(
  monthIndex1to12: number,
  isDark: boolean
): { id: number; name: string } {
  const entry = MONTHLY_POKEMON[monthIndex1to12] ?? MONTHLY_POKEMON[1];
  return isDark
    ? { id: entry.darkId, name: entry.darkName }
    : { id: entry.lightId, name: entry.lightName };
}

export function getPokemonById(id: number): PokemonCompanion {
  return (
    POKEMON_COMPANIONS.find((p) => p.id === id) ??
    DARK_POKEMON_COMPANIONS.find((p) => p.id === id) ??
    EXTRA_MONTHLY_POKEMON.find((p) => p.id === id) ??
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
  const pokemonId = (MONTHLY_POKEMON[monthIndex1to12] ?? MONTHLY_POKEMON[1]).lightId;
  if (monthIndex1to12 >= 3 && monthIndex1to12 <= 5) {
    return {
      key: 'spring',
      label: 'Primavera',
      image: springImg,
      pokemonId,
      badgeBg: 'rgba(246, 221, 215, 0.94)',
      badgeText: '#6B2416',
      glowPrimary: '#C97B8C',
      glowSecondary: '#4CA37A',
    };
  }
  if (monthIndex1to12 >= 6 && monthIndex1to12 <= 8) {
    return {
      key: 'summer',
      label: 'Verano',
      image: summerImg,
      pokemonId,
      badgeBg: 'rgba(220, 232, 245, 0.94)',
      badgeText: '#1D3E63',
      glowPrimary: '#5B88BD',
      glowSecondary: '#C9922A',
    };
  }
  if (monthIndex1to12 >= 9 && monthIndex1to12 <= 11) {
    return {
      key: 'autumn',
      label: 'Otoño',
      image: autumnImg,
      pokemonId,
      badgeBg: 'rgba(245, 232, 200, 0.94)',
      badgeText: '#5E400C',
      glowPrimary: '#CC6652',
      glowSecondary: '#8A7E72',
    };
  }
  return {
    key: 'winter',
    label: 'Invierno',
    image: winterImg,
    pokemonId,
    badgeBg: 'rgba(227, 230, 248, 0.94)',
    badgeText: '#232B66',
    glowPrimary: '#6874C4',
    glowSecondary: '#7B8AA8',
  };
}
