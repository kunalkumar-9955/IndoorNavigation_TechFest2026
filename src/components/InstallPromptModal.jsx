import React from 'react';
import { Smartphone, Download, X, Shield } from 'lucide-react';

export function InstallPromptModal({ isOpen, onClose, deferredPrompt }) {
  if (!isOpen) return null;

  const handleNativeInstall = async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        console.log(`PWA Install prompt outcome: ${outcome}`);
      } catch (err) {
        console.warn('Install prompt error:', err);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '1rem',
      }}
    >
      <div
        className="section-card"
        style={{
          maxWidth: '560px',
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          backgroundColor: 'var(--bg-surface-elevated)',
          border: '2px solid var(--accent-accessible)',
          borderRadius: 'var(--border-radius-md)',
          padding: '1.5rem',
          position: 'relative',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close mobile installation guide"
          className="btn btn-secondary"
          style={{
            position: 'absolute',
            top: '1rem',
            right: '1rem',
            padding: '0.4rem',
            minHeight: 'auto',
          }}
        >
          <X size={20} aria-hidden="true" />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '1rem' }}>
          <Smartphone size={28} color="var(--accent-accessible)" aria-hidden="true" />
          <h2 id="install-modal-title" style={{ fontSize: '1.25rem', margin: 0 }}>
            Install Mobile App (PWA Guide)
          </h2>
        </div>

        {/* Native 1-Tap Install Button if Supported */}
        {deferredPrompt && (
          <div style={{ marginBottom: '1.25rem' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleNativeInstall}
              style={{ width: '100%', padding: '0.85rem', fontSize: '1rem', justifyContent: 'center' }}
            >
              <Download size={20} aria-hidden="true" style={{ marginRight: '0.5rem' }} />
              <span>Install Directly to Home Screen</span>
            </button>
          </div>
        )}

        {/* Step-by-Step Instructions for Mobile Browsers */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.9rem' }}>
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--accent-accessible)', marginBottom: '0.25rem' }}>
              🤖 Android (Chrome / Edge / Samsung Internet):
            </h3>
            <ol style={{ paddingLeft: '1.25rem', margin: 0, lineHeight: 1.6 }}>
              <li>Open the application in Chrome or your preferred mobile browser.</li>
              <li>Tap the browser menu (three dots <strong>⋮</strong> in the top right).</li>
              <li>Select <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.</li>
              <li>The app will install as a standalone mobile app with high-contrast icons.</li>
            </ol>
          </div>

          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--accent-accessible)', marginBottom: '0.25rem' }}>
              🍎 iOS / iPhone (Safari):
            </h3>
            <ol style={{ paddingLeft: '1.25rem', margin: 0, lineHeight: 1.6 }}>
              <li>Open the application in Safari.</li>
              <li>Tap the <strong>Share</strong> button (square with arrow pointing up).</li>
              <li>Scroll down and tap <strong>"Add to Home Screen"</strong>.</li>
              <li>Tap <strong>"Add"</strong> in the top-right corner.</li>
            </ol>
          </div>

          <div
            style={{
              padding: '0.85rem',
              backgroundColor: 'var(--bg-surface)',
              borderLeft: '4px solid var(--accent-accessible)',
              borderRadius: 'var(--border-radius-sm)',
              fontSize: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, marginBottom: '0.25rem' }}>
              <Shield size={16} color="var(--accent-accessible)" aria-hidden="true" />
              Secure Context & Hardware Permissions:
            </div>
            <p style={{ margin: 0 }}>
              Camera and Microphone APIs require a <strong>Secure Context</strong> (<code>localhost</code> or <code>https://</code>). When testing across a local Wi-Fi network, use port-forwarding (<code>adb reverse tcp:5173 tcp:5173</code>) or a secure tunnel to grant hardware permissions on your phone.
            </p>
          </div>
        </div>

        <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Got It / Close
          </button>
        </div>
      </div>
    </div>
  );
}
