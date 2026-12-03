import { useState } from 'react';
import { api, isDesktop } from '../lib.js';
import { forgetAiCategories, useAiStatus } from '../ai.js';

function Switch({ on, onChange, label }) {
  return (
    <button className={`switch ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}>
      <span className="switch-knob" />
    </button>
  );
}

export default function SettingsView() {
  const [status, setStatus] = useAiStatus();
  const [key, setKey] = useState('');
  const [replacing, setReplacing] = useState(false);
  const [role, setRole] = useState(null);
  const [message, setMessage] = useState(null);

  const apply = async (promise, ok) => {
    const res = await promise;
    if (res?.error) setMessage({ bad: true, text: res.error });
    else {
      if (res) setStatus(res);
      if (ok) setMessage({ text: ok });
    }
    return res;
  };

  if (!status) return null;
  const roleValue = role ?? status.role;

  return (
    <div className="settings">
      <header className="page-header">
        <h1>Settings</h1>
      </header>

      <section className="panel settings-panel">
        <div className="setting-row">
          <div>
            <h2>AI help</h2>
            <p className="muted">
              Sorts apps and websites the built-in rules don't know, and writes your weekly report the first time you open Stint
              each day, with advice for the week ahead. Uses Google Gemini's free tier.
            </p>
          </div>
          <Switch
            on={status.wanted}
            label="AI help"
            onChange={(on) => apply(api.aiSet({ enabled: on }), on ? (status.hasKey ? 'AI help is on.' : 'Add your Gemini key below to finish.') : 'AI help is off.')}
          />
        </div>

        <div className="setting-block">
          <h3>Gemini API key</h3>
          {status.hasKey && !replacing ? (
            <div className="key-saved">
              <span>Saved, {status.keyHint}. Stored encrypted with your Windows account.</span>
              <button className="link-btn" onClick={() => setReplacing(true)}>
                Replace
              </button>
              <button className="link-btn" onClick={() => apply(api.aiSet({ key: '' }), 'Key removed.')}>
                Remove
              </button>
            </div>
          ) : (
            <>
              <form
                className="key-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await apply(api.aiSet({ key, enabled: true }), 'Key saved. AI help is on.');
                  if (!res?.error) {
                    setKey('');
                    setReplacing(false);
                  }
                }}
              >
                <input
                  className="text-input"
                  type="password"
                  placeholder="Paste your key"
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  autoComplete="off"
                />
                <button className="btn-primary" type="submit" disabled={!key.trim()}>
                  Save key
                </button>
              </form>
              <div className="key-help">
                {status.lisanAvailable && (
                  <button
                    className="btn-soft"
                    onClick={async () => {
                      const res = await apply(api.aiImportLisan(), 'Key copied from Lisan.');
                      if (!res?.error) {
                        setReplacing(false);
                        if (!status.wanted) apply(api.aiSet({ enabled: true }), 'Key copied from Lisan. AI help is on.');
                      }
                    }}
                  >
                    Use my key from Lisan
                  </button>
                )}
                <span className="muted small">
                  No key yet? Create a free one at{' '}
                  <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                    aistudio.google.com/apikey
                  </a>
                  .
                </span>
              </div>
            </>
          )}
        </div>

        <div className="setting-block">
          <h3>Your job</h3>
          <p className="muted small">The AI uses it to decide what counts as productive for you.</p>
          <input
            className="text-input role-input"
            value={roleValue}
            onChange={(e) => setRole(e.target.value)}
            onBlur={() => role !== null && role !== status.role && apply(api.aiSet({ role }), 'Saved.')}
            maxLength={60}
          />
        </div>

        <div className="setting-block privacy">
          <h3>What is sent to Google</h3>
          <ul>
            <li>Names of apps and websites, like "Slack" or "GitHub". Never window titles, page content or file names.</li>
            <li>Minute totals per day and category for the weekly report.</li>
          </ul>
          <p className="muted small">
            On Gemini's free tier, Google may use what you send to improve its products. Your activity history itself stays on this
            computer.
          </p>
        </div>

        {message && <p className={`settings-message ${message.bad ? 'bad' : ''}`}>{message.text}</p>}
        {!isDesktop && !new URLSearchParams(window.location.search).has('screenshot') && (
          <p className="settings-message bad">AI help works in the desktop app only.</p>
        )}
      </section>

      <section className="panel settings-panel">
        <h2>Categories</h2>
        <div className="setting-actions">
          <div>
            <b>Sort everything again with AI</b>
            <p className="muted small">Forgets the AI's answers. Your own choices stay.</p>
          </div>
          <button
            className="btn-soft"
            onClick={async () => {
              await api.aiClear();
              forgetAiCategories();
              setMessage({ text: 'AI categories cleared. They are sorted again when you open Insights.' });
            }}
          >
            Sort again
          </button>
        </div>
        <div className="setting-actions">
          <div>
            <b>Undo my own category changes</b>
            <p className="muted small">Goes back to the built-in rules and the AI for everything.</p>
          </div>
          <button
            className="btn-soft"
            onClick={() => {
              localStorage.removeItem('fn.categories');
              setMessage({ text: 'Your category changes were removed. Reopen Insights to see the result.' });
            }}
          >
            Undo changes
          </button>
        </div>
      </section>
    </div>
  );
}
