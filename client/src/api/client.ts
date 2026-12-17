/** Тонкий HTTP-клієнт до REST API. Токен JWT береться з localStorage. */
const TOKEN_KEY = 'fe_token';

export const tokenStore = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t: string | null) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } },
};

export async function api<T = any>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = tokenStore.get();
  const res = await fetch(`/api${path}`, {
    method: options.method ?? (options.body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Помилка ${res.status}`);
  return data as T;
}

export const STATUS_LABELS: Record<string, string> = {
  ACCEPTED: 'Прийняте', PREPARING: 'Готується', DELIVERING: 'Доставляється',
  READY_FOR_PICKUP: 'Готове до видачі', DELIVERED: 'Доставлено', CANCELLED: 'Скасоване',
};
export const DELIVERY_LABELS: Record<string, string> = { STANDARD: 'Стандартна', EXPRESS: 'Експрес', PICKUP: 'Самовивіз' };
export const PAYMENT_LABELS: Record<string, string> = { ONLINE: 'Онлайн', CASH: 'Готівка' };
export const money = (n: number) => `${Number(n).toFixed(n % 1 ? 2 : 0)} ₴`;
export const fmtDate = (s: string) => new Date(s.replace(' ', 'T') + 'Z').toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
