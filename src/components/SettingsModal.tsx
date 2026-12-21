import { useEffect, useMemo, useRef, useState } from 'react';
import Logo from './Logo';
import { changePin, saveCatalog, verifyPin } from '../lib/api';
import { CATEGORIES, digits, fileToImage, makeBackup, money, parseBackup, whatsappReady } from '../lib/store';
import type { CategoryId, Item, Setter, Settings } from '../types';

type Tab = 'shop' | 'logo' | 'items' | 'add' | 'backup';

type Props = {
  open: boolean;
  onClose: () => void;
  items: Item[];
  setItems: Setter<Item[]>;
  settings: Settings;
  setSettings: Setter<Settings>;
  onToast: (msg: string) => void;
  onResetItems: () => void;
  /** True when the shop keeps one shared catalogue on the server. */
  shared: boolean;
};

export default function SettingsModal({
  open,
  onClose,
  items,
  setItems,
  settings,
  setSettings,
  onToast,
  onResetItems,
  shared,
}: Props) {
  const [unlocked, setUnlocked] = useState(false);
  const [pin, setPin] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveMsg, setSaveMsg] = useState('');
  const activePin = useRef('');
  const skipSave = useRef(true);
  // One save at a time, so two quick edits never fight on the server.
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('shop');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Item | null>(null);
  const backupRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setPin('');
      setError('');
      setEditing(null);
      setTab('shop');
      setUnlocked(false);
      setSaveState('idle');
      setSaveMsg('');
      activePin.current = '';
      skipSave.current = true;
    }
  }, [open]);

  // While the admin panel is open, every change goes to the server for all customers.
  useEffect(() => {
    if (!open || !unlocked || !shared) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    setSaveState('saving');
    const timer = setTimeout(() => {
      saveQueue.current = saveQueue.current.then(async () => {
        try {
          await saveCatalog(items, settings, activePin.current);
          setSaveState('saved');
          setSaveMsg(
            `Saved for all customers · ${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`,
          );
        } catch (err) {
          setSaveState('error');
          setSaveMsg(err instanceof Error ? err.message : 'The change was not saved.');
        }
      });
    }, 1200);
    return () => clearTimeout(timer);
  }, [items, settings, open, unlocked, shared]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? items.filter((i) => i.name.toLowerCase().includes(q)) : items;
    return list.slice(0, 80);
  }, [items, query]);

  async function tryUnlock(e: React.FormEvent) {
    e.preventDefault();
    if (!shared) {
      if (pin === settings.pin) {
        setUnlocked(true);
        setError('');
        setPin('');
        skipSave.current = true;
      } else {
        setError('Wrong PIN. Try again.');
      }
      return;
    }
    try {
      await verifyPin(pin);
      activePin.current = pin;
      skipSave.current = true;
      setUnlocked(true);
      setError('');
      setPin('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wrong PIN. Try again.');
    }
  }

  async function setNewPin(next: string) {
    if (!shared) {
      setSettings((s) => ({ ...s, pin: next }));
      onToast('PIN changed');
      return;
    }
    try {
      await changePin(activePin.current, next);
      activePin.current = next;
      skipSave.current = true;
      setSettings((s) => ({ ...s, pin: next }));
      onToast('PIN changed');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'The PIN was not changed.');
    }
  }

  function patchItem(id: string, patch: Partial<Item>) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    onToast('Item saved');
  }

  function downloadBackup() {
    const blob = new Blob([JSON.stringify(makeBackup(items, settings), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bin-sheikh-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Backup file downloaded');
  }

  async function loadBackup(file: File) {
    let data: { items: Item[]; settings: Settings };
    try {
      data = parseBackup(await file.text());
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'This file is not a Bin Sheikh backup.');
      return;
    }
    if (!confirm(`Load ${data.items.length} items and the shop settings from this file? It replaces the items on this device.`)) {
      return;
    }
    setItems(data.items);
    setSettings((s) => ({ ...s, ...data.settings, pin: data.settings.pin || s.pin }));
    onToast(`Backup loaded: ${data.items.length} items`);
  }

  function removeItem(id: string) {
    if (!confirm('Delete this item from the shop?')) return;
    setItems((prev) => prev.filter((i) => i.id !== id));
    onToast('Item deleted');
  }

  if (!open) return null;

  return (
    <div className="modal-wrap">
      <div className="scrim show" onClick={onClose} />
      <div className="modal" role="dialog" aria-modal="true" aria-label="Admin settings">
        <header className="modal-head">
          <div>
            <span className="eyebrow">Admin panel</span>
            <h2>{settings.domain}</h2>
            {unlocked && shared && (
              <small className={saveState === 'error' ? 'err save-state' : 'muted save-state'}>
                {saveState === 'saving'
                  ? 'Saving for all customers…'
                  : saveState === 'error'
                    ? saveMsg
                    : saveState === 'saved'
                      ? saveMsg
                      : 'Changes save for all customers'}
              </small>
            )}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close settings">
            ✕
          </button>
        </header>

        {!unlocked ? (
          <form className="lock" onSubmit={tryUnlock}>
            <span className="lock-emoji">🔐</span>
            <p>Enter the admin PIN to change logo, photos, rates or items.</p>
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="PIN"
              autoFocus
            />
            {error && <small className="err">{error}</small>}
            <button className="btn btn-gold" type="submit">
              Unlock settings
            </button>
            <small className="muted">First time? PIN is 1234. Change it inside.</small>
          </form>
        ) : (
          <>
            <nav className="tabs">
              {(
                [
                  ['shop', 'Shop details'],
                  ['logo', 'Logo'],
                  ['items', 'Photos & rates'],
                  ['add', 'Add item'],
                  ['backup', 'Backup'],
                ] as [Tab, string][]
              ).map(([id, label]) => (
                <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
                  {label}
                </button>
              ))}
            </nav>

            <div className="modal-body">
              {tab === 'shop' && (
                <ShopTab
                  settings={settings}
                  setSettings={setSettings}
                  onToast={onToast}
                  onChangePin={setNewPin}
                  shared={shared}
                />
              )}

              {tab === 'logo' && (
                <div className="stack">
                  <p className="muted">Upload your own logo. It shows in the header and on WhatsApp orders.</p>
                  <div className="logo-preview">
                    <Logo src={settings.logo} size={96} />
                    <div>
                      <strong>{settings.shopName}</strong>
                      <small>SINCE {settings.since}</small>
                    </div>
                  </div>
                  <ImageField
                    label="New logo image (PNG or JPG)"
                    onPick={async (file) => {
                      const img = await fileToImage(file, 360);
                      setSettings((s) => ({ ...s, logo: img }));
                      onToast('Logo updated');
                    }}
                  />
                  {settings.logo && (
                    <button
                      className="link-btn"
                      onClick={() => {
                        setSettings((s) => ({ ...s, logo: null }));
                        onToast('Default logo restored');
                      }}
                    >
                      Restore the default Bin Sheikh logo
                    </button>
                  )}
                </div>
              )}

              {tab === 'items' && (
                <div className="stack">
                  <div className="row">
                    <input
                      className="input"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search item name…"
                    />
                    <span className="pill">{items.length} items</span>
                  </div>
                  <div className="item-list">
                    {filtered.map((item) =>
                      editing?.id === item.id ? (
                        <ItemForm
                          key={item.id}
                          initial={item}
                          submitLabel="Save changes"
                          onCancel={() => setEditing(null)}
                          onSubmit={(patch) => {
                            patchItem(item.id, patch);
                            setEditing(null);
                          }}
                        />
                      ) : (
                        <div className="item-row" key={item.id}>
                          <div className="row-thumb">{item.photo ? <img src={item.photo} alt="" /> : item.emoji}</div>
                          <div className="row-main">
                            <strong>{item.name}</strong>
                            <small>
                              {item.unit} · {money(item.price)}
                            </small>
                          </div>
                          <button className="chip" onClick={() => setEditing(item)}>
                            Edit
                          </button>
                          <button className="chip danger" onClick={() => removeItem(item.id)}>
                            Delete
                          </button>
                        </div>
                      )
                    )}
                  </div>
                  <button
                    className="link-btn"
                    onClick={() => {
                      if (confirm('Reset all items, photos and rates to the original 1500-item catalogue?')) {
                        onResetItems();
                        onToast('Catalogue reset');
                      }
                    }}
                  >
                    Reset catalogue to original
                  </button>
                </div>
              )}

              {tab === 'backup' && (
                <div className="stack">
                  <p className="muted">
                    Save a copy of all {items.length} items, their rates and the shop settings in one file. Keep the
                    file safe. If this browser loses its data, load the file here to get everything back.
                  </p>
                  <button className="btn btn-gold" onClick={downloadBackup}>
                    ⬇ Download backup file
                  </button>
                  <div className="divider" />
                  <p className="muted">Load a backup file. This replaces the items and rates on this device.</p>
                  <button className="btn btn-ghost" onClick={() => backupRef.current?.click()}>
                    ⬆ Load backup file
                  </button>
                  <input
                    ref={backupRef}
                    type="file"
                    accept="application/json,.json"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void loadBackup(file);
                      e.target.value = '';
                    }}
                  />
                  <small className="muted">The backup holds photos too, so the file can be large.</small>
                </div>
              )}

              {tab === 'add' && (
                <div className="stack">
                  <p className="muted">New items appear in the shop right away. You can add a photo too.</p>
                  <ItemForm
                    submitLabel="Add item to shop"
                    onCancel={() => setTab('items')}
                    onSubmit={(data) => {
                      const id = `bs-new-${Date.now()}`;
                      const newItem: Item = {
                        id,
                        name: data.name || 'New item',
                        category: data.category,
                        unit: data.unit || '1 pc',
                        price: data.price ?? 0,
                        emoji: data.emoji || '🛍️',
                        photo: data.photo,
                      };
                      setItems((prev) => [newItem, ...prev]);
                      onToast('Item added');
                      setTab('items');
                      setQuery(newItem.name);
                    }}
                  />
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ShopTab({
  settings,
  setSettings,
  onToast,
  onChangePin,
  shared,
}: {
  settings: Settings;
  setSettings: Setter<Settings>;
  onToast: (m: string) => void;
  onChangePin: (next: string) => void;
  shared: boolean;
}) {
  const [newPin, setNewPin] = useState('');
  const set = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }));

  return (
    <div className="stack">
      <Field label="Shop name">
        <input className="input" value={settings.shopName} onChange={(e) => set({ shopName: e.target.value })} />
      </Field>
      <Field label="Tagline">
        <input className="input" value={settings.tagline} onChange={(e) => set({ tagline: e.target.value })} />
      </Field>
      <div className="grid-2">
        <Field label="Since (year)">
          <input className="input" value={settings.since} onChange={(e) => set({ since: e.target.value })} />
        </Field>
        <Field label="Website / domain">
          <input className="input" value={settings.domain} onChange={(e) => set({ domain: e.target.value })} />
        </Field>
      </div>
      <Field label="WhatsApp number (with country code, no +)">
        <input
          className="input"
          value={settings.whatsapp}
          inputMode="numeric"
          placeholder="923001234567"
          onChange={(e) => set({ whatsapp: digits(e.target.value) })}
        />
        {!whatsappReady(settings.whatsapp) && (
          <small className="err">Put the full number with country code, for example 923001234567.</small>
        )}
      </Field>
      <div className="grid-2">
        <Field label="JazzCash number">
          <input
            className="input"
            value={settings.jazzcash}
            inputMode="numeric"
            placeholder="03030215969"
            onChange={(e) => set({ jazzcash: digits(e.target.value) })}
          />
        </Field>
        <Field label="EasyPaisa number">
          <input
            className="input"
            value={settings.easypaisa}
            inputMode="numeric"
            placeholder="03030215969"
            onChange={(e) => set({ easypaisa: digits(e.target.value) })}
          />
        </Field>
      </div>
      <Field label="Account holder name">
        <input
          className="input"
          value={settings.accountName}
          onChange={(e) => set({ accountName: e.target.value })}
        />
      </Field>
      <Field label="Address">
        <input className="input" value={settings.address} onChange={(e) => set({ address: e.target.value })} />
      </Field>
      <Field label="Opening hours">
        <input className="input" value={settings.hours} onChange={(e) => set({ hours: e.target.value })} />
      </Field>

      <div className="divider" />

      <Field label="Change admin PIN">
        <div className="row">
          <input
            className="input"
            value={newPin}
            inputMode="numeric"
            maxLength={8}
            placeholder="New 4–8 digit PIN"
            onChange={(e) => setNewPin(digits(e.target.value))}
          />
          <button
            className="btn btn-gold slim"
            onClick={() => {
              if (newPin.length < 4) {
                onToast('PIN must have 4 digits or more');
                return;
              }
              onChangePin(newPin);
              setNewPin('');
            }}
          >
            Save PIN
          </button>
        </div>
      </Field>
      <small className="muted">
        {shared
          ? 'Every change saves for all customers in about one second.'
          : 'All changes save on this device automatically.'}
      </small>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function ImageField({ label, onPick }: { label: string; onPick: (file: File) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="image-field">
      <button className="btn btn-ghost" onClick={() => ref.current?.click()}>
        📷 {label}
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onPick(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}

function ItemForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Item;
  submitLabel: string;
  onSubmit: (data: Partial<Item> & { name: string; category: CategoryId; price: number }) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState<CategoryId>(initial?.category ?? 'grocery');
  const [unit, setUnit] = useState(initial?.unit ?? '1 pc');
  const [price, setPrice] = useState(String(initial?.price ?? ''));
  const [emoji, setEmoji] = useState(initial?.emoji ?? '🛍️');
  const [photo, setPhoto] = useState<string | undefined>(initial?.photo);

  return (
    <form
      className="item-form"
      onSubmit={(e) => {
        e.preventDefault();
        const value = Number(price);
        if (!name.trim() || !Number.isFinite(value) || value < 0) return;
        onSubmit({ name: name.trim(), category, unit: unit.trim() || '1 pc', price: Math.round(value), emoji, photo });
      }}
    >
      <div className="preview-media">
        {photo ? <img src={photo} alt="" /> : <span>{emoji}</span>}
        <ImageField
          label={photo ? 'Change photo' : 'Add photo'}
          onPick={async (file) => setPhoto(await fileToImage(file))}
        />
        {photo && (
          <button type="button" className="link-btn" onClick={() => setPhoto(undefined)}>
            Remove photo
          </button>
        )}
      </div>

      <div className="grid-2">
        <Field label="Item name">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="Category">
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value as CategoryId)}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid-2">
        <Field label="Rate (Rs)">
          <input
            className="input"
            value={price}
            inputMode="numeric"
            onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ''))}
            required
          />
        </Field>
        <Field label="Unit / size">
          <input className="input" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="1 kg, 1 pc" />
        </Field>
      </div>
      {!photo && (
        <Field label="Emoji (shows when there is no photo)">
          <input className="input" value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={4} />
        </Field>
      )}

      <div className="row end">
        <button type="button" className="btn btn-ghost slim" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-gold slim">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
