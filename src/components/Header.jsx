import React from 'react';
import { useApp } from '../context/AppContext';
import { Compass, Volume2, Moon, Sun, Contrast, Wifi, WifiOff, Languages } from 'lucide-react';

export function Header() {
  const {
    theme,
    setTheme,
    announceVoice,
    language,
    setLanguage,
    isOnline,
    t,
    audioEngineStatus,
    activateAndTestAudio,
  } = useApp();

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

          {/* Truthful Voice Audio Status & Activation */}
          <button
            type="button"
            className="btn btn-secondary header-btn"
            onClick={activateAndTestAudio}
            aria-label={`Audio status: ${audioEngineStatus}. Activate to test speech output.`}
            title="Activate and test voice guidance audio"
            style={{
              borderColor:
                audioEngineStatus === 'speaking'
                  ? 'var(--accent-primary)'
                  : audioEngineStatus === 'ready'
                  ? 'var(--accent-accessible)'
                  : audioEngineStatus === 'failed'
                  ? 'var(--accent-danger)'
                  : undefined,
            }}
          >
            <Volume2 size={18} aria-hidden="true" />
            <span>
              {audioEngineStatus === 'speaking'
                ? language === 'hi'
                  ? 'बोल रहा है...'
                  : 'Speaking...'
                : audioEngineStatus === 'ready'
                ? t('voiceStatusReady')
                : audioEngineStatus === 'failed'
                ? t('voiceStatusUnavailable')
                : language === 'hi'
                ? 'आवाज चालू करें'
                : 'Activate Audio'}
            </span>
          </button>
        </div>
      </header>
    </>
  );
}
