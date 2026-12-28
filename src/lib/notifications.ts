import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type ScheduleOptions } from '@capacitor/local-notifications';
import type { NotificationPrefs, PuchitoDataState } from '../types/finance';
import {
  buildAnnualSummary,
  buildMonthlySummary,
  buildShortNotificationSummary,
} from './financialCoach';
import { formatEUR, formatMonthTitle, getMonthKey, parseMonthKey, shiftMonthKey } from './format';

const PREFS_KEY = 'puchito_notif_prefs_v1';
const LAST_ACTIVITY_KEY = 'puchito_last_activity_v1';
const CHANNEL_ID = 'puchito_reminders';

const MANAGED_ID_START = 1000;
const MANAGED_ID_END = 3299;

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  enabled: true,
  monthEndSummary: true,
  yearEndSummary: true,
  forgotLogReminder: true,
  dueBillsAndLoans: true,
  preferredHour: 20,
};

export function loadNotificationPrefs(): NotificationPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<NotificationPrefs>;
      return {
        enabled: p.enabled ?? DEFAULT_NOTIFICATION_PREFS.enabled,
        monthEndSummary: p.monthEndSummary ?? DEFAULT_NOTIFICATION_PREFS.monthEndSummary,
        yearEndSummary: p.yearEndSummary ?? DEFAULT_NOTIFICATION_PREFS.yearEndSummary,
        forgotLogReminder: p.forgotLogReminder ?? DEFAULT_NOTIFICATION_PREFS.forgotLogReminder,
        dueBillsAndLoans: p.dueBillsAndLoans ?? DEFAULT_NOTIFICATION_PREFS.dueBillsAndLoans,
        preferredHour:
          typeof p.preferredHour === 'number' && p.preferredHour >= 8 && p.preferredHour <= 22
            ? Math.round(p.preferredHour)
            : DEFAULT_NOTIFICATION_PREFS.preferredHour,
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_NOTIFICATION_PREFS;
}

export function saveNotificationPrefs(prefs: NotificationPrefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export async function ensureNotificationChannel() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Recordatorios Puchito',
      description: 'Resúmenes mensuales, anuales y avisos cariñosos de tus gastos y préstamos',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
  } catch {
    // ignore on platforms without channels
  }
}

export async function getNotificationPermissionState(): Promise<'granted' | 'denied' | 'prompt' | 'web'> {
  if (!Capacitor.isNativePlatform()) return 'web';
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display === 'granted') return 'granted';
    if (status.display === 'denied') return 'denied';
    return 'prompt';
  } catch {
    return 'prompt';
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    await ensureNotificationChannel();
    const res = await LocalNotifications.requestPermissions();
    return res.display === 'granted';
  } catch {
    return false;
  }
}

function getLastDayDate(monthKey: string, hour: number, minute = 0): Date {
  const { year, month } = parseMonthKey(monthKey);
  return new Date(year, month, 0, hour, minute, 0, 0);
}

