import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { Compass, Volume2, Moon, Sun, Contrast, Wifi, WifiOff, Languages, Smartphone } from 'lucide-react';
import { InstallPromptModal } from './InstallPromptModal';

export function Header() {
  const {
    theme,
    setTheme,
    capabilities,
    announceVoice,
    language,
    setLanguage,
    isOnline,
    t,
  } = useApp();

  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const cycleTheme = () => {
    let nextTheme = 'dark';
    if (theme === 'dark') nextTheme = 'light';
    else if (theme === 'light') nextTheme = 'high-contrast';
    else nextTheme = 'dark';

    setTheme(nextTheme);
    announceVoice(`Switched theme to ${nextTheme}`);
  };

  const toggleLanguage = () => {
    const nextLang = language === 'en' ? 'hi' : 'en';
    setLanguage(nextLang);
    const msg = nextLang === 'hi' ? 'भाषा बदलकर हिंदी कर दी गई है।' : 'Language switched to English.';
    announceVoice(msg);
  };

  return (
    <>
      <a href="#main-content" className="skip-link">
        {t('skipLink')}
      </a>
      <header className="app-header" role="banner">
        <div className="header-brand">
          <Compass className="header-icon" aria-hidden="true" />
          <div className="header-title-block">
            <h1>{t('appTitle')}</h1>
            <span className="header-badge" role="note">
              {t('phaseBadge')}
            </span>
          </div>
        </div>

        <div className="header-controls">
          {/* Online / Offline Status Badge */}
          <div
            aria-live="polite"
            aria-label={`Network status: ${isOnline ? t('onlineStatus') : t('offlineStatus')}`}
            className="btn btn-secondary header-btn"
            style={{
              padding: '0.4rem 0.65rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.82rem',
              cursor: 'default',
              borderColor: isOnline ? 'var(--accent-accessible)' : 'var(--accent-warning)',
              color: isOnline ? 'var(--accent-accessible)' : 'var(--accent-warning)',
            }}
            title={isOnline ? 'Online mode active' : 'Offline mode active (Local shell cache)'}
          >
            {isOnline ? <Wifi size={16} aria-hidden="true" /> : <WifiOff size={16} aria-hidden="true" />}
            <span>{isOnline ? t('onlineStatus') : t('offlineStatus')}</span>
          </div>

          {/* Language Switcher */}
          <button
            type="button"
            className="btn btn-secondary header-btn"
            onClick={toggleLanguage}
            aria-label={`Current language is ${language === 'en' ? 'English' : 'Hindi'}. Activate to switch.`}
            title="Switch Language / भाषा बदलें"
          >
            <Languages size={18} aria-hidden="true" />
            <span>{language === 'en' ? 'EN (English)' : 'HI (हिंदी)'}</span>
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            className="btn btn-secondary header-btn"
            onClick={cycleTheme}
            aria-label={`Current theme is ${theme}. Activate to switch theme.`}
            title="Toggle theme (Dark, Light, High-Contrast)"
          >
            {theme === 'dark' && <Moon size={18} aria-hidden="true" />}
            {theme === 'light' && <Sun size={18} aria-hidden="true" />}
            {theme === 'high-contrast' && <Contrast size={18} aria-hidden="true" />}
            <span>
              {theme === 'dark' ? t('themeDark') : theme === 'light' ? t('themeLight') : t('themeHighContrast')}
            </span>
          </button>

          {/* Install Mobile PWA Button */}
          <button
            type="button"
            className="btn btn-secondary header-btn"
            onClick={() => setIsInstallModalOpen(true)}
            aria-label={t('installAppAria')}
            title="Install Mobile App (PWA)"
          >
            <Smartphone size={18} aria-hidden="true" />
            <span>{t('installApp')}</span>
          </button>

          {/* Voice Capability Status */}
          <button
            type="button"
            className="btn btn-secondary header-btn"
            onClick={() =>
              announceVoice(
                language === 'hi'
                  ? 'ब्राउज़र स्पीच सिंथेसिस का उपयोग करके आवाज मार्गदर्शन चालू है।'
                  : 'Voice guidance is operational using browser speech synthesis.'
              )
            }
            aria-label="Test screen voice announcement"
            title="Test voice announcement"
          >
            <Volume2 size={18} aria-hidden="true" />
            <span>{capabilities.speechSynthesis ? t('voiceStatusReady') : t('voiceStatusUnavailable')}</span>
          </button>
        </div>
      </header>

      <InstallPromptModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
        deferredPrompt={deferredPrompt}
      />
    </>
  );
}
