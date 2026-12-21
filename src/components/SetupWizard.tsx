import { useState } from 'react';
import Logo from './Logo';
import { digits, whatsappReady } from '../lib/store';
import type { Setter, Settings } from '../types';

const PLACEHOLDER = '923001234567';

type Props = { settings: Settings; setSettings: Setter<Settings> };

/** First open: set the shop WhatsApp number and the admin PIN. */
export default function SetupWizard({ settings, setSettings }: Props) {
  const [step, setStep] = useState<'number' | 'pin'>('number');
  const [number, setNumber] = useState(settings.whatsapp === PLACEHOLDER ? '' : settings.whatsapp);
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [error, setError] = useState('');

  function saveNumber(e: React.FormEvent) {
    e.preventDefault();
    let value = digits(number);
    if (value.startsWith('0')) value = `92${value.slice(1)}`;
    if (!whatsappReady(value)) {
      setError('Enter the full number with country code. Example: 923001234567');
      return;
    }
    setNumber(value);
    setSettings((s) => ({ ...s, whatsapp: value }));
    setError('');
    setStep('pin');
  }

  function savePin(e: React.FormEvent) {
    e.preventDefault();
    if (pin.length < 4) {
      setError('PIN must have 4 digits or more.');
      return;
    }
    if (pin !== pin2) {
      setError('The two PINs are not the same.');
      return;
    }
    setSettings((s) => ({ ...s, pin, onboarded: true }));
  }

  return (
    <div className="modal-wrap setup-wrap">
      <div className="scrim show" />
      <div className="modal setup" role="dialog" aria-modal="true" aria-label="Shop setup">
        <div className="setup-top">
          <Logo src={settings.logo} size={62} />
          <div>
            <span className="eyebrow">First time setup</span>
            <h2>{settings.shopName}</h2>
          </div>
        </div>

        {step === 'number' ? (
          <form className="setup-body" onSubmit={saveNumber}>
            <p className="setup-lead">
              Welcome. Orders go to your shop on WhatsApp. Put the real number now, so no order goes to a wrong number.
            </p>
            <label className="field">
              <span>Shop WhatsApp number</span>
              <input
                className="input"
                value={number}
                inputMode="tel"
                autoFocus
                placeholder={PLACEHOLDER}
                onChange={(e) => {
                  setNumber(digits(e.target.value));
                  setError('');
                }}
              />
            </label>
            <small className="setup-note">Write the country code first, then the number. No + and no leading 0.</small>
            {error && <small className="err">{error}</small>}
            <button className="btn btn-gold" type="submit">
              Save number and continue
            </button>
          </form>
        ) : (
          <form className="setup-body" onSubmit={savePin}>
            <p className="setup-lead">
              Now pick an admin PIN. You need this PIN to change photos, rates, items and the logo.
            </p>
            <div className="grid-2">
              <label className="field">
                <span>New PIN</span>
                <input
                  className="input"
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={pin}
                  autoFocus
                  placeholder="4 to 8 digits"
                  onChange={(e) => {
                    setPin(digits(e.target.value));
                    setError('');
                  }}
                />
              </label>
              <label className="field">
                <span>Repeat PIN</span>
                <input
                  className="input"
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={pin2}
                  placeholder="Repeat PIN"
                  onChange={(e) => {
                    setPin2(digits(e.target.value));
                    setError('');
                  }}
                />
              </label>
            </div>
            <small className="setup-note">Keep this PIN safe. We cannot show it again.</small>
            {error && <small className="err">{error}</small>}
            <div className="row end">
              <button
                className="btn btn-ghost slim"
                type="button"
                onClick={() => {
                  setStep('number');
                  setError('');
                }}
              >
                Back
              </button>
              <button className="btn btn-gold" type="submit">
                Finish setup
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
