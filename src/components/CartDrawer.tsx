import { useEffect, useRef } from 'react';
import {
  cartCount,
  cartTotal,
  customerReady,
  firstMissingCustomerField,
  money,
  orderText,
  waLink,
} from '../lib/store';
import type { Cart, Customer, Item, Settings } from '../types';

type Props = {
  open: boolean;
  items: Item[];
  cart: Cart;
  settings: Settings;
  customer: Customer;
  setCustomer: (customer: Customer) => void;
  orderNo: string;
  onClose: () => void;
  onAdd: (id: string) => void;
  onSub: (id: string) => void;
  onClear: () => void;
};

export default function CartDrawer({
  open,
  items,
  cart,
  settings,
  customer,
  setCustomer,
  orderNo,
  onClose,
  onAdd,
  onSub,
  onClear,
}: Props) {
  const lines = items.filter((i) => cart[i.id]);
  const count = cartCount(cart);
  const total = cartTotal(items, cart);
  const ready = customerReady(customer);

  // The first empty detail gets the cursor and a soft highlight.
  const missing = firstMissingCustomerField(customer);

  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const addressRef = useRef<HTMLTextAreaElement>(null);

  const missingRef = useRef(missing);
  missingRef.current = missing;

  // Stop the page behind the drawer from scrolling on a phone.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Runs when the cart opens, so the cursor does not jump while the customer types.
  useEffect(() => {
    if (!open || !count) return;
    const t = setTimeout(() => {
      const field = missingRef.current;
      if (!field) return;
      const el = field === 'name' ? nameRef.current : field === 'phone' ? phoneRef.current : addressRef.current;
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 320);
    return () => clearTimeout(t);
  }, [open, count]);

  return (
    <>
      <div className={`scrim ${open ? 'show' : ''}`} onClick={onClose} />
      <aside className={`drawer ${open ? 'open' : ''}`} aria-hidden={!open}>
        <header className="drawer-head">
          <h2>Your Order</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close cart">
            ✕
          </button>
        </header>

        <div className="drawer-body">
          {!lines.length && (
            <div className="empty">
              <span>🧺</span>
              <p>Your basket is empty.</p>
              <small>Add items, then send the list on WhatsApp.</small>
            </div>
          )}
          {lines.map((item) => (
            <div className="cart-row" key={item.id}>
              <div className="cart-thumb">{item.photo ? <img src={item.photo} alt="" /> : item.emoji}</div>
              <div className="cart-info">
                <strong>{item.name}</strong>
                <small>
                  {item.unit} · {money(item.price)}
                </small>
              </div>
              <div className="stepper">
                <button onClick={() => onSub(item.id)} aria-label="Remove one">
                  −
                </button>
                <span>{cart[item.id]}</span>
                <button onClick={() => onAdd(item.id)} aria-label="Add one">
                  +
                </button>
              </div>
            </div>
          ))}
        </div>

        {count > 0 && (
        <footer className="drawer-foot">
          <div className="cart-customer">
            <label className="field">
              <span>Your name</span>
              <input
                ref={nameRef}
                className={`input ${missing === 'name' ? 'needs' : ''}`}
                value={customer.name}
                onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                placeholder="For example: Ahmed Khan"
              />
            </label>
            <label className="field">
              <span>Phone number</span>
              <input
                ref={phoneRef}
                className={`input ${missing === 'phone' ? 'needs' : ''}`}
                type="tel"
                inputMode="tel"
                value={customer.phone}
                onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                placeholder="For example: 0300 1234567"
              />
            </label>
            <label className="field">
              <span>Delivery address</span>
              <textarea
                ref={addressRef}
                className={`input ${missing === 'address' ? 'needs' : ''}`}
                rows={2}
                value={customer.address}
                onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
                placeholder="House, street, area, city"
              />
            </label>
          </div>
          <div className="total-row">
            <span>Total</span>
            <strong>{money(total)}</strong>
          </div>
          <small className="muted">{count} item{count === 1 ? '' : 's'} · price confirmed on WhatsApp</small>
          <a
            className={`btn btn-wa ${ready ? '' : 'off'}`}
            href={ready ? waLink(settings, orderText(items, cart, settings, customer, orderNo)) : '#'}
            onClick={(e) => {
              if (!ready) e.preventDefault();
            }}
            target="_blank"
            rel="noreferrer"
          >
            <WaIcon /> Send order on WhatsApp
          </a>
          {!ready && (
            <small className="muted">Write your name, phone number and delivery address to send the order.</small>
          )}
          <button className="link-btn" onClick={onClear}>
            Clear basket
          </button>
        </footer>
        )}
      </aside>
    </>
  );
}

export function WaIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2m0 18.15c-1.5 0-2.97-.4-4.25-1.16l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.37c0-4.54 3.7-8.23 8.24-8.23 4.54 0 8.23 3.69 8.23 8.23s-3.69 8.24-8.17 8.24m4.52-6.16c-.25-.12-1.47-.72-1.7-.8-.23-.09-.4-.13-.56.12-.17.25-.64.8-.79.96-.15.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.39.11-.51.11-.11.25-.29.37-.44.12-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.23.9 2.42 1.02 2.59.13.17 1.76 2.69 4.27 3.77.6.26 1.06.41 1.43.53.6.19 1.14.16 1.57.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.06-.11-.23-.17-.48-.29" />
    </svg>
  );
}
