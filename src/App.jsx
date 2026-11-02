import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { Navigation } from './components/Navigation';
import { NavigationStatusPanel } from './components/NavigationStatusPanel';
import { ErrorNotification } from './components/ErrorNotification';
import { Dashboard } from './components/Dashboard';
import { IndoorMapViewer } from './components/IndoorMapViewer';
import { AccessibilitySettings } from './components/AccessibilitySettings';
import { CameraVisionPanel } from './components/CameraVisionPanel';
import { AdminPanel } from './components/AdminPanel';
import { UpdateNotificationModal } from './components/UpdateNotificationModal';
import { useAndroidLifecycle } from './utils/useAndroidLifecycle';

function MainApp() {
  const { activeTab, activeUpdateData, setActiveUpdateData } = useApp();
  useAndroidLifecycle();

  return (
    <div className="app-container">
      <Header />
      <Navigation />
      <ErrorNotification />
      <NavigationStatusPanel />
      {activeUpdateData && (
        <UpdateNotificationModal
          updateData={activeUpdateData}
          onClose={() => setActiveUpdateData(null)}
        />
      )}

      <main id="main-content" role="main" tabIndex={-1} style={{ outline: 'none' }}>
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'vision' && (
          <div style={{ maxWidth: '850px', margin: '0 auto', padding: '1rem' }}>
            <CameraVisionPanel />
          </div>
        )}
        {activeTab === 'map' && <IndoorMapViewer />}
        {activeTab === 'settings' && <AccessibilitySettings />}
        {activeTab === 'admin' && <AdminPanel />}
      </main>

      <footer className="app-footer" role="contentinfo">
        <p>
          <strong>Indoor Navigation Prototype for the Visually Impaired</strong> — Phase 1: Project Foundation & Accessible UI
        </p>
        <p>
          Built with React 19, Accessible SVG Floor Plan Models, and Web Speech API. All demo data is for testing and simulation purposes only.
        </p>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainApp />
    </AppProvider>
  );
}
