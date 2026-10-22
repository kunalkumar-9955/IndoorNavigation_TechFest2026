import React from 'react';
import { useApp } from '../context/AppContext';
import { Settings, Moon, Sun, Contrast, Type, RotateCcw, Languages } from 'lucide-react';

export function AccessibilitySettings() {
  const {
    theme,
    setTheme,
    fontSize,
    setFontSize,
    reducedMotion,
    setReducedMotion,
    preferAccessible,
    setPreferAccessible,
    voiceRate,
    setVoiceRate,
    voiceVolume,
    setVoiceVolume,
    language,
    setLanguage,
    announceVoice,
    notify,
  } = useApp();

  const handleLanguageChange = (newLang) => {
    setLanguage(newLang);
    const msg = newLang === 'hi' ? 'भाषा बदलकर हिंदी कर दी गई है।' : 'Language changed to English.';
    announceVoice(msg);
    notify(msg, 'success');
  };

  const handleThemeChange = (newTheme) => {
    setTheme(newTheme);
    announceVoice(`Theme changed to ${newTheme} mode.`);
    notify(`Theme changed to ${newTheme} mode.`, 'success');
  };

  const handleFontSizeChange = (newSize) => {
    setFontSize(newSize);
    announceVoice(`Text size set to ${newSize}.`);
    notify(`Text size set to ${newSize}.`, 'success');
  };

  const handleMotionChange = (e) => {
    const checked = e.target.checked;
    setReducedMotion(checked);
    announceVoice(`Reduced motion is now ${checked ? 'enabled' : 'disabled'}.`);
  };

  const handleAccessibleRoutingChange = (e) => {
    const checked = e.target.checked;
    setPreferAccessible(checked);
    announceVoice(
      `Step-free wheelchair accessible routing preference is now ${checked ? 'active' : 'inactive'}.`
    );
  };

  const handleResetDefaults = () => {
    setTheme('dark');
    setFontSize('normal');
    setReducedMotion(false);
    setPreferAccessible(false);
    setVoiceRate(1.0);
    setVoiceVolume(1.0);
    setLanguage('en');
    announceVoice('Accessibility settings reset to default.');
    notify('Accessibility settings reset to defaults.', 'info');
  };

  return (
    <section className="section-card" aria-labelledby="settings-heading">
      <div className="section-header">
        <h2 id="settings-heading">
          <Settings size={22} aria-hidden="true" />
          Accessibility & Navigation Preferences
        </h2>
        <span className="phase-notice-badge">Preferences Auto-Persist</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {/* 1. Theme Selection */}
        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: '0.5rem' }}>
            Visual Color Theme (WCAG AAA Contrast Compliant):
          </legend>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
            <button
              type="button"
              className={`btn ${theme === 'dark' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleThemeChange('dark')}
              aria-pressed={theme === 'dark'}
            >
              <Moon size={18} aria-hidden="true" />
              <span>Dark Theme</span>
            </button>
            <button
              type="button"
              className={`btn ${theme === 'light' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleThemeChange('light')}
              aria-pressed={theme === 'light'}
            >
              <Sun size={18} aria-hidden="true" />
              <span>Light Theme</span>
            </button>
            <button
              type="button"
              className={`btn ${theme === 'high-contrast' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleThemeChange('high-contrast')}
              aria-pressed={theme === 'high-contrast'}
            >
              <Contrast size={18} aria-hidden="true" />
              <span>High Contrast (Yellow)</span>
            </button>
          </div>
          <small style={{ color: 'var(--text-muted)', display: 'block', marginTop: '0.35rem' }}>
            High-contrast theme uses pure black and vibrant yellow borders tailored for low-vision navigation.
          </small>
        </fieldset>

        {/* 2. Text Sizing Scale */}
        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: '0.5rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <Type size={18} aria-hidden="true" />
              Display Font Size:
            </span>
          </legend>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem' }}>
            <button
              type="button"
              className={`btn ${fontSize === 'normal' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleFontSizeChange('normal')}
              aria-pressed={fontSize === 'normal'}
            >
              Standard (100%)
            </button>
            <button
              type="button"
              className={`btn ${fontSize === 'large' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleFontSizeChange('large')}
              aria-pressed={fontSize === 'large'}
            >
              Large (120%)
            </button>
            <button
              type="button"
              className={`btn ${fontSize === 'xlarge' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleFontSizeChange('xlarge')}
              aria-pressed={fontSize === 'xlarge'}
            >
              Extra Large (140%)
            </button>
          </div>
        </fieldset>

        {/* 3. Reduced Motion Switch */}
        <div className="setting-row">
          <div className="setting-info">
            <label htmlFor="reduced-motion-toggle" className="setting-title" style={{ cursor: 'pointer' }}>
              Reduced Motion Animations
            </label>
            <span className="setting-desc">
              Disables non-essential movement, pulses, and transitions to reduce vestibular discomfort.
            </span>
          </div>
          <input
            id="reduced-motion-toggle"
            type="checkbox"
            checked={reducedMotion}
            onChange={handleMotionChange}
            style={{ width: '24px', height: '24px', cursor: 'pointer' }}
            aria-label="Toggle reduced motion animations"
          />
        </div>

        {/* 4. Wheelchair Accessible Routing Preference */}
        <div className="setting-row">
          <div className="setting-info">
            <label htmlFor="prefer-accessible-toggle" className="setting-title" style={{ cursor: 'pointer' }}>
              Prioritize Step-Free Wheelchair Routing
            </label>
            <span className="setting-desc">
              Excludes stairs and steep steps from route calculation, enforcing elevator and ramp transit.
            </span>
          </div>
          <input
            id="prefer-accessible-toggle"
            type="checkbox"
            checked={preferAccessible}
            onChange={handleAccessibleRoutingChange}
            style={{ width: '24px', height: '24px', cursor: 'pointer' }}
            aria-label="Toggle wheelchair accessible step-free route preference"
          />
        </div>

        {/* 5. Speech Speed & Volume Preferences */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
          <div>
            <label htmlFor="settings-voice-rate">
              Speech Synthesis Speed: <strong>{voiceRate}x</strong>
            </label>
            <input
              id="settings-voice-rate"
              type="range"
              min="0.7"
              max="1.6"
              step="0.1"
              value={voiceRate}
              onChange={(e) => setVoiceRate(parseFloat(e.target.value))}
              style={{ width: '100%', height: '36px' }}
            />
          </div>
          <div>
            <label htmlFor="settings-voice-volume">
              Speech Announcement Volume: <strong>{Math.round(voiceVolume * 100)}%</strong>
            </label>
            <input
              id="settings-voice-volume"
              type="range"
              min="0.1"
              max="1.0"
              step="0.1"
              value={voiceVolume}
              onChange={(e) => setVoiceVolume(parseFloat(e.target.value))}
              style={{ width: '100%', height: '36px' }}
            />
          </div>
        </div>

        {/* 6. Language Selection */}
        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: '0.5rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <Languages size={18} aria-hidden="true" />
              Application Language / भाषा:
            </span>
          </legend>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
            <button
              type="button"
              className={`btn ${language === 'en' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleLanguageChange('en')}
              aria-pressed={language === 'en'}
            >
              <span>English (Default)</span>
            </button>
            <button
              type="button"
              className={`btn ${language === 'hi' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleLanguageChange('hi')}
              aria-pressed={language === 'hi'}
            >
              <span>हिंदी (Hindi)</span>
            </button>
          </div>
        </fieldset>

        {/* Reset Button */}
        <div style={{ marginTop: '0.5rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleResetDefaults}
            aria-label="Reset all accessibility settings to standard defaults"
          >
            <RotateCcw size={18} aria-hidden="true" />
            <span>Reset Accessibility Defaults</span>
          </button>
        </div>
      </div>
    </section>
  );
}
