import React from 'react';
import { useApp } from '../context/AppContext';
import { LayoutDashboard, Map, Settings, Eye, ShieldCheck } from 'lucide-react';

export function Navigation() {
  const { activeTab, setActiveTab, announceVoice, language } = useApp();

  const tabs = [
    {
      id: 'dashboard',
      label: language === 'hi' ? 'डैशबोर्ड' : 'Dashboard',
      fullLabel: language === 'hi' ? 'डैशबोर्ड (Dashboard)' : 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      id: 'vision',
      label: language === 'hi' ? 'कैमरा विज़न' : 'Camera Vision',
      fullLabel: language === 'hi' ? 'कैमरा विज़न (Camera Vision)' : 'AI Camera Vision',
      icon: Eye,
    },
    {
      id: 'map',
      label: language === 'hi' ? 'इनडोर मैप' : 'Indoor Map',
      fullLabel: language === 'hi' ? 'इनडोर मैप (Indoor Map)' : 'Indoor Map Viewer',
      icon: Map,
    },
    {
      id: 'settings',
      label: language === 'hi' ? 'सेटिंग्स' : 'Accessibility Settings',
      fullLabel: language === 'hi' ? 'सेटिंग्स (Accessibility Settings)' : 'Accessibility Settings',
      icon: Settings,
    },
    {
      id: 'admin',
      label: language === 'hi' ? 'एडमिन' : 'Release Admin',
      fullLabel: language === 'hi' ? 'रिलीज़ एडमिन (Release Admin Portal)' : 'Release Admin Portal',
      icon: ShieldCheck,
    },
  ];

  const handleTabChange = (tabId, label) => {
    setActiveTab(tabId);
    announceVoice(language === 'hi' ? `${label} पर पहुंचे` : `Navigated to ${label}`);
  };

  return (
    <nav className="accessible-nav" aria-label="Main application tabs" role="tablist">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            role="tab"
            id={`tab-${tab.id}`}
            aria-controls={`panel-${tab.id}`}
            aria-selected={isActive}
            aria-label={tab.fullLabel}
            tabIndex={isActive ? 0 : -1}
            className={`nav-tab ${isActive ? 'active' : ''}`}
            onClick={() => handleTabChange(tab.id, tab.label)}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
