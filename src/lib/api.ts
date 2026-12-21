import type { Item, Settings } from '../types';

export type CatalogFromServer = {
  rev: number;
  updatedAt: string;
  settings: Partial<Settings> | null;
  items: Item[];
};

const TIMEOUT = 15000;

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    // 'no-cache' lets the browser keep its copy and revalidate it with the ETag,
    // so an unchanged catalogue comes back as a small 304 with no body.
    return await fetch(path, { ...init, signal: ctrl.signal, cache: 'no-cache' });
  } finally {
    clearTimeout(timer);
  }
}

async function message(res: Response, fallback: string) {
  try {
    const data = await res.json();
    return typeof data?.error === 'string' ? data.error : fallback;
  } catch {
    return fallback;
  }
}

/** Reads the shared catalogue. Returns null when the shop has no shared copy. */
export async function fetchCatalog(): Promise<CatalogFromServer | null> {
  let res: Response;
  try {
    res = await call('/api/catalog');
  } catch {
    return null;
  }
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  if (!data || !Array.isArray(data.items) || !data.items.length) return null;
  return data as CatalogFromServer;
}

/** Saves items and settings for every customer. Throws a short message on failure. */
export async function saveCatalog(items: Item[], settings: Settings, pin: string): Promise<number> {
  const { pin: _localPin, ...shared } = settings;
  const res = await call('/api/catalog', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-pin': pin },
    body: JSON.stringify({ items, settings: shared }),
  }).catch(() => null);
  if (!res) throw new Error('No internet. The rate was not saved for all customers.');
  if (!res.ok) throw new Error(await message(res, 'The rate was not saved.'));
  const data = await res.json().catch(() => ({ rev: 0 }));
  return Number(data.rev) || 0;
}

/** Checks the admin PIN on the server. */
export async function verifyPin(pin: string): Promise<void> {
  const res = await call('/api/pin', { method: 'GET', headers: { 'x-pin': pin } }).catch(() => null);
  if (!res) throw new Error('No internet. Try again.');
  if (!res.ok) throw new Error(await message(res, 'Wrong PIN.'));
}

/** Changes the admin PIN on the server. */
export async function changePin(currentPin: string, newPin: string): Promise<void> {
  const res = await call('/api/pin', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-pin': currentPin },
    body: JSON.stringify({ newPin }),
  }).catch(() => null);
  if (!res) throw new Error('No internet. The PIN was not changed.');
  if (!res.ok) throw new Error(await message(res, 'The PIN was not changed.'));
}
