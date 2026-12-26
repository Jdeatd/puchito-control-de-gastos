import springImg from '../assets/seasons/spring.jpg';
import summerImg from '../assets/seasons/summer.jpg';
import autumnImg from '../assets/seasons/autumn.jpg';
import winterImg from '../assets/seasons/winter.jpg';

export interface PokemonCompanion {
  id: number;
  name: string;
  role: string;
  tint: string;
}

export const POKEMON_COMPANIONS: PokemonCompanion[] = [
  { id: 25, name: 'Pikachu', role: 'Guía principal', tint: '#FFF0B8' },
  { id: 133, name: 'Eevee', role: 'Metas de viaje', tint: '#FFE4CF' },
  { id: 39, name: 'Jigglypuff', role: 'Ocio y salidas', tint: '#FFDCE6' },
  { id: 175, name: 'Togepi', role: 'Ahorro feliz', tint: '#D4F5E5' },
  { id: 143, name: 'Snorlax', role: 'Casa y calma', tint: '#DCEFF4' },
  { id: 393, name: 'Piplup', role: 'Planificador', tint: '#DCEBFF' },
  { id: 1, name: 'Bulbasaur', role: 'Crecimiento', tint: '#D4F5E5' },
  { id: 35, name: 'Clefairy', role: 'Deseos', tint: '#FFE0EC' },
  { id: 113, name: 'Chansey', role: 'Fondo cuidado', tint: '#FFE4DF' },
  { id: 172, name: 'Pichu', role: 'Gasto hormiga', tint: '#FFF0B8' },
];

export function getPokemonArtworkUrl(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

export function getPokemonSpriteUrl(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}

export function getPokemonById(id: number): PokemonCompanion {
  return POKEMON_COMPANIONS.find((p) => p.id === id) ?? POKEMON_COMPANIONS[0];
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
      pokemonId: 1, // Bulbasaur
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
      pokemonId: 393, // Piplup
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
      pokemonId: 133, // Eevee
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
    pokemonId: 25, // Pikachu
    badgeBg: 'rgba(234, 227, 255, 0.94)',
    badgeText: '#3E278E',
    glowPrimary: '#546CE8',
    glowSecondary: '#9B72E0',
  };
}
