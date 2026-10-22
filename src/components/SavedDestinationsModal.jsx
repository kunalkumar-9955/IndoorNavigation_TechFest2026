import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  getSavedDestinations,
  saveDestination,
  deleteSavedDestination,
} from '../utils/savedDestinations';
import { Star, Trash2, Navigation, Plus, X } from 'lucide-react';
import { triggerHapticFeedback, HAPTIC_PATTERNS } from '../utils/browserCapabilities';

export function SavedDestinationsModal({ isOpen, onClose }) {
  const {
    language,
    destinationLocation,
    setDestinationLocationId,
    startNavigation,
    setActiveCameraUser,
    announceVoice,
  } = useApp();

  const [savedList, setSavedList] = useState([]);
  const [customNickname, setCustomNickname] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState(null);

  const isHi = language === 'hi';

  const refreshList = () => {
    setSavedList(getSavedDestinations());
  };

  useEffect(() => {
    if (isOpen) {
      refreshList();
      setFeedbackMsg(null);
      setCustomNickname('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSelect = (item) => {
    triggerHapticFeedback(HAPTIC_PATTERNS.TAP);
    setDestinationLocationId(item.locationId);
    if (setActiveCameraUser) setActiveCameraUser('vision');
    startNavigation();
    announceVoice(
      isHi
        ? `सहेजा गया गंतव्य चुना गया: ${item.nickname || item.name}। नेविगेशन और कैमरा विज़न शुरू हो रहे हैं।`
        : `Selected saved destination: ${item.nickname || item.name}. Starting guidance and camera vision.`
    );
    onClose();
  };

  const handleDelete = (id, name) => {
    triggerHapticFeedback(HAPTIC_PATTERNS.TAP);
    deleteSavedDestination(id);
    refreshList();
    const msg = isHi ? `"${name}" हटा दिया गया।` : `Removed "${name}" from saved destinations.`;
    setFeedbackMsg(msg);
    announceVoice(msg);
  };

  const handleSaveCurrent = (e) => {
    e.preventDefault();
    if (!destinationLocation) return;
    const res = saveDestination(destinationLocation, customNickname.trim());
    if (res.success) {
      triggerHapticFeedback(HAPTIC_PATTERNS.STEP);
      refreshList();
      setCustomNickname('');
      const msg = isHi
        ? `${destinationLocation.label} को सहेजा गया।`
        : `Saved ${destinationLocation.label} to your bookmarks.`;
      setFeedbackMsg(msg);
      announceVoice(msg);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-destinations-title"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
    >
      <div
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: '520px',
          maxHeight: '85vh',
          overflowY: 'auto',
          backgroundColor: 'var(--bg-surface-elevated)',
          border: '2px solid var(--border-prominent)',
          borderRadius: 'var(--border-radius-lg)',
          padding: '1.5rem',
          boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <Star size={24} color="var(--accent-warning)" fill="var(--accent-warning)" aria-hidden="true" />
            <h2 id="saved-destinations-title" style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>
              {isHi ? 'सहेजे गए गंतव्य' : 'Saved Destinations'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary"
            style={{ minHeight: '40px', minWidth: '40px', padding: '0.35rem', borderRadius: '50%' }}
            aria-label={isHi ? 'बंद करें' : 'Close saved destinations dialog'}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Feedback Alert */}
        {feedbackMsg && (
          <div
            role="status"
            aria-live="polite"
            style={{
              padding: '0.65rem 0.85rem',
              borderRadius: 'var(--border-radius-sm)',
              backgroundColor: 'var(--accent-info-bg)',
              color: 'var(--primary)',
              fontSize: '0.88rem',
              marginBottom: '1rem',
              fontWeight: 600,
            }}
          >
            {feedbackMsg}
          </div>
        )}

        {/* Save Current Destination Row */}
        {destinationLocation && (
          <form
            onSubmit={handleSaveCurrent}
            style={{
              padding: '0.85rem',
              borderRadius: 'var(--border-radius-md)',
              backgroundColor: 'var(--bg-surface)',
              border: '1px dashed var(--border-prominent)',
              marginBottom: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
            }}
          >
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
              {isHi ? 'वर्तमान चयनित गंतव्य सहेजें:' : 'Bookmark Current Selection:'}
            </div>
            <div style={{ fontSize: '0.95rem', fontWeight: 800 }}>
              {destinationLocation.label || destinationLocation.name}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
              <input
                type="text"
                className="accessible-input"
                placeholder={isHi ? 'वैकल्पिक उपनाम (जैसे "लैब")' : 'Optional nickname (e.g. "My Lab")'}
                value={customNickname}
                onChange={(e) => setCustomNickname(e.target.value)}
                style={{ flex: 1, padding: '0.45rem 0.75rem', fontSize: '0.88rem' }}
                aria-label={isHi ? 'गंतव्य उपनाम' : 'Destination nickname'}
              />
              <button
                type="submit"
                className="btn btn-primary"
                style={{ fontSize: '0.85rem', padding: '0.45rem 0.85rem', whiteSpace: 'nowrap' }}
              >
                <Plus size={16} aria-hidden="true" style={{ marginRight: '0.25rem' }} />
                <span>{isHi ? 'सहेजें' : 'Save'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Saved List */}
        <div>
          <span style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', fontWeight: 800 }}>
            {isHi ? 'सहेजी गई सूची' : 'Your Bookmarks'} ({savedList.length})
          </span>

          {savedList.length === 0 ? (
            <p style={{ fontStyle: 'italic', color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.75rem' }}>
              {isHi ? 'कोई सहेजा गया गंतव्य नहीं है।' : 'No saved destinations yet.'}
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.65rem' }}>
              {savedList.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.75rem 1rem',
                    borderRadius: 'var(--border-radius-md)',
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    gap: '0.75rem',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                      {item.nickname || item.name}
                    </div>
                    {item.nickname && item.nickname !== item.name && (
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.name}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleSelect(item)}
                      style={{ fontSize: '0.85rem', padding: '0.45rem 0.85rem', minHeight: '38px' }}
                      aria-label={`${isHi ? 'यहाँ नेविगेट करें:' : 'Navigate to'} ${item.nickname || item.name}`}
                    >
                      <Navigation size={16} aria-hidden="true" style={{ marginRight: '0.35rem' }} />
                      <span>{isHi ? 'शुरू करें' : 'Go'}</span>
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleDelete(item.id, item.nickname || item.name)}
                      style={{ minHeight: '38px', minWidth: '38px', padding: '0.45rem', color: 'var(--accent-danger)' }}
                      aria-label={`${isHi ? 'हटाएं:' : 'Delete bookmark'} ${item.nickname || item.name}`}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
