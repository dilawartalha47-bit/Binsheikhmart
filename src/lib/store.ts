import type { Cart, CategoryId, Customer, Item, Settings } from '../types';
import rawItems from '../data/items.json';

export const CATEGORIES: { id: CategoryId; name: string; urdu: string; emoji: string }[] = [
  { id: 'grocery', name: 'Grocery', urdu: 'کریانہ', emoji: '🛒' },
  { id: 'electronics', name: 'Electronics', urdu: 'الیکٹرانکس', emoji: '🔌' },
  { id: 'kitchen', name: 'Kitchen', urdu: 'کچن', emoji: '🍳' },
  { id: 'beauty', name: 'Beauty & Care', urdu: 'بیوٹی اینڈ کیئر', emoji: '💄' },
  { id: 'vegetables', name: 'Vegetables & Fruit', urdu: 'سبزیاں', emoji: '🥬' },
];

export const DEFAULT_ITEMS = rawItems as Item[];

/** Real logo file from src/assets (logo.png / logo.jpg / logo.webp / logo.svg). */
const logoFiles = import.meta.glob<string>('../assets/logo.*', {
  eager: true,
  query: '?url',
  import: 'default',
});

export const DEFAULT_LOGO: string | null = Object.values(logoFiles)[0] ?? null;

export const DEFAULT_SETTINGS: Settings = {
  shopName: 'Bin Sheikh',
  tagline: 'Grocery · Electronics · Kitchen · Beauty · Vegetables',
  since: '1986',
  whatsapp: '923253478769',
  jazzcash: '03030215969',
  easypaisa: '03030215969',
  accountName: 'Faiz al nisa',
  domain: 'binsheikh.com.pk',
  address: 'Main Bazaar, Karachi, Pakistan',
  hours: 'Open daily · 9:00 AM – 11:00 PM',
  logo: null,
  pin: '1234',
  onboarded: false,
};

const ITEMS_KEY = 'binsheikh.items.v1';
const SETTINGS_KEY = 'binsheikh.settings.v1';
const CART_KEY = 'binsheikh.cart.v1';
const CUSTOMER_KEY = 'binsheikh.customer.v1';
const ORDER_NO_KEY = 'binsheikh.orderno.v1';

/** Short number for one basket, for example BS-261219-K4P2. */
export function newOrderNo(date = new Date()) {
  const y = String(date.getFullYear()).slice(2);
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const code = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '7');
  return `BS-${y}${m}${d}-${code}`;
}

export function loadOrderNo(): string {
  try {
    return localStorage.getItem(ORDER_NO_KEY) || '';
  } catch {
    return '';
  }
}

export function saveOrderNo(orderNo: string) {
  try {
    if (orderNo) localStorage.setItem(ORDER_NO_KEY, orderNo);
    else localStorage.removeItem(ORDER_NO_KEY);
  } catch {
    /* ignore */
  }
}

/** For example "19 Dec 2026, 10:45 PM". */
export function orderDateText(date = new Date()) {
  return `${date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}, ${date.toLocaleTimeString(
    'en-US',
    { hour: '2-digit', minute: '2-digit', hour12: true },
  )}`;
}

export function loadItems(): Item[] {
  try {
    const raw = localStorage.getItem(ITEMS_KEY);
    if (!raw) return DEFAULT_ITEMS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? (parsed as Item[]) : DEFAULT_ITEMS;
  } catch {
    return DEFAULT_ITEMS;
  }
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function loadCart(): Cart {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || '{}');
  } catch {
    return {};
  }
}

export function saveItems(items: Item[]) {
  try {
    localStorage.setItem(ITEMS_KEY, JSON.stringify(items));
  } catch {
    alert('Storage is full. Use smaller photos.');
  }
}

export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    alert('Storage is full. Use a smaller logo image.');
  }
}

export function saveCart(cart: Cart) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {
    /* ignore */
  }
}

export const EMPTY_CUSTOMER: Customer = { name: '', address: '', phone: '' };

export function loadCustomer(): Customer {
  try {
    return { ...EMPTY_CUSTOMER, ...JSON.parse(localStorage.getItem(CUSTOMER_KEY) || '{}') };
  } catch {
    return EMPTY_CUSTOMER;
  }
}

export function saveCustomer(customer: Customer) {
  try {
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customer));
  } catch {
    /* ignore */
  }
}

export type CustomerField = 'name' | 'phone' | 'address';

/**
 * The only place that decides what a good customer detail is.
 * Returns the first detail that is missing or wrong, or null when all are good.
 */
