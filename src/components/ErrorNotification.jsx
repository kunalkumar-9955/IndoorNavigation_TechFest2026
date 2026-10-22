import React from 'react';
import { useApp } from '../context/AppContext';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export function ErrorNotification() {
  const { notification, clearNotification } = useApp();

  if (!notification) return null;

  const { type, message } = notification;

  const icons = {
    info: Info,
    success: CheckCircle2,
    warning: AlertTriangle,
    error: AlertCircle,
  };

  const Icon = icons[type] || Info;
  const isAssertive = type === 'error' || type === 'warning';

  return (
    <div
      role={isAssertive ? 'alert' : 'status'}
      aria-live={isAssertive ? 'assertive' : 'polite'}
      className={`notification-banner ${type}`}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
        <Icon size={22} aria-hidden="true" style={{ flexShrink: 0 }} />
        <span>{message}</span>
      </div>
      <button
        type="button"
        className="btn-dismiss"
        onClick={clearNotification}
        aria-label="Dismiss notification"
      >
        <X size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
