import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import {
  type BudgetMonth,
  type CorkNote,
  type Expense,
  type Income,
  type Loan,
  type LoanRepayment,
  type PuchitoDataState,
  type SyncStatus,
} from '../types/finance';
import { buildDemoSeedData } from '../lib/demoData';
import { generateId, getMonthKey } from '../lib/format';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const STORAGE_KEY = 'puchito_state_v1';
const THEME_KEY = 'puchito_theme_v1';
const LAST_ACTIVITY_KEY = 'puchito_last_activity_v1';

function touchLastActivity() {
  try {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

function isMissingRelationOrColumnError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  const code = String(e.code ?? '');
  const msg = String(e.message ?? '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === '42703' ||
    code === 'PGRST204' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist') ||
    msg.includes('source_loan_id')
  );
}

function loadInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

function loadCachedState(defaultMonthKey: string): PuchitoDataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PuchitoDataState>;
      if (parsed && Array.isArray(parsed.expenses) && Array.isArray(parsed.incomes)) {
        return {
          profile: parsed.profile ?? {
            id: 'demo-user',
            display_name: 'Puchito',
            currency: 'EUR',
            favorite_pokemon_id: 25,
          },
          budgetMonths: Array.isArray(parsed.budgetMonths) ? parsed.budgetMonths : [],
          incomes: parsed.incomes,
          expenses: parsed.expenses,
          corkNotes: Array.isArray(parsed.corkNotes) ? parsed.corkNotes : [],
          loans: Array.isArray(parsed.loans) ? parsed.loans : [],
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return buildDemoSeedData(defaultMonthKey);
}

function saveCachedState(state: PuchitoDataState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export interface UndoToastItem {
  id: number;
  label: string;
  onUndo: () => void;
}

interface PuchitoContextValue {
  state: PuchitoDataState;
  currentMonthKey: string;
  setCurrentMonthKey: (key: string) => void;
  user: User | null;
  authLoading: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  syncStatus: SyncStatus;
  lastSyncError: string | null;
  isSupabaseConfigured: boolean;
  // Derived helpers for currentMonthKey
  currentBudget: BudgetMonth;
  currentIncomes: Income[];
  currentExpenses: Expense[];
  // Toast & Undo helpers
  undoToast: UndoToastItem | null;
  showUndoToast: (label: string, onUndo: () => void) => void;
  dismissUndoToast: () => void;
  noticeToast: string | null;
  showNotice: (text: string) => void;
  // Mutations
  updateBudgetPercentages: (monthKey: string, fixed: number, leisure: number, savings: number) => Promise<void>;
  addIncome: (income: Omit<Income, 'id'>) => Promise<Income>;
  updateIncome: (income: Income) => Promise<void>;
  deleteIncome: (id: string) => Promise<void>;
  restoreIncome: (income: Income) => Promise<void>;
  addExpense: (expense: Omit<Expense, 'id'>) => Promise<Expense>;
  updateExpense: (expense: Expense) => Promise<void>;
  toggleExpensePaid: (id: string) => Promise<{ allRecurringPaid: boolean }>;
  deleteExpense: (id: string) => Promise<void>;
  restoreExpense: (expense: Expense) => Promise<void>;
  addCorkNote: (note: Omit<CorkNote, 'id'>) => Promise<CorkNote>;
  updateCorkNote: (note: CorkNote) => Promise<void>;
  contributeToGoal: (id: string, delta: number) => Promise<{ reachedGoal: boolean }>;
  deleteCorkNote: (id: string) => Promise<void>;
  restoreCorkNote: (note: CorkNote) => Promise<void>;
  addLoan: (loan: Omit<Loan, 'id' | 'returned_amount' | 'is_returned' | 'repayments'>) => Promise<Loan>;
  updateLoan: (loan: Loan) => Promise<void>;
  addLoanRepayment: (loanId: string, amount: number, monthKey: string, dateStr?: string, note?: string) => Promise<{ incomeAdded: number; completed: boolean }>;
  toggleLoanReturned: (loanId: string, monthKey: string) => Promise<{ returnedNow: boolean; amountDelta: number }>;
  deleteLoan: (id: string) => Promise<void>;
  restoreLoan: (loan: Loan) => Promise<void>;
  updateFavoritePokemon: (pokemonId: number) => Promise<void>;
  importBackupState: (next: PuchitoDataState) => Promise<void>;
  resetToDemo: () => void;
  // Auth & Sync
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: string | null; needsConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const PuchitoContext = createContext<PuchitoContextValue | null>(null);

export function PuchitoProvider({ children }: { children: React.ReactNode }) {
  const initialMonth = useMemo(() => getMonthKey(new Date()), []);
  const [currentMonthKey, setCurrentMonthKeyState] = useState<string>(initialMonth);
  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);
  const [state, setState] = useState<PuchitoDataState>(() => loadCachedState(initialMonth));
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(isSupabaseConfigured ? 'demo' : 'demo');
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const [undoToast, setUndoToast] = useState<UndoToastItem | null>(null);
  const [noticeToast, setNoticeToast] = useState<string | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  const showUndoToast = useCallback((label: string, onUndo: () => void) => {
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setUndoToast({ id: Date.now(), label, onUndo });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoToast(null);
      undoTimerRef.current = null;
    }, 4500);
  }, []);

  const dismissUndoToast = useCallback(() => {
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = null;
    setUndoToast(null);
  }, []);

  const showNotice = useCallback((text: string) => {
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    setNoticeToast(text);
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeToast(null);
      noticeTimerRef.current = null;
    }, 2800);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#17151F' : '#F6F5F0');
    try {
      (window as unknown as { PuchitoNative?: { setTheme: (d: boolean) => void } }).PuchitoNative?.setTheme(isDark);
    } catch {
      // ignore if native bridge unavailable
    }
  }, [theme]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveCachedState(state);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [state]);

  // Handle native Android deep links for Supabase Auth (com.puchito.gastos://login-callback)
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !supabase) return;
    let handle: { remove: () => Promise<void> } | null = null;

    const setup = async () => {
      handle = await CapApp.addListener('appUrlOpen', async ({ url }) => {
        if (!supabase || !url.includes('login-callback')) return;
        try {
          const parsed = new URL(url);
          const code = parsed.searchParams.get('code');
          if (code) {
            await supabase.auth.exchangeCodeForSession(code);
            return;
          }
          const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
          const access_token = hashParams.get('access_token');
          const refresh_token = hashParams.get('refresh_token');
          if (access_token && refresh_token) {
            await supabase.auth.setSession({ access_token, refresh_token });
          }
        } catch {
          setLastSyncError('No se pudo validar el enlace de verificación.');
          setSyncStatus('error');
        }
      });
    };

    void setup();
    return () => {
      if (handle) void handle.remove();
    };
  }, []);

  // Listen to online/offline status
  useEffect(() => {
    const handleOnline = () => {
      if (user) setSyncStatus('synced');
    };
    const handleOffline = () => {
      if (user) setSyncStatus('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user]);

  const seedCloudFromLocal = useCallback(async (uid: string, local: PuchitoDataState) => {
    if (!supabase) return;
    await supabase.from('profiles').upsert({
      id: uid,
      display_name: local.profile.display_name || 'Puchito',
      currency: 'EUR',
      favorite_pokemon_id: local.profile.favorite_pokemon_id || 25,
    });
    if (local.budgetMonths.length > 0) {
      await supabase.from('budget_months').upsert(
        local.budgetMonths.map((b) => ({
          id: b.id,
          user_id: uid,
          month_key: b.month_key,
          pct_fixed: b.pct_fixed,
          pct_leisure: b.pct_leisure,
          pct_savings: b.pct_savings,
        })),
        { onConflict: 'user_id,month_key' }
      );
    }
    if (local.incomes.length > 0) {
      await supabase.from('incomes').upsert(
        local.incomes.map((i) => ({
          id: i.id,
          user_id: uid,
          month_key: i.month_key,
          label: i.label,
          amount: i.amount,
          day_of_month: i.day_of_month,
        }))
      );
    }
    if (local.expenses.length > 0) {
      await supabase.from('expenses').upsert(
        local.expenses.map((e) => ({
          id: e.id,
          user_id: uid,
          month_key: e.month_key,
          title: e.title,
          category: e.category,
          budget_amount: e.budget_amount,
          actual_amount: e.actual_amount,
          is_paid: e.is_paid,
          is_recurring: e.is_recurring,
          due_day: e.due_day,
          note: e.note,
          pokemon_id: e.pokemon_id,
        }))
      );
    }
    if (local.corkNotes.length > 0) {
      await supabase.from('cork_notes').upsert(
        local.corkNotes.map((n) => ({
          id: n.id,
          user_id: uid,
          kind: n.kind,
          title: n.title,
          body: n.body,
          color: n.color,
          target_amount: n.target_amount,
          current_amount: n.current_amount,
          pokemon_id: n.pokemon_id,
          pinned_rotation: n.pinned_rotation,
          sort_order: n.sort_order,
        }))
      );
    }
    if (local.loans && local.loans.length > 0) {
      const { error: loanErr } = await supabase.from('loans').upsert(
        local.loans.map((l) => ({
          id: l.id,
          user_id: uid,
          month_key: l.month_key,
          person: l.person,
          concept: l.concept,
          amount: l.amount,
          returned_amount: l.returned_amount,
          is_returned: l.is_returned,
          lent_date: l.lent_date,
          due_date: l.due_date,
          note: l.note,
          repayments: l.repayments,
        }))
      );
      if (loanErr && !isMissingRelationOrColumnError(loanErr)) {
        throw loanErr;
      }
    }
  }, []);

  const loadFromCloud = useCallback(
    async (activeUser: User) => {
      if (!supabase) return;
      if (!navigator.onLine) {
        setSyncStatus('offline');
        return;
      }
      setSyncStatus('syncing');
      setLastSyncError(null);
      try {
        const [profRes, bmRes, incRes, expRes, corkRes, loanRes] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', activeUser.id).maybeSingle(),
          supabase.from('budget_months').select('*').eq('user_id', activeUser.id),
          supabase.from('incomes').select('*').eq('user_id', activeUser.id),
          supabase.from('expenses').select('*').eq('user_id', activeUser.id),
          supabase.from('cork_notes').select('*').eq('user_id', activeUser.id).order('sort_order', { ascending: true }),
          supabase.from('loans').select('*').eq('user_id', activeUser.id),
        ]);

        const firstErr = profRes.error || bmRes.error || incRes.error || expRes.error || corkRes.error;
        if (firstErr) throw firstErr;
        if (loanRes.error && !isMissingRelationOrColumnError(loanRes.error)) {
          throw loanRes.error;
        }

        const cloudLoansAvailable = !loanRes.error;
        const hasCloudData =
          (bmRes.data?.length ?? 0) > 0 ||
          (incRes.data?.length ?? 0) > 0 ||
          (expRes.data?.length ?? 0) > 0 ||
          (corkRes.data?.length ?? 0) > 0 ||
          (cloudLoansAvailable && (loanRes.data?.length ?? 0) > 0);

        if (!hasCloudData) {
          // Migrate current local starter data to the newly connected cloud account
          await seedCloudFromLocal(activeUser.id, stateRef.current);
          setState((prev) => ({
            ...prev,
            profile: { ...prev.profile, id: activeUser.id },
          }));
          setSyncStatus('synced');
          return;
        }

        const nextState: PuchitoDataState = {
          profile: profRes.data
            ? {
                id: profRes.data.id,
                display_name: profRes.data.display_name,
                currency: profRes.data.currency,
                favorite_pokemon_id: Number(profRes.data.favorite_pokemon_id ?? 25),
              }
            : {
                id: activeUser.id,
                display_name: (activeUser.user_metadata?.display_name as string) || 'Puchito',
                currency: 'EUR',
                favorite_pokemon_id: 25,
              },
          budgetMonths: (bmRes.data ?? []).map((r) => ({
            id: r.id,
            month_key: r.month_key,
            pct_fixed: Number(r.pct_fixed),
            pct_leisure: Number(r.pct_leisure),
            pct_savings: Number(r.pct_savings),
          })),
          incomes: (incRes.data ?? []).map((r) => ({
            id: r.id,
            month_key: r.month_key,
            label: r.label,
            amount: Number(r.amount),
            day_of_month: r.day_of_month ? Number(r.day_of_month) : null,
            source_loan_id: (r as { source_loan_id?: string | null }).source_loan_id ?? null,
          })),
          expenses: (expRes.data ?? []).map((r) => ({
            id: r.id,
            month_key: r.month_key,
            title: r.title,
            category: r.category,
            budget_amount: Number(r.budget_amount),
            actual_amount: Number(r.actual_amount),
            is_paid: Boolean(r.is_paid),
            is_recurring: Boolean(r.is_recurring),
            due_day: r.due_day ? Number(r.due_day) : null,
            note: r.note ?? null,
            pokemon_id: Number(r.pokemon_id ?? 25),
          })),
          corkNotes: (corkRes.data ?? []).map((r) => ({
            id: r.id,
            kind: r.kind,
            title: r.title,
            body: r.body ?? '',
            color: r.color,
            target_amount: Number(r.target_amount),
            current_amount: Number(r.current_amount),
            pokemon_id: Number(r.pokemon_id ?? 133),
            pinned_rotation: Number(r.pinned_rotation ?? 0),
            sort_order: Number(r.sort_order ?? 0),
          })),
          loans: cloudLoansAvailable
            ? (loanRes.data ?? []).map((r) => ({
                id: r.id,
                month_key: r.month_key,
                person: r.person,
                concept: r.concept ?? '',
                amount: Number(r.amount),
                returned_amount: Number(r.returned_amount ?? 0),
                is_returned: Boolean(r.is_returned),
                lent_date: r.lent_date,
                due_date: r.due_date ?? null,
                note: r.note ?? null,
                repayments: Array.isArray(r.repayments) ? (r.repayments as LoanRepayment[]) : [],
              }))
            : stateRef.current.loans,
        };
        setState(nextState);
        setSyncStatus('synced');
      } catch (err) {
        setLastSyncError(err instanceof Error ? err.message : 'Error al sincronizar');
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
      }
    },
    [seedCloudFromLocal]
  );

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      setSyncStatus('demo');
      return;
    }
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      setAuthLoading(false);
      if (sessionUser) {
        void loadFromCloud(sessionUser);
      } else {
        setSyncStatus('demo');
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        void loadFromCloud(nextUser);
      } else {
        setSyncStatus('demo');
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadFromCloud]);

  const withCloud = useCallback(
    async (fn: () => Promise<void>) => {
      if (!user || !supabase) return;
      if (!navigator.onLine) {
        setSyncStatus('offline');
        return;
      }
      setSyncStatus('syncing');
      try {
        await fn();
        setLastSyncError(null);
        setSyncStatus('synced');
      } catch (err) {
        setLastSyncError(err instanceof Error ? err.message : 'Error de sincronización');
        setSyncStatus('error');
      }
    },
    [user]
  );

  // Auto-carry recurring expenses when visiting a brand-new month
  const ensureMonthInitialized = useCallback(
    (monthKey: string) => {
      const snap = stateRef.current;
      const hasBudget = snap.budgetMonths.some((b) => b.month_key === monthKey);
      const hasExpenses = snap.expenses.some((e) => e.month_key === monthKey);

      if (hasBudget && hasExpenses) return;

      // Find latest prior month (or latest available) to carry recurring items
      const priorMonths = Array.from(new Set(snap.expenses.map((e) => e.month_key)))
        .filter((k) => k < monthKey)
        .sort();
      const sourceMonth = priorMonths[priorMonths.length - 1];

      const newBudget: BudgetMonth | null = hasBudget
        ? null
        : (() => {
            const refBm = snap.budgetMonths.find((b) => b.month_key === sourceMonth);
            return {
              id: generateId(),
              month_key: monthKey,
              pct_fixed: refBm?.pct_fixed ?? 50,
              pct_leisure: refBm?.pct_leisure ?? 30,
              pct_savings: refBm?.pct_savings ?? 20,
            };
          })();

      const copiedExpenses: Expense[] =
        !hasExpenses && sourceMonth
          ? snap.expenses
              .filter((e) => e.month_key === sourceMonth && e.is_recurring)
              .map((e) => ({
                ...e,
                id: generateId(),
                month_key: monthKey,
                actual_amount: 0,
                is_paid: false,
              }))
          : [];

      if (!newBudget && copiedExpenses.length === 0) return;

      setState((prev) => ({
        ...prev,
        budgetMonths: newBudget ? [...prev.budgetMonths, newBudget] : prev.budgetMonths,
        expenses: copiedExpenses.length > 0 ? [...prev.expenses, ...copiedExpenses] : prev.expenses,
      }));

      if (user && supabase) {
        void withCloud(async () => {
          if (newBudget) {
            await supabase!.from('budget_months').upsert(
              {
                id: newBudget.id,
                user_id: user.id,
                month_key: newBudget.month_key,
                pct_fixed: newBudget.pct_fixed,
                pct_leisure: newBudget.pct_leisure,
                pct_savings: newBudget.pct_savings,
              },
              { onConflict: 'user_id,month_key' }
            );
          }
          if (copiedExpenses.length > 0) {
            await supabase!.from('expenses').insert(
              copiedExpenses.map((e) => ({
                id: e.id,
                user_id: user.id,
                month_key: e.month_key,
                title: e.title,
                category: e.category,
                budget_amount: e.budget_amount,
                actual_amount: e.actual_amount,
                is_paid: e.is_paid,
                is_recurring: e.is_recurring,
                due_day: e.due_day,
                note: e.note,
                pokemon_id: e.pokemon_id,
              }))
            );
          }
        });
      }
    },
    [user, withCloud]
  );

  const setCurrentMonthKey = useCallback(
    (key: string) => {
      ensureMonthInitialized(key);
      setCurrentMonthKeyState(key);
    },
    [ensureMonthInitialized]
  );

  const currentBudget = useMemo<BudgetMonth>(() => {
    const found = state.budgetMonths.find((b) => b.month_key === currentMonthKey);
    return (
      found ?? {
        id: 'virtual-' + currentMonthKey,
        month_key: currentMonthKey,
        pct_fixed: 50,
        pct_leisure: 30,
        pct_savings: 20,
      }
    );
  }, [state.budgetMonths, currentMonthKey]);

  const currentIncomes = useMemo(
    () => state.incomes.filter((i) => i.month_key === currentMonthKey),
    [state.incomes, currentMonthKey]
  );

  const currentExpenses = useMemo(
    () => state.expenses.filter((e) => e.month_key === currentMonthKey),
    [state.expenses, currentMonthKey]
  );

  const updateBudgetPercentages = useCallback(
    async (monthKey: string, fixed: number, leisure: number, savings: number) => {
      const existing = stateRef.current.budgetMonths.find((b) => b.month_key === monthKey);
      const record: BudgetMonth = {
        id: existing?.id ?? generateId(),
        month_key: monthKey,
        pct_fixed: fixed,
        pct_leisure: leisure,
        pct_savings: savings,
      };
      setState((prev) => ({
        ...prev,
        budgetMonths: existing
          ? prev.budgetMonths.map((b) => (b.month_key === monthKey ? record : b))
          : [...prev.budgetMonths, record],
      }));
      await withCloud(async () => {
        const { error } = await supabase!.from('budget_months').upsert(
          {
            id: record.id,
            user_id: user!.id,
            month_key: record.month_key,
            pct_fixed: record.pct_fixed,
            pct_leisure: record.pct_leisure,
            pct_savings: record.pct_savings,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,month_key' }
        );
        if (error) throw error;
      });
    },
    [user, withCloud]
  );

  const addIncome = useCallback(
    async (income: Omit<Income, 'id'>): Promise<Income> => {
      const record: Income = { ...income, id: generateId() };
      touchLastActivity();
      setState((prev) => ({ ...prev, incomes: [...prev.incomes, record] }));
      await withCloud(async () => {
        const base: Record<string, unknown> = {
          id: record.id,
          user_id: user!.id,
          month_key: record.month_key,
          label: record.label,
          amount: record.amount,
          day_of_month: record.day_of_month,
        };
        const payload: Record<string, unknown> = record.source_loan_id
          ? { ...base, source_loan_id: record.source_loan_id }
          : base;
        const { error } = await supabase!.from('incomes').insert(payload);
        if (error) {
          if (isMissingRelationOrColumnError(error)) {
            const retry = await supabase!.from('incomes').insert(base);
            if (retry.error) throw retry.error;
            return;
          }
          throw error;
        }
      });
      return record;
    },
    [user, withCloud]
  );

  const restoreIncome = useCallback(
    async (income: Income) => {
      touchLastActivity();
      setState((prev) => ({
        ...prev,
        incomes: prev.incomes.some((i) => i.id === income.id)
          ? prev.incomes
          : [...prev.incomes, income],
      }));
      await withCloud(async () => {
        const base: Record<string, unknown> = {
          id: income.id,
          user_id: user!.id,
          month_key: income.month_key,
          label: income.label,
          amount: income.amount,
          day_of_month: income.day_of_month,
        };
        const payload: Record<string, unknown> = income.source_loan_id
          ? { ...base, source_loan_id: income.source_loan_id }
          : base;
        const { error } = await supabase!.from('incomes').upsert(payload);
        if (error && !isMissingRelationOrColumnError(error)) throw error;
      });
    },
    [user, withCloud]
  );

  const updateIncome = useCallback(
    async (income: Income) => {
      setState((prev) => ({
        ...prev,
        incomes: prev.incomes.map((i) => (i.id === income.id ? income : i)),
      }));
      await withCloud(async () => {
        const { error } = await supabase!
          .from('incomes')
          .update({
            label: income.label,
            amount: income.amount,
            day_of_month: income.day_of_month,
            updated_at: new Date().toISOString(),
          })
          .eq('id', income.id);
        if (error) throw error;
      });
    },
    [withCloud]
  );

  const deleteIncome = useCallback(
    async (id: string) => {
      setState((prev) => ({ ...prev, incomes: prev.incomes.filter((i) => i.id !== id) }));
      await withCloud(async () => {
        const { error } = await supabase!.from('incomes').delete().eq('id', id);
        if (error) throw error;
      });
    },
    [withCloud]
  );

  const addExpense = useCallback(
    async (expense: Omit<Expense, 'id'>): Promise<Expense> => {
      const record: Expense = { ...expense, id: generateId() };
      touchLastActivity();
      setState((prev) => ({ ...prev, expenses: [...prev.expenses, record] }));
      await withCloud(async () => {
        const { error } = await supabase!.from('expenses').insert({
          id: record.id,
          user_id: user!.id,
          month_key: record.month_key,
          title: record.title,
          category: record.category,
          budget_amount: record.budget_amount,
          actual_amount: record.actual_amount,
          is_paid: record.is_paid,
          is_recurring: record.is_recurring,
          due_day: record.due_day,
          note: record.note,
          pokemon_id: record.pokemon_id,
        });
        if (error) throw error;
      });
      return record;
    },
    [user, withCloud]
  );

  const restoreExpense = useCallback(
    async (expense: Expense) => {
      touchLastActivity();
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.some((e) => e.id === expense.id)
          ? prev.expenses
          : [...prev.expenses, expense],
      }));
      await withCloud(async () => {
        const { error } = await supabase!.from('expenses').upsert({
          id: expense.id,
          user_id: user!.id,
          month_key: expense.month_key,
          title: expense.title,
          category: expense.category,
          budget_amount: expense.budget_amount,
          actual_amount: expense.actual_amount,
          is_paid: expense.is_paid,
          is_recurring: expense.is_recurring,
          due_day: expense.due_day,
          note: expense.note,
          pokemon_id: expense.pokemon_id,
        });
        if (error) throw error;
      });
    },
    [user, withCloud]
  );

  const updateExpense = useCallback(
    async (expense: Expense) => {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) => (e.id === expense.id ? expense : e)),
      }));
      await withCloud(async () => {
        const { error } = await supabase!
          .from('expenses')
          .update({
            title: expense.title,
            category: expense.category,
            budget_amount: expense.budget_amount,
            actual_amount: expense.actual_amount,
            is_paid: expense.is_paid,
            is_recurring: expense.is_recurring,
            due_day: expense.due_day,
            note: expense.note,
            pokemon_id: expense.pokemon_id,
            updated_at: new Date().toISOString(),
          })
          .eq('id', expense.id);
        if (error) throw error;
      });
    },
    [withCloud]
  );

  const toggleExpensePaid = useCallback(
    async (id: string): Promise<{ allRecurringPaid: boolean }> => {
      const target = stateRef.current.expenses.find((e) => e.id === id);
      if (!target) return { allRecurringPaid: false };
      touchLastActivity();
      const nextPaid = !target.is_paid;
      // Never wipe actual_amount when unchecking; only auto-fill from budget if paying an item with 0
      const nextActual =
        nextPaid && target.actual_amount === 0 && target.budget_amount > 0
          ? target.budget_amount
          : target.actual_amount;
      const updatedExpenses = stateRef.current.expenses.map((e) =>
        e.id === id ? { ...e, is_paid: nextPaid, actual_amount: nextActual } : e
      );
      setState((prev) => ({ ...prev, expenses: updatedExpenses }));

      const monthRecs = updatedExpenses.filter(
        (e) => e.month_key === target.month_key && e.is_recurring
      );
      const allRecurringPaid =
        nextPaid && target.is_recurring && monthRecs.length > 0 && monthRecs.every((e) => e.is_paid);

      await withCloud(async () => {
        const { error } = await supabase!
          .from('expenses')
          .update({
            is_paid: nextPaid,
            actual_amount: nextActual,
            updated_at: new Date().toISOString(),
          })
          .eq('id', id);
        if (error) throw error;
      });

      return { allRecurringPaid };
    },
    [withCloud]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      setState((prev) => ({ ...prev, expenses: prev.expenses.filter((e) => e.id !== id) }));
      await withCloud(async () => {
        const { error } = await supabase!.from('expenses').delete().eq('id', id);
        if (error) throw error;
      });
    },
    [withCloud]
  );

  const addCorkNote = useCallback(
    async (note: Omit<CorkNote, 'id'>): Promise<CorkNote> => {
      const record: CorkNote = { ...note, id: generateId() };
      touchLastActivity();
      setState((prev) => ({ ...prev, corkNotes: [...prev.corkNotes, record] }));
      await withCloud(async () => {
        const { error } = await supabase!.from('cork_notes').insert({
          id: record.id,
          user_id: user!.id,
          kind: record.kind,
          title: record.title,
          body: record.body,
          color: record.color,
          target_amount: record.target_amount,
          current_amount: record.current_amount,
          pokemon_id: record.pokemon_id,
          pinned_rotation: record.pinned_rotation,
          sort_order: record.sort_order,
        });
        if (error) throw error;
      });
      return record;
    },
    [user, withCloud]
  );

  const restoreCorkNote = useCallback(
    async (note: CorkNote) => {
      touchLastActivity();
      setState((prev) => ({
        ...prev,
        corkNotes: prev.corkNotes.some((n) => n.id === note.id)
          ? prev.corkNotes
          : [...prev.corkNotes, note],
      }));
      await withCloud(async () => {
        const { error } = await supabase!.from('cork_notes').upsert({
          id: note.id,
          user_id: user!.id,
          kind: note.kind,
          title: note.title,
          body: note.body,
          color: note.color,
          target_amount: note.target_amount,
          current_amount: note.current_amount,
          pokemon_id: note.pokemon_id,
          pinned_rotation: note.pinned_rotation,
          sort_order: note.sort_order,
        });
        if (error) throw error;
      });
    },
    [user, withCloud]
  );

  const updateCorkNote = useCallback(
    async (note: CorkNote) => {
      setState((prev) => ({
        ...prev,
        corkNotes: prev.corkNotes.map((n) => (n.id === note.id ? note : n)),
      }));
      await withCloud(async () => {
        const { error } = await supabase!
          .from('cork_notes')
          .update({
            kind: note.kind,
            title: note.title,
            body: note.body,
            color: note.color,
            target_amount: note.target_amount,
            current_amount: note.current_amount,
            pokemon_id: note.pokemon_id,
            pinned_rotation: note.pinned_rotation,
            sort_order: note.sort_order,
            updated_at: new Date().toISOString(),
          })
          .eq('id', note.id);
        if (error) throw error;
      });
    },
    [withCloud]
  );

  const contributeToGoal = useCallback(
    async (id: string, delta: number): Promise<{ reachedGoal: boolean }> => {
      const target = stateRef.current.corkNotes.find((n) => n.id === id);
      if (!target) return { reachedGoal: false };
      const nextAmount = Math.max(0, Number((target.current_amount + delta).toFixed(2)));
      const wasUnder = target.target_amount > 0 && target.current_amount < target.target_amount;
      const reachedGoal = wasUnder && nextAmount >= target.target_amount;
      const updated = { ...target, current_amount: nextAmount };

      setState((prev) => ({
        ...prev,
        corkNotes: prev.corkNotes.map((n) => (n.id === id ? updated : n)),
      }));

      await withCloud(async () => {
        const { error } = await supabase!
          .from('cork_notes')
          .update({ current_amount: nextAmount, updated_at: new Date().toISOString() })
          .eq('id', id);
        if (error) throw error;
      });

      return { reachedGoal };
    },
    [withCloud]
  );

  const deleteCorkNote = useCallback(
    async (id: string) => {
      setState((prev) => ({ ...prev, corkNotes: prev.corkNotes.filter((n) => n.id !== id) }));
      await withCloud(async () => {
        const { error } = await supabase!.from('cork_notes').delete().eq('id', id);
        if (error) throw error;
      });
    },
    [withCloud]
  );

  const upsertLoanCloud = useCallback(
    async (loan: Loan) => {
      if (!user || !supabase) return;
      const { error } = await supabase.from('loans').upsert({
        id: loan.id,
        user_id: user.id,
        month_key: loan.month_key,
        person: loan.person,
        concept: loan.concept,
        amount: loan.amount,
        returned_amount: loan.returned_amount,
        is_returned: loan.is_returned,
        lent_date: loan.lent_date,
        due_date: loan.due_date,
        note: loan.note,
        repayments: loan.repayments,
        updated_at: new Date().toISOString(),
      });
      if (error && !isMissingRelationOrColumnError(error)) throw error;
    },
    [user]
  );

  const addLoan = useCallback(
    async (
      input: Omit<Loan, 'id' | 'returned_amount' | 'is_returned' | 'repayments'>
    ): Promise<Loan> => {
      const record: Loan = {
        ...input,
        id: generateId(),
        returned_amount: 0,
        is_returned: false,
        repayments: [],
      };
      touchLastActivity();
      setState((prev) => ({ ...prev, loans: [record, ...prev.loans] }));
      await withCloud(async () => {
        await upsertLoanCloud(record);
      });
      return record;
    },
    [upsertLoanCloud, withCloud]
  );

  const updateLoan = useCallback(
    async (loan: Loan) => {
      touchLastActivity();
      const normalized: Loan = {
        ...loan,
        returned_amount: Math.min(loan.amount, Math.max(0, loan.returned_amount)),
        is_returned: loan.returned_amount >= loan.amount - 0.005 && loan.amount > 0,
      };
      setState((prev) => ({
        ...prev,
        loans: prev.loans.map((l) => (l.id === normalized.id ? normalized : l)),
      }));
      await withCloud(async () => {
        await upsertLoanCloud(normalized);
      });
    },
    [upsertLoanCloud, withCloud]
  );

  const addLoanRepayment = useCallback(
    async (
      loanId: string,
      rawAmount: number,
      monthKey: string,
      dateStr?: string,
      note?: string
    ): Promise<{ incomeAdded: number; completed: boolean }> => {
      const target = stateRef.current.loans.find((l) => l.id === loanId);
      if (!target) return { incomeAdded: 0, completed: false };
      const pending = Math.max(0, Number((target.amount - target.returned_amount).toFixed(2)));
      const applied = Math.min(pending, Math.max(0, Math.round(rawAmount * 100) / 100));
      if (applied <= 0) return { incomeAdded: 0, completed: target.is_returned };

      touchLastActivity();
      const todayIso = new Date().toISOString().slice(0, 10);
      const useDate = dateStr || todayIso;
      const useMonth = monthKey || useDate.slice(0, 7);
      const dayNum = Number(useDate.slice(8, 10)) || new Date().getDate();

      const incomeRecord: Income = {
        id: generateId(),
        month_key: useMonth,
        label: `Devolución: ${target.person}`,
        amount: applied,
        day_of_month: Math.min(31, Math.max(1, dayNum)),
        source_loan_id: target.id,
      };

      const repayment: LoanRepayment = {
        id: generateId(),
        amount: applied,
        date: useDate,
        month_key: useMonth,
        income_id: incomeRecord.id,
        note: note || null,
      };

      const nextReturned = Math.min(
        target.amount,
        Math.round((target.returned_amount + applied) * 100) / 100
      );
      const completed = nextReturned >= target.amount - 0.005;
      const updatedLoan: Loan = {
        ...target,
        returned_amount: nextReturned,
        is_returned: completed,
        repayments: [...target.repayments, repayment],
      };

      setState((prev) => ({
        ...prev,
        incomes: [...prev.incomes, incomeRecord],
        loans: prev.loans.map((l) => (l.id === loanId ? updatedLoan : l)),
      }));

      await withCloud(async () => {
        const baseIncome = {
          id: incomeRecord.id,
          user_id: user!.id,
          month_key: incomeRecord.month_key,
          label: incomeRecord.label,
          amount: incomeRecord.amount,
          day_of_month: incomeRecord.day_of_month,
        };
        const { error: incErr } = await supabase!
          .from('incomes')
          .insert({ ...baseIncome, source_loan_id: incomeRecord.source_loan_id });
        if (incErr) {
          if (isMissingRelationOrColumnError(incErr)) {
            const retry = await supabase!.from('incomes').insert(baseIncome);
            if (retry.error) throw retry.error;
          } else {
            throw incErr;
          }
        }
        await upsertLoanCloud(updatedLoan);
      });

      return { incomeAdded: applied, completed };
    },
    [user, upsertLoanCloud, withCloud]
  );

  const toggleLoanReturned = useCallback(
    async (
      loanId: string,
      monthKey: string
    ): Promise<{ returnedNow: boolean; amountDelta: number }> => {
      const target = stateRef.current.loans.find((l) => l.id === loanId);
      if (!target) return { returnedNow: false, amountDelta: 0 };

      if (!target.is_returned) {
        const remainingToReturn = Math.max(
          0,
          Number((target.amount - target.returned_amount).toFixed(2))
        );
        const res = await addLoanRepayment(loanId, remainingToReturn, monthKey);
        return { returnedNow: true, amountDelta: res.incomeAdded };
      }

      // Revert loan to pending and delete auto-generated linked incomes
      touchLastActivity();
      const linkedIncomeIds = new Set(
        target.repayments.map((r) => r.income_id).filter((id): id is string => Boolean(id))
      );
      const removedIncomes = stateRef.current.incomes.filter(
        (i) => i.source_loan_id === loanId || linkedIncomeIds.has(i.id)
      );
      const removedIds = new Set(removedIncomes.map((i) => i.id));
      const revertedLoan: Loan = {
        ...target,
        returned_amount: 0,
        is_returned: false,
        repayments: [],
      };

      setState((prev) => ({
        ...prev,
        incomes: prev.incomes.filter((i) => !removedIds.has(i.id)),
        loans: prev.loans.map((l) => (l.id === loanId ? revertedLoan : l)),
      }));

      await withCloud(async () => {
        if (removedIds.size > 0) {
          const { error: delErr } = await supabase!
            .from('incomes')
            .delete()
            .in('id', Array.from(removedIds));
          if (delErr) throw delErr;
        }
        await upsertLoanCloud(revertedLoan);
      });

      return { returnedNow: false, amountDelta: target.returned_amount };
    },
    [addLoanRepayment, upsertLoanCloud, withCloud]
  );

  const deleteLoan = useCallback(
    async (id: string) => {
      setState((prev) => ({ ...prev, loans: prev.loans.filter((l) => l.id !== id) }));
      await withCloud(async () => {
        const { error } = await supabase!.from('loans').delete().eq('id', id);
        if (error && !isMissingRelationOrColumnError(error)) throw error;
      });
    },
    [withCloud]
  );

  const restoreLoan = useCallback(
    async (loan: Loan) => {
      touchLastActivity();
      setState((prev) => ({
        ...prev,
        loans: prev.loans.some((l) => l.id === loan.id) ? prev.loans : [loan, ...prev.loans],
      }));
      await withCloud(async () => {
        await upsertLoanCloud(loan);
      });
    },
    [upsertLoanCloud, withCloud]
  );

  const updateFavoritePokemon = useCallback(
    async (pokemonId: number) => {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, favorite_pokemon_id: pokemonId },
      }));
      await withCloud(async () => {
        const { error } = await supabase!.from('profiles').upsert({
          id: user!.id,
          display_name: stateRef.current.profile.display_name,
          currency: 'EUR',
          favorite_pokemon_id: pokemonId,
          updated_at: new Date().toISOString(),
        });
        if (error) throw error;
      });
    },
    [user, withCloud]
  );

  const importBackupState = useCallback(
    async (next: PuchitoDataState) => {
      const normalized: PuchitoDataState = {
        ...next,
        corkNotes: Array.isArray(next.corkNotes) ? next.corkNotes : [],
        loans: Array.isArray(next.loans) ? next.loans : [],
      };
      setState(normalized);
      if (user && supabase) {
        await withCloud(async () => {
          await seedCloudFromLocal(user.id, normalized);
        });
      }
    },
    [user, seedCloudFromLocal, withCloud]
  );

  const resetToDemo = useCallback(() => {
    const seeded = buildDemoSeedData(getMonthKey(new Date()));
    setState(seeded);
    setCurrentMonthKeyState(getMonthKey(new Date()));
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: 'Supabase no está configurado en este entorno.' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  }, []);

  const signUp = useCallback(async (email: string, password: string, displayName: string) => {
    if (!supabase) return { error: 'Supabase no está configurado en este entorno.' };
    const emailRedirectTo = Capacitor.isNativePlatform()
      ? 'com.puchito.gastos://login-callback'
      : window.location.origin;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName || 'Puchito' },
        emailRedirectTo,
      },
    });
    if (error) return { error: error.message };
    const needsConfirmation = !data.session;
    return { error: null, needsConfirmation };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setSyncStatus('demo');
  }, []);

  const syncNow = useCallback(async () => {
    if (!user) return;
    await loadFromCloud(user);
  }, [user, loadFromCloud]);

  const value = useMemo<PuchitoContextValue>(
    () => ({
      state,
      currentMonthKey,
      setCurrentMonthKey,
      user,
      authLoading,
      theme,
      toggleTheme,
      syncStatus,
      lastSyncError,
      isSupabaseConfigured,
      currentBudget,
      currentIncomes,
      currentExpenses,
      undoToast,
      showUndoToast,
      dismissUndoToast,
      noticeToast,
      showNotice,
      updateBudgetPercentages,
      addIncome,
      updateIncome,
      deleteIncome,
      restoreIncome,
      addExpense,
      updateExpense,
      toggleExpensePaid,
      deleteExpense,
      restoreExpense,
      addCorkNote,
      updateCorkNote,
      contributeToGoal,
      deleteCorkNote,
      restoreCorkNote,
      addLoan,
      updateLoan,
      addLoanRepayment,
      toggleLoanReturned,
      deleteLoan,
      restoreLoan,
      updateFavoritePokemon,
      importBackupState,
      resetToDemo,
      signIn,
      signUp,
      signOut,
      syncNow,
    }),
    [
      state,
      currentMonthKey,
      setCurrentMonthKey,
      user,
      authLoading,
      theme,
      toggleTheme,
      syncStatus,
      lastSyncError,
      currentBudget,
      currentIncomes,
      currentExpenses,
      undoToast,
      showUndoToast,
      dismissUndoToast,
      noticeToast,
      showNotice,
      updateBudgetPercentages,
      addIncome,
      updateIncome,
      deleteIncome,
      restoreIncome,
      addExpense,
      updateExpense,
      toggleExpensePaid,
      deleteExpense,
      restoreExpense,
      addCorkNote,
      updateCorkNote,
      contributeToGoal,
      deleteCorkNote,
      restoreCorkNote,
      addLoan,
      updateLoan,
      addLoanRepayment,
      toggleLoanReturned,
      deleteLoan,
      restoreLoan,
      updateFavoritePokemon,
      importBackupState,
      resetToDemo,
      signIn,
      signUp,
      signOut,
      syncNow,
    ]
  );

  return <PuchitoContext.Provider value={value}>{children}</PuchitoContext.Provider>;
}

export function usePuchitoStore(): PuchitoContextValue {
  const ctx = useContext(PuchitoContext);
  if (!ctx) throw new Error('usePuchitoStore debe usarse dentro de PuchitoProvider');
  return ctx;
}
