import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Lock,
  LogOut,
  Upload,
  RefreshCw,
  AlertTriangle,
  FileText,
  History,
  Cloud,
  HardDrive,
  Copy,
  Cpu,
  Volume2,
  Eye,
  Wrench,
  QrCode,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { adminService } from '../services/adminService';
import { AdminCheckpointManager } from './AdminCheckpointManager';

export function AdminPanel() {
  const {
    routingAlgorithm,
    setRoutingAlgorithm,
    audioEngineStatus,
    activateAndTestAudio,
    originalStartLocation,
    destinationLocation,
    navMode,
  } = useApp();
  const [isAuthenticated, setIsAuthenticated] = useState(adminService.isAuthenticated());
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // Dashboard Data
  const [statusData, setStatusData] = useState(null);
  const [releases, setReleases] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'upload' | 'history' | 'audit'

  // Form State
  const [apkFile, setApkFile] = useState(null);
  const [versionName, setVersionName] = useState('1.1.0');
  const [versionCode, setVersionCode] = useState(2);
  const [releaseChannel, setReleaseChannel] = useState('stable');
  const [minSupportedVersionCode, setMinSupportedVersionCode] = useState(1);
  const [isMandatory, setIsMandatory] = useState(false);
  const [publishImmediately, setPublishImmediately] = useState(true);
  const [changelog, setChangelog] = useState('Improved voice instructions and obstacle alerts.');
  const [formFeedback, setFormFeedback] = useState(null);

  // Copied checksum feedback
  const [copiedSha, setCopiedSha] = useState(null);

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [statusRes, releasesRes, auditRes] = await Promise.all([
        adminService.getStatus().catch(() => null),
        adminService.getReleases().catch(() => ({ releases: [] })),
        adminService.getAuditLogs().catch(() => ({ logs: [] })),
      ]);

      if (statusRes) setStatusData(statusRes);
      if (releasesRes?.releases) {
        setReleases(releasesRes.releases);
        const highestVersionCode = releasesRes.releases.reduce(
          (highest, release) => String(release.id).startsWith('test_')
            ? highest
            : Math.max(highest, Number(release.versionCode) || 0),
          0
        );
        setVersionCode((current) => Math.max(Number(current), highestVersionCode + 1));
      }
      if (auditRes?.logs) setAuditLogs(auditRes.logs);
    } catch (err) {
      console.warn('Dashboard data fetch error:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      loadDashboardData();
    }
  }, [isAuthenticated, loadDashboardData]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoading(true);
    try {
      await adminService.login(username, password);
      setIsAuthenticated(true);
    } catch (err) {
      setLoginError(err.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    adminService.logout();
    setIsAuthenticated(false);
    setStatusData(null);
    setReleases([]);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!apkFile) {
      setFormFeedback({ type: 'error', message: 'Please select an .apk binary to upload.' });
      return;
    }

    setFormFeedback(null);
    setIsLoading(true);

    try {
      const formData = new FormData();
      formData.append('apk', apkFile);
      formData.append('applicationId', 'com.kunal.microsofttechfest2026');
      formData.append('versionName', versionName);
      formData.append('versionCode', versionCode);
      formData.append('releaseChannel', releaseChannel);
      formData.append('minSupportedVersionCode', minSupportedVersionCode);
      formData.append('isMandatory', isMandatory);
      formData.append('publishImmediately', publishImmediately);
      formData.append('changelog', changelog);

      const res = await adminService.uploadRelease(formData);
      setFormFeedback({
        type: 'success',
        message: res.message || 'Release successfully processed!',
      });
      setApkFile(null);
      // Increment suggestion for next release
      setVersionCode((prev) => Number(prev) + 1);
      await loadDashboardData();
      setActiveTab('overview');
    } catch (err) {
      setFormFeedback({ type: 'error', message: err.message || 'Release upload failed.' });
    } finally {
      setIsLoading(false);
    }
  };

  const handlePublish = async (id) => {
    try {
      await adminService.publishRelease(id);
      await loadDashboardData();
    } catch (err) {
      alert(`Publishing failed: ${err.message}`);
    }
  };

  const handleRollback = async (id, versionName) => {
    const reason = window.prompt(`Enter reason for rolling back Release ${versionName}:`, 'Discovered critical regression');
    if (!reason) return;

    try {
      const result = await adminService.rollbackRelease(id, reason);
      setVersionName(result.suggestedVersionName);
      setVersionCode(result.nextVersionCode);
      setReleaseChannel(result.rollbackSource.releaseChannel);
      setChangelog(`Rollback build from ${result.rollbackSource.versionName}.\n${reason}`);
      setFormFeedback({ type: 'success', message: result.message });
      setActiveTab('upload');
      await loadDashboardData();
    } catch (err) {
      setFormFeedback({ type: 'error', message: err.message || 'Rollback request failed.' });
    }
  };

  const copyToClipboard = (text) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedSha(text);
      setTimeout(() => setCopiedSha(null), 2000);
    }
  };

  const activeRelease = releases.find((r) => r.status === 'published');

  // --- 1. LOGIN SCREEN ---
  if (!isAuthenticated) {
    return (
      <div style={{ maxWidth: '480px', margin: '2rem auto', padding: '1.5rem' }}>
        <div className="card" style={{ padding: '2rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <div style={{ display: 'inline-flex', padding: '0.75rem', borderRadius: '50%', background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', marginBottom: '0.75rem' }}>
              <Lock size={32} />
            </div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>Release Admin Portal</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
              Secure server-side release management & Dropbox distribution
            </p>
          </div>

          {loginError && (
            <div role="alert" style={{ padding: '0.75rem 1rem', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid #ef4444', borderRadius: '8px', color: '#f87171', fontSize: '0.9rem', marginBottom: '1rem' }}>
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div>
              <label htmlFor="admin-username" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                Admin Username
              </label>
              <input
                id="admin-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
              />
            </div>

            <div>
              <label htmlFor="admin-password" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                Admin Password
              </label>
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="btn btn-primary"
              style={{ width: '100%', padding: '0.75rem', marginTop: '0.5rem', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem' }}
            >
              {isLoading ? <RefreshCw className="animate-spin" size={18} /> : <ShieldCheck size={18} />}
              Authenticate & Enter Portal
            </button>
          </form>

        </div>
      </div>
    );
  }

  // --- 2. AUTHENTICATED DASHBOARD ---
  const dropboxConfig = statusData?.dropbox;

  return (
    <div style={{ maxWidth: '1080px', margin: '1rem auto', padding: '0 1rem 3rem' }}>
      {/* Header bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border-color)' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldCheck size={28} style={{ color: '#3b82f6' }} />
            Release Management & Admin Portal
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
            Microsoft TechFest 2026 · Android APK Distribution & Integrity Controller
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            onClick={loadDashboardData}
            disabled={isLoading}
            className="btn btn-secondary"
            title="Refresh status"
            style={{ padding: '0.5rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button
            onClick={handleLogout}
            className="btn btn-danger"
            style={{ padding: '0.5rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </div>

      {/* Storage Diagnostic Banner */}
      <div
        role="status"
        style={{
          padding: '1rem 1.25rem',
          borderRadius: '8px',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '0.75rem',
          background: dropboxConfig?.configured ? 'rgba(34, 197, 94, 0.1)' : 'rgba(234, 179, 8, 0.1)',
          border: `1px solid ${dropboxConfig?.configured ? '#22c55e' : '#eab308'}`,
          color: dropboxConfig?.configured ? '#4ade80' : '#facc15',
        }}
      >
        {dropboxConfig?.configured ? <Cloud size={24} /> : <HardDrive size={24} />}
        <div style={{ flex: 1, fontSize: '0.9rem' }}>
          <div style={{ fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            Storage Mode: {dropboxConfig?.configured ? 'Dropbox Cloud API (Live & Configured)' : 'Local Storage Staging (Mock Mode)'}
          </div>
          <div style={{ marginTop: '0.25rem', color: 'var(--text-primary)' }}>
            {dropboxConfig?.message || 'Server-side storage provider active.'}
          </div>
          {!dropboxConfig?.configured && (
            <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              To enable direct Dropbox distribution, set <code>DROPBOX_APP_KEY</code>, <code>DROPBOX_APP_SECRET</code>, and <code>DROPBOX_REFRESH_TOKEN</code> in your server <code>.env</code> file.
            </div>
          )}
        </div>
      </div>

      {/* Navigation tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
        <button
          onClick={() => setActiveTab('overview')}
          className={`btn ${activeTab === 'overview' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ padding: '0.5rem 1rem' }}
        >
          Active Release
        </button>
        <button
          onClick={() => setActiveTab('upload')}
          className={`btn ${activeTab === 'upload' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ padding: '0.5rem 1rem' }}
        >
          Publish New APK
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`btn ${activeTab === 'history' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ padding: '0.5rem 1rem' }}
        >
          Release History ({releases.length})
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          className={`btn ${activeTab === 'audit' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ padding: '0.5rem 1rem' }}
        >
          Audit Log ({auditLogs.length})
        </button>
        <button
          onClick={() => setActiveTab('diagnostics')}
          className={`btn ${activeTab === 'diagnostics' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ padding: '0.5rem 1rem' }}
        >
          Developer & Diagnostics
        </button>
        <button
          onClick={() => setActiveTab('checkpoints')}
          className={`btn ${activeTab === 'checkpoints' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ padding: '0.5rem 1rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
        >
          <QrCode size={16} />
          QR Checkpoints & Print Cards
        </button>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div>
          {activeRelease ? (
            <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem', borderLeft: '4px solid #22c55e' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
                <div>
                  <span style={{ display: 'inline-block', padding: '0.2rem 0.6rem', borderRadius: '4px', background: '#22c55e', color: '#000', fontSize: '0.75rem', fontWeight: 'bold', textTransform: 'uppercase' }}>
                    Published · Channel: {activeRelease.releaseChannel}
                  </span>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: '0.5rem 0 0.2rem' }}>
                    Version {activeRelease.versionName} <span style={{ color: 'var(--text-muted)', fontSize: '1rem', fontWeight: 'normal' }}>(Code: {activeRelease.versionCode})</span>
                  </h2>
                </div>

                <a
                  href={activeRelease.downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-primary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1.25rem' }}
                >
                  <Upload size={18} />
                  Download Active APK ({Math.round(activeRelease.fileSize / 1024 / 1024 * 10) / 10} MB)
                </a>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '1.25rem', padding: '1rem', background: 'var(--bg-secondary)', borderRadius: '6px' }}>
                <div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>SHA-256 Checksum:</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem' }}>
                    <code style={{ fontSize: '0.8rem', wordBreak: 'break-all' }}>{activeRelease.sha256}</code>
                    <button
                      onClick={() => copyToClipboard(activeRelease.sha256)}
                      className="btn btn-secondary"
                      style={{ padding: '0.2rem 0.4rem', fontSize: '0.75rem' }}
                      title="Copy SHA-256"
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                  {copiedSha && <span style={{ fontSize: '0.75rem', color: '#22c55e' }}>Copied!</span>}
                </div>

                <div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Storage Provider:</span>
                  <div style={{ fontWeight: 'bold', marginTop: '0.25rem' }}>
                    {activeRelease.storageProvider === 'dropbox_cloud' ? 'Dropbox Cloud' : 'Local Staging (Mock)'}
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Mandatory Update:</span>
                  <div style={{ fontWeight: 'bold', marginTop: '0.25rem' }}>
                    {activeRelease.isMandatory ? 'Yes (Enforced)' : 'Optional'}
                  </div>
                </div>

                <div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Published At:</span>
                  <div style={{ marginTop: '0.25rem' }}>
                    {new Date(activeRelease.publishedAt || activeRelease.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>

              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>Changelog:</h3>
                <ul style={{ paddingLeft: '1.25rem', margin: 0, color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                  {Array.isArray(activeRelease.changelog)
                    ? activeRelease.changelog.map((item, idx) => <li key={idx}>{item}</li>)
                    : <li>{activeRelease.changelog}</li>}
                </ul>
              </div>

              <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                <button
                  onClick={() => handleRollback(activeRelease.id, activeRelease.versionName)}
                  className="btn btn-danger"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 1rem' }}
                >
                  <AlertTriangle size={16} />
                  Emergency Rollback This Release
                </button>
              </div>
            </div>
          ) : (
            <div className="card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              <AlertTriangle size={36} style={{ color: '#eab308', margin: '0 auto 0.75rem' }} />
              <h3>No Active Published Release</h3>
              <p>Upload a new release using the form below to publish to Android clients.</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: UPLOAD & PUBLISH FORM */}
      {activeTab === 'upload' && (
        <div className="card" style={{ padding: '1.75rem' }}>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 'bold', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Upload size={22} style={{ color: '#3b82f6' }} />
            Publish New Android APK Release
          </h2>

          {formFeedback && (
            <div
              role="alert"
              style={{
                padding: '0.75rem 1rem',
                borderRadius: '6px',
                marginBottom: '1rem',
                background: formFeedback.type === 'error' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(34, 197, 94, 0.1)',
                border: `1px solid ${formFeedback.type === 'error' ? '#ef4444' : '#22c55e'}`,
                color: formFeedback.type === 'error' ? '#f87171' : '#4ade80',
                fontSize: '0.9rem',
              }}
            >
              {formFeedback.message}
            </div>
          )}

          <form onSubmit={handleUploadSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div>
              <label htmlFor="apk-file" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                Select Android APK File (.apk) *
              </label>
              <input
                id="apk-file"
                type="file"
                accept=".apk"
                onChange={(e) => setApkFile(e.target.files[0] || null)}
                required
                style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px dashed var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
              />
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.25rem' }}>
                Built debug APK located at: <code>android/app/build/outputs/apk/debug/app-debug.apk</code>
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div>
                <label htmlFor="version-name" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Version Name (Semver) *
                </label>
                <input
                  id="version-name"
                  type="text"
                  value={versionName}
                  onChange={(e) => setVersionName(e.target.value)}
                  placeholder="e.g. 1.1.0"
                  required
                  style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <label htmlFor="version-code" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Version Code (Integer) *
                </label>
                <input
                  id="version-code"
                  type="number"
                  min="1"
                  value={versionCode}
                  onChange={(e) => setVersionCode(e.target.value)}
                  required
                  style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                />
              </div>

              <div>
                <label htmlFor="release-channel" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Release Channel
                </label>
                <select
                  id="release-channel"
                  value={releaseChannel}
                  onChange={(e) => setReleaseChannel(e.target.value)}
                  style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                >
                  <option value="stable">Stable (Production)</option>
                  <option value="beta">Beta (Testing)</option>
                  <option value="nightly">Nightly (Preview)</option>
                </select>
              </div>

              <div>
                <label htmlFor="min-version" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Min Supported Version Code
                </label>
                <input
                  id="min-version"
                  type="number"
                  min="1"
                  value={minSupportedVersionCode}
                  onChange={(e) => setMinSupportedVersionCode(e.target.value)}
                  style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
                <input
                  type="checkbox"
                  checked={isMandatory}
                  onChange={(e) => setIsMandatory(e.target.checked)}
                />
                Mandatory Update (forces clients to update before continuing)
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
                <input
                  type="checkbox"
                  checked={publishImmediately}
                  onChange={(e) => setPublishImmediately(e.target.checked)}
                />
                Publish Immediately as Active Version
              </label>
            </div>

            <div>
              <label htmlFor="changelog" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                Release Notes / Changelog *
              </label>
              <textarea
                id="changelog"
                rows={4}
                value={changelog}
                onChange={(e) => setChangelog(e.target.value)}
                placeholder="List features, bugfixes, and accessibility improvements..."
                required
                style={{ width: '100%', padding: '0.65rem 0.85rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="btn btn-primary"
              style={{ alignSelf: 'flex-start', padding: '0.75rem 1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              {isLoading ? <RefreshCw className="animate-spin" size={18} /> : <Upload size={18} />}
              Upload, Calculate Checksum & Publish Release
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: RELEASE HISTORY */}
      {activeTab === 'history' && (
        <div className="card" style={{ padding: '1.5rem', overflowX: 'auto' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <History size={20} />
            Version History & Release Archive
          </h2>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border-color)', textAlign: 'left', color: 'var(--text-muted)' }}>
                <th style={{ padding: '0.75rem' }}>Version</th>
                <th style={{ padding: '0.75rem' }}>Channel</th>
                <th style={{ padding: '0.75rem' }}>Status</th>
                <th style={{ padding: '0.75rem' }}>Size</th>
                <th style={{ padding: '0.75rem' }}>SHA-256 Digest</th>
                <th style={{ padding: '0.75rem' }}>Date</th>
                <th style={{ padding: '0.75rem', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {releases.map((rel) => (
                <tr key={rel.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '0.75rem', fontWeight: 'bold' }}>
                    {rel.versionName} <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>(#{rel.versionCode})</span>
                  </td>
                  <td style={{ padding: '0.75rem', textTransform: 'capitalize' }}>{rel.releaseChannel}</td>
                  <td style={{ padding: '0.75rem' }}>
                    <span
                      style={{
                        padding: '0.2rem 0.5rem',
                        borderRadius: '4px',
                        fontSize: '0.75rem',
                        fontWeight: 'bold',
                        background:
                          rel.status === 'published' ? 'rgba(34, 197, 94, 0.2)' :
                          rel.status === 'draft' ? 'rgba(59, 130, 246, 0.2)' :
                          rel.status === 'rolled_back' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(156, 163, 175, 0.2)',
                        color:
                          rel.status === 'published' ? '#4ade80' :
                          rel.status === 'draft' ? '#60a5fa' :
                          rel.status === 'rolled_back' ? '#f87171' : '#9ca3af',
                      }}
                    >
                      {rel.status}
                    </span>
                  </td>
                  <td style={{ padding: '0.75rem' }}>{Math.round(rel.fileSize / 1024 / 1024 * 10) / 10} MB</td>
                  <td style={{ padding: '0.75rem' }}>
                    <code style={{ fontSize: '0.75rem' }}>{rel.sha256?.substring(0, 12)}...</code>
                  </td>
                  <td style={{ padding: '0.75rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {new Date(rel.publishedAt || rel.createdAt).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
                      {rel.status !== 'published' && rel.status !== 'rolled_back' && (
                        <button
                          onClick={() => handlePublish(rel.id)}
                          className="btn btn-secondary"
                          style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                        >
                          Publish
                        </button>
                      )}
                      {rel.status === 'published' && (
                        <button
                          onClick={() => handleRollback(rel.id, rel.versionName)}
                          className="btn btn-danger"
                          style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                        >
                          Rollback
                        </button>
                      )}
                      <a
                        href={rel.downloadUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-secondary"
                        style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                        title="Direct Download"
                      >
                        APK
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: AUDIT TRAIL */}
      {activeTab === 'audit' && (
        <div className="card" style={{ padding: '1.5rem', overflowX: 'auto' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileText size={20} />
            Privileged Operation Audit Trail
          </h2>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border-color)', textAlign: 'left', color: 'var(--text-muted)' }}>
                <th style={{ padding: '0.65rem' }}>Timestamp</th>
                <th style={{ padding: '0.65rem' }}>Action</th>
                <th style={{ padding: '0.65rem' }}>Admin User</th>
                <th style={{ padding: '0.65rem' }}>Version</th>
                <th style={{ padding: '0.65rem' }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => (
                <tr key={log.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '0.65rem', whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td style={{ padding: '0.65rem', fontWeight: 'bold' }}>
                    <code style={{ fontSize: '0.75rem' }}>{log.action}</code>
                  </td>
                  <td style={{ padding: '0.65rem' }}>{log.adminUser}</td>
                  <td style={{ padding: '0.65rem' }}>{log.versionName || '—'}</td>
                  <td style={{ padding: '0.65rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                    {JSON.stringify(log.details)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 5: DEVELOPER & DIAGNOSTICS */}
      {activeTab === 'diagnostics' && (
        <div className="card" style={{ padding: '1.5rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Wrench size={20} />
            Developer Engine Diagnostics & Tuning
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
            {/* Algorithm Selector */}
            <div style={{ padding: '1rem', background: 'var(--bg-surface-elevated)', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <Cpu size={18} color="var(--primary)" />
                <strong>Pathfinding Algorithm</strong>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
                Select graph traversal engine for multi-floor accessibility routes.
              </p>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className={`btn ${routingAlgorithm === 'astar' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ flex: 1, padding: '0.45rem 0.75rem' }}
                  onClick={() => setRoutingAlgorithm('astar')}
                  aria-pressed={routingAlgorithm === 'astar'}
                >
                  A* (Heuristic Guided)
                </button>
                <button
                  type="button"
                  className={`btn ${routingAlgorithm === 'dijkstra' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ flex: 1, padding: '0.45rem 0.75rem' }}
                  onClick={() => setRoutingAlgorithm('dijkstra')}
                  aria-pressed={routingAlgorithm === 'dijkstra'}
                >
                  Dijkstra (Uniform Cost)
                </button>
              </div>
            </div>

            {/* Audio Engine Status */}
            <div style={{ padding: '1rem', background: 'var(--bg-surface-elevated)', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <Volume2 size={18} color="var(--accent-accessible)" />
                <strong>Audio Subsystem</strong>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
                Status: <strong style={{ textTransform: 'uppercase' }}>{audioEngineStatus}</strong>
              </p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={activateAndTestAudio}
                style={{ width: '100%', padding: '0.45rem 0.75rem' }}
              >
                Trigger Audible Test Utterance
              </button>
            </div>

            {/* Vision Mode */}
            <div style={{ padding: '1rem', background: 'var(--bg-surface-elevated)', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <Eye size={18} color="var(--accent-warning)" />
                <strong>Camera Hardware Mode</strong>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
                Current Navigation Mode: <strong>{navMode === 'camera' ? 'Camera Vision' : 'Voice Only'}</strong>
              </p>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Start: {originalStartLocation?.label || 'None'} → Target: {destinationLocation?.label || 'None'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: QR CHECKPOINTS & PRINTABLE TESTING CARDS */}
      {activeTab === 'checkpoints' && (
        <AdminCheckpointManager />
      )}
    </div>
  );
}
