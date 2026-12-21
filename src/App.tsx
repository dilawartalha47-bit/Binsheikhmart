import { useCallback, useEffect, useMemo, useState } from 'react';
import Logo from './components/Logo';
import ItemCard from './components/ItemCard';
import CartDrawer, { WaIcon } from './components/CartDrawer';
import SettingsModal from './components/SettingsModal';
import SetupWizard from './components/SetupWizard';
import { fetchCatalog } from './lib/api';
import {
  CATEGORIES,
  DEFAULT_ITEMS,
  cartCount,
  cartTotal,
  customerReady,
  loadCart,
  loadCustomer,
  loadItems,
  loadOrderNo,
  loadSettings,
  money,
  newOrderNo,
  orderText,
  saveOrderNo,
  saveCart,
  saveCustomer,
  saveItems,
  saveSettings,
  waLink,
  whatsappReady,
} from './lib/store';
import type { Cart, CategoryId, Customer, Item, Settings } from './types';

type Sort = 'featured' | 'low' | 'high' | 'name';
const PAGE = 60;

export default function App() {
  const [items, setItems] = useState<Item[]>(() => loadItems());
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [cart, setCart] = useState<Cart>(() => loadCart());
  const [customer, setCustomer] = useState<Customer>(() => loadCustomer());
  const [orderNo, setOrderNo] = useState<string>(() => loadOrderNo());
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('featured');
  const [limit, setLimit] = useState(PAGE);
  const [cartOpen, setCartOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState('');
  // True when the shop reads and writes one shared catalogue on the server.
  const [shared, setShared] = useState(false);

  // Every customer loads the same items and rates from the server.
  useEffect(() => {
    let live = true;
    fetchCatalog()
      .then((data) => {
        if (!live || !data) return;
        setShared(true);
        setItems(data.items);
        setSettings((s) => ({ ...s, ...(data.settings || {}), pin: s.pin }));
      })
      .catch(() => {
        /* offline or no shared copy: the saved copy on this device is used */
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => saveItems(items), [items]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveCart(cart), [cart]);
  useEffect(() => saveCustomer(customer), [customer]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = items.filter((i) => {
      const okCat = category === 'all' || i.category === category;
      const okQ = !q || i.name.toLowerCase().includes(q) || i.unit.toLowerCase().includes(q);
      return okCat && okQ;
    });
    if (sort === 'low') list = [...list].sort((a, b) => a.price - b.price);
    if (sort === 'high') list = [...list].sort((a, b) => b.price - a.price);
    if (sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [items, category, query, sort]);

  useEffect(() => setLimit(PAGE), [category, query, sort]);

  const add = useCallback((id: string) => setCart((c) => ({ ...c, [id]: (c[id] || 0) + 1 })), []);
  const sub = useCallback(
    (id: string) =>
      setCart((c) => {
        const next = { ...c };
        if (!next[id]) return c;
        next[id] -= 1;
        if (next[id] <= 0) delete next[id];
        return next;
      }),
    [],
  );

  const catCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const i of items) counts[i.category] = (counts[i.category] || 0) + 1;
    return counts;
  }, [items]);

  const count = cartCount(cart);

  // One order number per basket, so the shop can spot a repeated send.
  useEffect(() => {
    if (count > 0 && !orderNo) setOrderNo(newOrderNo());
    if (count === 0 && orderNo) setOrderNo('');
  }, [count, orderNo]);
  useEffect(() => saveOrderNo(orderNo), [orderNo]);

  const total = cartTotal(items, cart);
  const visible = results.slice(0, limit);
  const activeCat = CATEGORIES.find((c) => c.id === category);
  const waReady = whatsappReady(settings.whatsapp);
  // Only the owner sees the first-run wizard, and only if no number is set.
  // Customers with a fresh browser never see it, because the shop already has a number.
  const setupNeeded = !settings.onboarded && !waReady;
  const detailsReady = customerReady(customer);
  const orderHref = waReady ? waLink(settings, orderText(items, cart, settings, customer, orderNo)) : '#';
  const openWa = (e: React.MouseEvent) => {
    if (!waReady) {
      e.preventDefault();
      setSettingsOpen(true);
      setToast('Set the WhatsApp number first');
      return;
    }
    if (count > 0 && !detailsReady) {
      e.preventDefault();
      setCartOpen(true);
      setToast('Write your name, phone number and delivery address');
    }
  };

  return (
    <div className="app">
      <div className="bg-glow" aria-hidden="true" />

      <header className="topbar">
        <a className="brand" href="#top">
          <Logo src={settings.logo} size={50} />
          <span className="brand-text">
            <strong>{settings.shopName}</strong>
            <small>SINCE {settings.since}</small>
          </span>
        </a>

        <div className="search">
          <span aria-hidden="true">🔎</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search rice, charger, shampoo, potato…"
            aria-label="Search items"
          />
          {query && (
            <button onClick={() => setQuery('')} aria-label="Clear search">
              ✕
            </button>
          )}
        </div>

        <div className="top-actions">
          <button className="icon-btn cart-btn" onClick={() => setCartOpen(true)} aria-label="Open basket">
            🧺
            {count > 0 && <span className="badge">{count}</span>}
          </button>
          <button className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Admin settings">
            ⚙️
          </button>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-inner">
            <span className="eyebrow">
              {settings.domain} · Trusted since {settings.since}
            </span>
            <h1>
              Everything for your home,
              <em> under one roof.</em>
            </h1>
            <p className="hero-sub">
              {settings.tagline}. {items.length.toLocaleString('en-PK')} items with live rates. Pick your items and
              send the list straight to our WhatsApp.
            </p>
            <div className="hero-cta">
              <a className="btn btn-wa" href={orderHref} onClick={openWa} target="_blank" rel="noreferrer">
                <WaIcon /> Order on WhatsApp
              </a>
              <button className="btn btn-ghost" onClick={() => document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' })}>
                Browse the shop
              </button>
            </div>
            <div className="hero-stats">
              <div>
                <strong>{items.length.toLocaleString('en-PK')}</strong>
                <span>Items in stock</span>
              </div>
              <div>
                <strong>5</strong>
                <span>Departments</span>
              </div>
              <div>
                <strong>{settings.since}</strong>
                <span>Serving families</span>
              </div>
            </div>
          </div>
          <div className="hero-mark" aria-hidden="true">
            <Logo src={settings.logo} size={220} />
          </div>
        </section>

        <section className="cats" aria-label="Departments">
          <button className={`cat-card ${category === 'all' ? 'on' : ''}`} onClick={() => setCategory('all')}>
            <span className="cat-emoji">🏬</span>
            <span>
              <strong>All items</strong>
              <small>{items.length} items</small>
            </span>
          </button>
          {CATEGORIES.map((c) => {
            const n = catCounts[c.id] || 0;
            return (
              <button
                key={c.id}
                className={`cat-card ${category === c.id ? 'on' : ''}`}
                onClick={() => setCategory(c.id)}
              >
                <span className="cat-emoji">{c.emoji}</span>
                <span>
                  <strong>{c.name}</strong>
                  <small className="urdu">{c.urdu}</small>
                  <small>{n} items</small>
                </span>
              </button>
            );
          })}
        </section>

        <section id="shop" className="shop">
          <div className="shop-head">
            <div>
              <h2>{activeCat ? activeCat.name : 'All items'}</h2>
              <p className="muted">
                {results.length.toLocaleString('en-PK')} items
                {query ? ` for “${query}”` : ''} · {settings.hours}
              </p>
            </div>
            <label className="sort">
              <span>Sort</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="featured">Featured</option>
                <option value="low">Price: low to high</option>
                <option value="high">Price: high to low</option>
                <option value="name">Name A–Z</option>
              </select>
            </label>
          </div>

          {!results.length ? (
            <div className="empty big">
              <span>🔍</span>
              <p>No item found for “{query}”.</p>
              <small>Message us on WhatsApp and we will arrange it for you.</small>
            </div>
          ) : (
            <div className="grid">
              {visible.map((item) => (
                <ItemCard key={item.id} item={item} qty={cart[item.id] || 0} onAdd={add} onSub={sub} />
              ))}
            </div>
          )}

          {limit < results.length && (
            <div className="more">
              <button className="btn btn-ghost" onClick={() => setLimit((l) => l + PAGE)}>
                Show more items ({results.length - limit} left)
              </button>
            </div>
          )}
        </section>

        <section className="info">
          <div className="info-card">
            <span>🚚</span>
            <h3>Home delivery</h3>
            <p>Order on WhatsApp. We deliver in the local area the same day.</p>
          </div>
          <div className="info-card">
            <span>🏷️</span>
            <h3>Daily fresh rates</h3>
            <p>We update vegetable and grocery rates every morning.</p>
          </div>
          <div className="info-card">
            <span>💳</span>
            <h3>Pay by JazzCash or EasyPaisa</h3>
            <p>
              JazzCash {settings.jazzcash} · EasyPaisa {settings.easypaisa} · {settings.accountName}
            </p>
            <p>Send the payment, then send the screenshot on WhatsApp. We confirm the order after we check it.</p>
          </div>
          <div className="info-card">
            <span>💬</span>
            <h3>One tap order</h3>
            <p>Your basket becomes a ready WhatsApp message. No forms.</p>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="foot-brand">
          <Logo src={settings.logo} size={56} />
          <div>
            <strong>{settings.shopName}</strong>
            <small>SINCE {settings.since}</small>
          </div>
        </div>
        <div className="foot-cols">
          <div>
            <h4>Shop</h4>
            <p>{settings.address}</p>
            <p>{settings.hours}</p>
          </div>
          <div>
            <h4>Contact</h4>
            <p>{settings.domain}</p>
            <p>{settings.whatsapp.replace(/^(92)(\d{3})(\d{7})$/, '0$2-$3')}</p>
            <p>
              JazzCash: {settings.jazzcash} · EasyPaisa: {settings.easypaisa}
            </p>
            <p>{settings.accountName}</p>
            <a href={waLink(settings, `Assalam o Alaikum ${settings.shopName}!`)} target="_blank" rel="noreferrer">
              WhatsApp us
            </a>
          </div>
          <div>
            <h4>Admin</h4>
            <button className="link-btn" onClick={() => setSettingsOpen(true)}>
              Shop settings
            </button>
          </div>
        </div>
        <p className="copyright">
          © {new Date().getFullYear()} {settings.shopName} · {settings.domain} · All rights reserved.
        </p>
      </footer>

      {count > 0 && (
        <button className="cart-bar" onClick={() => setCartOpen(true)}>
          <span>
            🧺 {count} item{count === 1 ? '' : 's'}
          </span>
          <strong>{money(total)}</strong>
          <span className="cart-bar-cta">View order →</span>
        </button>
      )}

      <a
        className="wa-float"
        href={orderHref}
        onClick={openWa}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat on WhatsApp"
      >
        <WaIcon />
      </a>

      <CartDrawer
        open={cartOpen}
        items={items}
        cart={cart}
        settings={settings}
        customer={customer}
        setCustomer={setCustomer}
        orderNo={orderNo}
        onClose={() => setCartOpen(false)}
        onAdd={add}
        onSub={sub}
        onClear={() => setCart({})}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        items={items}
        setItems={setItems}
        settings={settings}
        setSettings={setSettings}
        onToast={setToast}
        onResetItems={() => setItems(DEFAULT_ITEMS)}
        shared={shared}
      />

      {setupNeeded && <SetupWizard settings={settings} setSettings={setSettings} />}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
