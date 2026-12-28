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
  source_loan_id?: string | null;
}

export interface LoanRepayment {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  month_key: string; // YYYY-MM
  income_id: string | null;
  note?: string | null;
}

export interface Loan {
  id: string;
  month_key: string; // YYYY-MM when lent
  person: string;
  concept: string;
  amount: number;
  returned_amount: number;
  is_returned: boolean;
  lent_date: string; // YYYY-MM-DD
  due_date: string | null; // optional YYYY-MM-DD
  note: string | null;
  repayments: LoanRepayment[];
}

export interface NotificationPrefs {
  enabled: boolean;
  monthEndSummary: boolean;
  yearEndSummary: boolean;
  forgotLogReminder: boolean;
  dueBillsAndLoans: boolean;
  preferredHour: number; // 9..22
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
  loans: Loan[];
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
    bg: '#F6DDD7',
    text: '#6B2416',
    accent: '#CC6652',
    border: '#E6B5AA',
    chartColor: '#CC6652',
    defaultPokemonId: 143,
  },
  leisure: {
    label: 'Ocio',
    shortLabel: 'Ocio',
    bg: '#F5E8C8',
    text: '#5E400C',
    accent: '#C9922A',
    border: '#E2CB94',
    chartColor: '#C9922A',
    defaultPokemonId: 39,
  },
  savings: {
    label: 'Ahorros',
    shortLabel: 'Ahorros',
    bg: '#D5EFE3',
    text: '#144D33',
    accent: '#3E966D',
    border: '#A4D6BF',
    chartColor: '#3E966D',
    defaultPokemonId: 175,
  },
  debt: {
    label: 'Deudas',
    shortLabel: 'Deudas',
    bg: '#E3E6F8',
    text: '#232B66',
    accent: '#6874C4',
    border: '#BDC4EB',
    chartColor: '#6874C4',
    defaultPokemonId: 113,
  },
};

export const POSTIT_COLORS: Record<
  PostitColor,
  { bg: string; border: string; pin: string; label: string }
> = {
  butter: { bg: '#F5E8C8', border: '#E2CB94', pin: '#CC6652', label: 'Mantequilla' },
  lavender: { bg: '#E3E6F8', border: '#BDC4EB', pin: '#6874C4', label: 'Lavanda' },
  mint: { bg: '#D5EFE3', border: '#A4D6BF', pin: '#3E966D', label: 'Menta' },
  peach: { bg: '#F6DDD7', border: '#E6B5AA', pin: '#CC6652', label: 'Terracota' },
  sky: { bg: '#DCE8F5', border: '#B2CBE5', pin: '#4A7AB5', label: 'Cielo' },
};