export async function syncScheduledNotifications(
  state: PuchitoDataState,
  prefs: NotificationPrefs,
  referenceMonthKey?: string
): Promise<{ scheduled: number; permission: 'granted' | 'denied' | 'prompt' | 'web' }> {
  if (!Capacitor.isNativePlatform()) {
    return { scheduled: 0, permission: 'web' };
  }

  const permission = await getNotificationPermissionState();
  if (permission !== 'granted') {
    return { scheduled: 0, permission };
  }

  await ensureNotificationChannel();

  // Cancel only Puchito's managed notification IDs
  try {
    const pending = await LocalNotifications.getPending();
    const toCancel = pending.notifications
      .filter((n) => n.id >= MANAGED_ID_START && n.id <= MANAGED_ID_END)
      .map((n) => ({ id: n.id }));
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel });
    }
  } catch {
    // continue scheduling
  }

  if (!prefs.enabled) {
    return { scheduled: 0, permission };
  }

  const now = new Date();
  const realMonthKey = getMonthKey(now);
  const activeKey = referenceMonthKey || realMonthKey;
  const hour = prefs.preferredHour;
  const notifications: ScheduleOptions['notifications'] = [];

  // 1. Month-end summaries (current real month + next month)
  if (prefs.monthEndSummary) {
    const thisEnd = getLastDayDate(realMonthKey, hour, 0);
    if (thisEnd.getTime() > now.getTime() + 60_000) {
      notifications.push({
        id: 1001,
        title: `Cierre de ${formatMonthTitle(realMonthKey)}`,
        body: buildShortNotificationSummary(state, activeKey === realMonthKey ? activeKey : realMonthKey),
        schedule: { at: thisEnd, allowWhileIdle: true },
        channelId: CHANNEL_ID,
        smallIcon: 'ic_stat_puchito',
        iconColor: '#3E966D',
      });
    }
    const nextMonthKey = shiftMonthKey(realMonthKey, 1);
    const nextEnd = getLastDayDate(nextMonthKey, hour, 0);
    if (nextEnd.getTime() > now.getTime() + 60_000) {
      const m = buildMonthlySummary(state, realMonthKey);
      notifications.push({
        id: 1002,
        title: `Cierre de ${formatMonthTitle(nextMonthKey)}`,
        body:
          m.pendingLoansAll > 0
            ? `Guapa, cierra tu mes y revisa tus préstamos pendientes (${formatEUR(m.pendingLoansAll)}).`
            : 'Guapa, es fin de mes: entra a Puchito para ver en qué gastaste y tu consejo del mes.',
        schedule: { at: nextEnd, allowWhileIdle: true },
        channelId: CHANNEL_ID,
        smallIcon: 'ic_stat_puchito',
        iconColor: '#3E966D',
      });
    }
  }

  // 2. Year-end summary (Dec 31)
  if (prefs.yearEndSummary) {
    const year = now.getFullYear();
    let dec31 = new Date(year, 11, 31, hour, 10, 0, 0);
    if (dec31.getTime() <= now.getTime() + 60_000) {
      dec31 = new Date(year + 1, 11, 31, hour, 10, 0, 0);
    }
    const annual = buildAnnualSummary(state, dec31.getFullYear());
    notifications.push({
      id: 1100,
      title: `Tu resumen anual ${dec31.getFullYear()} en Puchito`,
      body:
        annual.paidTotal > 0 || annual.incomeTotal > 0
          ? `Ingresaste ${formatEUR(annual.incomeTotal)}, gastaste ${formatEUR(annual.spentExSavingsTotal)} y ahorraste ${formatEUR(annual.savingsTotal)}. Toca para ver tu cuadro anual.`
          : 'Guapa, cierra el año revisando todos tus gastos, ahorros y préstamos sumados.',
      schedule: { at: dec31, allowWhileIdle: true },
      channelId: CHANNEL_ID,
      smallIcon: 'ic_stat_puchito',
      iconColor: '#3E966D',
    });
  }

  // 3. Soft reminder if no expense/income logged for 5 days
  if (prefs.forgotLogReminder) {
    let lastTs = now.getTime();
    try {
      const saved = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
      if (Number.isFinite(saved) && saved > 0) lastTs = saved;
    } catch {
      // ignore
    }
    const fiveDaysFromLast = new Date(Math.max(lastTs + 5 * 86_400_000, now.getTime() + 2 * 86_400_000));
    fiveDaysFromLast.setHours(hour, 0, 0, 0);
    notifications.push({
      id: 1200,
      title: '¿Anotamos tus gastitos?',
      body: 'Guapa, hace unos días no pasamos por Puchito. Un minutito ahora te deja el mes tranquilo.',
      schedule: { at: fiveDaysFromLast, allowWhileIdle: true },
      channelId: CHANNEL_ID,
      smallIcon: 'ic_stat_puchito',
      iconColor: '#3E966D',
    });
  }

  // 4. Recurring unpaid bills due in current real month + loans ONLY if due_date is explicitly set
  if (prefs.dueBillsAndLoans) {
    const { year, month } = parseMonthKey(realMonthKey);
    const unpaidBills = state.expenses
      .filter((e) => e.month_key === realMonthKey && e.is_recurring && !e.is_paid && e.due_day)
      .slice(0, 40);

    let billId = 2000;
    for (const bill of unpaidBills) {
      const maxDay = new Date(year, month, 0).getDate();
      const day = Math.min(maxDay, Math.max(1, Number(bill.due_day)));
      const at = new Date(year, month - 1, day, 9, 30, 0, 0);
      if (at.getTime() > now.getTime() + 60_000) {
        const amt = bill.actual_amount > 0 ? bill.actual_amount : bill.budget_amount;
        notifications.push({
          id: billId++,
          title: `Pago hoy: ${bill.title}`,
          body: `Previsto: ${formatEUR(amt)}. Cuando lo pagues, márcalo en Puchito para actualizar tu "Queda".`,
          schedule: { at, allowWhileIdle: true },
          channelId: CHANNEL_ID,
          smallIcon: 'ic_stat_puchito',
          iconColor: '#CC6652',
        });
      }
    }

    const loansWithDueDate = (state.loans ?? [])
      .filter((l) => !l.is_returned && Boolean(l.due_date))
      .slice(0, 40);

    let loanId = 3000;
    for (const loan of loansWithDueDate) {
      if (!loan.due_date) continue;
      const [ly, lm, ld] = loan.due_date.split('-').map(Number);
      if (!ly || !lm || !ld) continue;
      const at = new Date(ly, lm - 1, ld, 10, 0, 0, 0);
      if (at.getTime() > now.getTime() + 60_000) {
        const pending = Math.max(0, loan.amount - loan.returned_amount);
        notifications.push({
          id: loanId++,
          title: `Recordatorio de préstamo: ${loan.person}`,
          body: `Quedan ${formatEUR(pending)} pendientes${loan.concept ? ` (${loan.concept})` : ''}. Si ya te devolvió, táchalo para sumarlo a tus ingresos.`,
          schedule: { at, allowWhileIdle: true },
          channelId: CHANNEL_ID,
          smallIcon: 'ic_stat_puchito',
          iconColor: '#6874C4',
        });
      }
    }
  }

  if (notifications.length > 0) {
    try {
      await LocalNotifications.schedule({ notifications });
    } catch {
      return { scheduled: 0, permission };
    }
  }

  return { scheduled: notifications.length, permission };
}

export async function sendTestNotification(
  state: PuchitoDataState,
  monthKey: string
): Promise<{ ok: boolean; text: string }> {
  const summary = buildShortNotificationSummary(state, monthKey);
  if (!Capacitor.isNativePlatform()) {
    return { ok: true, text: `Vista previa (en el APK llega al celular): ${summary}` };
  }
  const granted = await requestNotificationPermission();
  if (!granted) {
    return {
      ok: false,
      text: 'Permiso de notificaciones denegado. Actívalo en Ajustes → Apps → Puchito.',
    };
  }
  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 9999,
          title: `Puchito · ${formatMonthTitle(monthKey)}`,
          body: summary,
          schedule: { at: new Date(Date.now() + 2000), allowWhileIdle: true },
          channelId: CHANNEL_ID,
          smallIcon: 'ic_stat_puchito',
          iconColor: '#3E966D',
        },
      ],
    });
    return { ok: true, text: 'Notificación de prueba enviada (llega en 2 segundos)' };
  } catch {
    return { ok: false, text: 'No se pudo enviar la notificación de prueba' };
  }
}