export function firstMissingCustomerField(customer: Customer): CustomerField | null {
  if (customer.name.trim().length <= 1) return 'name';
  if (!/^0?[0-9]{10,13}$/.test(digits(customer.phone))) return 'phone';
  if (customer.address.trim().length <= 3) return 'address';
  return null;
}

/** Name, address and phone are needed so the shop can deliver the order. */
export function customerReady(customer: Customer) {
  return firstMissingCustomerField(customer) === null;
}

export const money = (n: number) => `Rs ${n.toLocaleString('en-PK')}`;

export const digits = (value: string) => value.replace(/\D/g, '');

export function whatsappReady(number: string) {
  return /^[0-9]{10,15}$/.test(digits(number));
}

export function waLink(settings: Settings, text: string) {
  const number = digits(settings.whatsapp);
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

export function orderText(
  items: Item[],
  cart: Cart,
  settings: Settings,
  customer: Customer = EMPTY_CUSTOMER,
  orderNo = '',
) {
  const lines = items
    .filter((i) => cart[i.id])
    .map((i, n) => {
      const qty = cart[i.id];
      return `${n + 1}. ${i.name} (${i.unit}) — ${qty} x ${money(i.price)} = ${money(i.price * qty)}`;
    });
  if (!lines.length) {
    return `Assalam o Alaikum ${settings.shopName}!\nI want to place an order from ${settings.domain}. Please guide me.`;
  }
  const total = items.reduce((sum, i) => sum + (cart[i.id] ? i.price * cart[i.id] : 0), 0);
  const pay = [
    settings.jazzcash && `JazzCash: ${settings.jazzcash}`,
    settings.easypaisa && `EasyPaisa: ${settings.easypaisa}`,
  ]
    .filter(Boolean)
    .join('\n');
  const payBlock = pay
    ? `\n\n*Payment* (${settings.accountName})\n${pay}\n\n` +
      `Send the total by JazzCash or EasyPaisa.\n` +
      `Then send the payment screenshot on this WhatsApp number.\n` +
      `Your order is confirmed after we check the payment.`
    : '';
  const customerBlock =
    `*Customer*\n` +
    `Name: ${customer.name.trim() || '(write your name)'}\n` +
    `Phone: ${customer.phone.trim() || '(write your phone number)'}\n` +
    `Address: ${customer.address.trim() || '(write your delivery address)'}`;
  const headBlock =
    `*${settings.shopName} — New Order*\n` +
    (orderNo ? `Order: ${orderNo}\n` : '') +
    `Date: ${orderDateText()}\n`;
  return `${headBlock}\n${lines.join('\n')}\n\n${customerBlock}\n\n*Total: ${money(total)}*${payBlock}`;
}

export function cartCount(cart: Cart) {
  return Object.values(cart).reduce((a, b) => a + b, 0);
}

export function cartTotal(items: Item[], cart: Cart) {
  return items.reduce((sum, i) => sum + (cart[i.id] ? i.price * cart[i.id] : 0), 0);
}

export type ShopBackup = {
  app: 'bin-sheikh';
  version: 1;
  savedAt: string;
  items: Item[];
  settings: Settings;
};

/** One file that holds the items, the rates and the shop settings. */
export function makeBackup(items: Item[], settings: Settings): ShopBackup {
  return {
    app: 'bin-sheikh',
    version: 1,
    savedAt: new Date().toISOString(),
    items,
    settings,
  };
}

/** Reads a backup file. Throws a simple message when the file is wrong. */
export function parseBackup(text: string): { items: Item[]; settings: Settings } {
  let data: Partial<ShopBackup>;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a backup file.');
  }
  if (!data || data.app !== 'bin-sheikh') throw new Error('This file is not a Bin Sheikh backup.');
  if (!Array.isArray(data.items) || !data.items.length) throw new Error('The backup has no items.');
  const bad = data.items.find(
    (i) => !i || typeof i.id !== 'string' || typeof i.name !== 'string' || typeof i.price !== 'number',
  );
  if (bad) throw new Error('The backup has a broken item.');
  if (!data.settings || typeof data.settings.shopName !== 'string' || typeof data.settings.whatsapp !== 'string') {
    throw new Error('The backup has no shop settings.');
  }
  return { items: data.items as Item[], settings: { ...DEFAULT_SETTINGS, ...data.settings } };
}

export async function fileToImage(file: File, max = 420): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = dataUrl;
  });
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}
