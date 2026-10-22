import React from 'react';
import { useApp } from '../context/AppContext';
import { History, Volume2, ShieldAlert, Navigation, Sparkles } from 'lucide-react';

export function RecentAnnouncementsLog() {
  const { announcementHistory, announceVoice, language } = useApp();

  const handleReplay = (text) => {
    announceVoice(text, true);
  };

  const getCategoryBadge = (category) => {
    switch (category) {
      case 'safety':
        return {
          label: language === 'hi' ? 'सुरक्षा अलर्ट' : 'Safety Alert',
          color: 'var(--accent-danger)',
          bg: 'var(--accent-danger-bg)',
          icon: ShieldAlert,
        };
      case 'guidance':
        return {
          label: language === 'hi' ? 'मार्ग निर्देश' : 'Navigation',
          color: 'var(--primary)',
          bg: 'var(--accent-info-bg)',
          icon: Navigation,
        };
      case 'system':
      default:
        return {
          label: language === 'hi' ? 'सिस्टम' : 'System',
          color: 'var(--accent-accessible)',
          bg: 'var(--accent-accessible-bg)',
          icon: Sparkles,
        };
    }
  };

  return (
    <section
      className="section-card glass-panel"
      aria-label="Recent Spoken Announcements and Audio Log"
      role="region"
      style={{
        borderRadius: 'var(--border-radius-lg)',
        padding: '1.25rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '1rem',
          borderBottom: '1px solid var(--border-subtle)',
          paddingBottom: '0.65rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <div
            style={{
              padding: '0.45rem',
              borderRadius: 'var(--border-radius-sm)',
              background: 'rgba(56, 189, 248, 0.15)',
              color: 'var(--primary)',
              display: 'flex',
            }}
          >
            <History size={20} aria-hidden="true" />
          </div>
          <div>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
              {language === 'hi' ? 'हाल की बोली गई घोषणाएं' : 'Spoken Announcements Log'}
            </h2>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {language === 'hi' ? 'सुनी गई चेतावनियों को दोबारा सुनें' : 'Replay audio alerts & turn directions'}
            </span>
          </div>
        </div>

        <span
          style={{
            fontSize: '0.75rem',
            padding: '0.2rem 0.55rem',
            borderRadius: '12px',
            background: 'var(--bg-surface-elevated)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-muted)',
            fontWeight: 700,
          }}
        >
          {announcementHistory?.length || 0} {language === 'hi' ? 'रिकॉर्ड' : 'Events'}
        </span>
      </div>

      {(!announcementHistory || announcementHistory.length === 0) ? (
        <p style={{ fontStyle: 'italic', color: 'var(--text-muted)', fontSize: '0.9rem', margin: 0 }}>
          {language === 'hi' ? 'अभी कोई ऑडियो घोषणा नहीं हुई है।' : 'No announcements recorded yet.'}
        </p>
      ) : (
        <div
          style={{
            padding: 0,
            margin: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
            maxHeight: '260px',
            overflowY: 'auto',
          }}
          role="feed"
          aria-label="Recent announcements feed"
        >
          {announcementHistory.slice(0, 8).map((item) => {
            const badge = getCategoryBadge(item.category);
            const BadgeIcon = badge.icon;
            return (
              <div
                key={item.id}
                role="article"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  padding: '0.65rem 0.85rem',
                  borderRadius: 'var(--border-radius-md)',
                  backgroundColor: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-subtle)',
                  transition: 'background 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '0.15rem 0.45rem',
                        borderRadius: '4px',
                        background: badge.bg,
                        color: badge.color,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                      }}
                    >
                      <BadgeIcon size={12} aria-hidden="true" />
                      {badge.label}
                    </span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {item.time}
                    </span>
                  </div>

                  <span
                    style={{
                      fontSize: '0.88rem',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      lineHeight: 1.4,
                    }}
                  >
                    {item.text}
                  </span>
                </div>

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleReplay(item.text)}
                  style={{
                    padding: '0.45rem 0.75rem',
                    minHeight: '38px',
                    fontSize: '0.8rem',
                    flexShrink: 0,
                    borderRadius: 'var(--border-radius-sm)',
                    borderColor: 'var(--primary)',
                    color: 'var(--primary)',
                  }}
                  aria-label={`Replay announcement: ${item.text}`}
                  title="Replay this announcement aloud"
                >
                  <Volume2 size={16} aria-hidden="true" />
                  <span style={{ display: 'none' }}>Replay</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
