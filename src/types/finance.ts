export type ExpenseCategory = 'fixed' | 'leisure' | 'savings' | 'debt';

export type PostitColor = 'butter' | 'lavender' | 'mint' | 'peach' | 'sky';

export type SyncStatus = 'demo' | 'syncing' | 'synced' | 'offline' | 'error';

export type AppTab = 'notebook' | 'calendar' | 'corkboard' | 'history';

export interface Profile {
  id: string;
  display_name: string;
  currency: string;
  favorite_pokemon_id: number;
}

export interface BudgetMonth {
  id: string;
  month_key: string; // YYYY-MM
  pct_fixed: number;
  pct_leisure: number;
  pct_savings: number;
}

export interface Income {
  id: string;
  month_key: string;
  label: string;
  amount: number;
  day_of_month: number | null;
}

export interface Expense {
  id: string;
  month_key: string;
  title: string;
  category: ExpenseCategory;
  budget_amount: number;
  actual_amount: number;
  is_paid: boolean;
  is_recurring: boolean;
  due_day: number | null;
  note: string | null;
  pokemon_id: number;
}

export interface CorkNote {
  id: string;
  kind: 'goal' | 'reminder';
  title: string;
  body: string;
  color: PostitColor;
  target_amount: number;
  current_amount: number;
  pokemon_id: number;
  pinned_rotation: number;
  sort_order: number;
}

export interface PuchitoDataState {
  profile: Profile;
  budgetMonths: BudgetMonth[];
  incomes: Income[];
  expenses: Expense[];
  corkNotes: CorkNote[];
}

export const CATEGORY_META: Record<
  ExpenseCategory,
  {
    label: string;
    shortLabel: string;
    bg: string;
    text: string;
    accent: string;
    border: string;
    chartColor: string;
    defaultPokemonId: number;
  }
> = {
  fixed: {
    label: 'Gastos fijos',
    shortLabel: 'Fijos',
    bg: '#FFE4DF',
    text: '#9E2B1E',
    accent: '#E85D4A',
    border: '#F8BEB3',
    chartColor: '#E85D4A',
    defaultPokemonId: 143,
  },
  leisure: {
    label: 'Ocio',
    shortLabel: 'Ocio',
    bg: '#FFF0CC',
    text: '#8A5200',
    accent: '#F2A922',
    border: '#F6D788',
    chartColor: '#F2A922',
    defaultPokemonId: 39,
  },
  savings: {
    label: 'Ahorros',
    shortLabel: 'Ahorros',
    bg: '#D4F5E5',
    text: '#0F5E3B',
    accent: '#1F9D68',
    border: '#9CE0BF',
    chartColor: '#1F9D68',
    defaultPokemonId: 175,
  },
  debt: {
    label: 'Deudas',
    shortLabel: 'Deudas',
    bg: '#EAE3FF',
    text: '#432794',
    accent: '#7B5CE0',
    border: '#C9B8FA',
    chartColor: '#7B5CE0',
    defaultPokemonId: 113,
  },
};

export const POSTIT_COLORS: Record<
  PostitColor,
  { bg: string; border: string; pin: string; label: string }
> = {
  butter: { bg: '#FFF0CC', border: '#F2D27A', pin: '#E85D4A', label: 'Mantequilla' },
  lavender: { bg: '#EAE3FF', border: '#C9B8FA', pin: '#7B5CE0', label: 'Lavanda' },
  mint: { bg: '#D4F5E5', border: '#9CE0BF', pin: '#1F9D68', label: 'Menta' },
  peach: { bg: '#FFE4DF', border: '#F8BEB3', pin: '#E85D4A', label: 'Coral' },
  sky: { bg: '#DCEBFF', border: '#B2D1F8', pin: '#3B6BE8', label: 'Zafiro' },
};
