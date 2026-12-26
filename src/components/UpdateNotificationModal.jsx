import React, { useState, useEffect } from 'react';
import {
  Download,
  AlertCircle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  RefreshCw,
  X,
} from 'lucide-react';
import { updateService } from '../services/updateService';
import { HapticService } from '../services/hapticService';
import { useApp } from '../context/AppContext';

export function UpdateNotificationModal({ updateData, onClose }) {
  const { language, announceVoice } = useApp();
  const [stage, setStage] = useState('prompt'); // 'prompt' | 'downloading' | 'verifying' | 'ready' | 'error'
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [verifiedResult, setVerifiedResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [installNotice, setInstallNotice] = useState(null);

  const release = updateData?.release;
  const isMandatory = updateData?.isMandatory;
  const isHindi = language === 'hi';

  // Announce update verbally once upon presentation
  useEffect(() => {
    if (!release) return;

    const changelogSummary = Array.isArray(release.changelog)
      ? release.changelog.slice(0, 2).join('. ')
      : release.changelog;

    let announcement = '';
    if (isHindi) {
      announcement = isMandatory
        ? `सावधान: वर्ज़न ${release.versionName} का अनिवार्य अपडेट उपलब्ध है। आगे बढ़ने के लिए कृपया अपडेट करें।`
        : `सूचना: वर्ज़न ${release.versionName} का नया अपडेट उपलब्ध है। ${changelogSummary}। क्या आप अभी अपडेट करना चाहते हैं?`;
    } else {
      announcement = isMandatory
        ? `Attention: Mandatory update to version ${release.versionName} is required. Please update to continue.`
        : `Notice: A new update to version ${release.versionName} is available. ${changelogSummary}. You can update now or postpone.`;
    }

    announceVoice(announcement, isMandatory ? 'safety' : 'routine');
    HapticService.mediumImpact();
  }, [release, isMandatory, isHindi, announceVoice]);

  if (!release) return null;

  const handleStartDownload = async () => {
    setStage('downloading');
    setDownloadProgress(0);
    setErrorMessage(null);
    HapticService.lightImpact();

    try {
      const result = await updateService.downloadAndVerifyApk(
        release.downloadUrl,
        release.sha256,
        (progress) => {
          setDownloadProgress(progress);
        }
      );

      setStage('ready');
      setVerifiedResult(result);
      HapticService.triggerArrivalSuccess();

      const successMsg = isHindi
        ? 'अपडेट पैकेज सुरक्षित रूप से डाउनलोड और सत्यापित हो गया है। इंस्टॉल करने के लिए टैप करें।'
        : 'Update package securely downloaded and SHA-256 verified. Ready to install.';
      announceVoice(successMsg, 'safety');
    } catch (err) {
      console.error('Update download/verification failed:', err);
      setStage('error');
      setErrorMessage(err.message || 'Download verification failed.');
      HapticService.triggerObstacleAlert();

      const errMsg = isHindi
        ? 'अपडेट डाउनलोड या सत्यापन विफल रहा। कृपया पुनः प्रयास करें।'
        : 'Update verification failed. Please check connection and try again.';
      announceVoice(errMsg, 'safety');
    }
  };

  const handleTriggerInstall = async () => {
    HapticService.heavyImpact();
    try {
      const result = await updateService.promptInstallation(
        release.downloadUrl,
        verifiedResult?.blob,
        release.apkFileName || `indoor-navigation-v${release.versionName}.apk`
      );
      if (result?.action === 'permission_required') {
        setInstallNotice(result.message);
        announceVoice(result.message, 'safety');
      } else if (result?.action === 'android_package_installer_opened') {
        setInstallNotice(result.message);
        announceVoice(isHindi
          ? 'Android इंस्टॉलेशन पुष्टि स्क्रीन खुल गई है। इंस्टॉलेशन की पुष्टि करें।'
          : 'Android installation confirmation is open. Confirm the installation.', 'safety');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Unable to start Android installation.');
      setStage('error');
      announceVoice(isHindi ? 'इंस्टॉलेशन शुरू नहीं हो सका।' : 'Could not start the installation.', 'safety');
    }
  };

  const handlePostpone = () => {
    HapticService.lightImpact();
    updateService.postpone(release.versionCode);
    const msg = isHindi ? 'अपडेट स्थगित कर दिया गया।' : 'Update postponed.';
    announceVoice(msg);
    if (onClose) onClose();
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="update-modal-title"
      aria-describedby="update-modal-desc"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.75)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '1rem',
      }}
    >
      <div
        className="card"
        style={{
          maxWidth: '520px',
          width: '100%',
          padding: '1.75rem',
          borderRadius: '12px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
          border: isMandatory ? '2px solid #ef4444' : '2px solid #3b82f6',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                padding: '0.6rem',
                borderRadius: '50%',
                background: isMandatory ? 'rgba(239, 68, 68, 0.2)' : 'rgba(59, 130, 246, 0.2)',
                color: isMandatory ? '#ef4444' : '#3b82f6',
              }}
            >
              {isMandatory ? <AlertCircle size={28} /> : <Download size={28} />}
            </div>
            <div>
              <h2 id="update-modal-title" style={{ fontSize: '1.35rem', fontWeight: 'bold', margin: 0 }}>
                {isHindi
                  ? (isMandatory ? 'अनिवार्य अपडेट आवश्यक है' : 'नया वर्ज़न उपलब्ध है')
                  : (isMandatory ? 'Mandatory Update Required' : 'New Update Available')}
              </h2>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                {isHindi ? `वर्ज़न ${release.versionName} (#${release.versionCode})` : `Version ${release.versionName} (Build ${release.versionCode})`}
              </span>
            </div>
          </div>

          {!isMandatory && stage === 'prompt' && (
            <button
              onClick={handlePostpone}
              className="btn btn-secondary"
              aria-label={isHindi ? 'बंद करें और स्थगित करें' : 'Close and postpone'}
              style={{ padding: '0.35rem', borderRadius: '50%' }}
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Description & Changelog */}
        <div id="update-modal-desc" style={{ marginBottom: '1.25rem' }}>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
            {isHindi
              ? (isMandatory
                  ? 'सुरक्षा और रूटिंग सटीकता बनाए रखने के लिए इस अपडेट को इंस्टॉल करना आवश्यक है।'
                  : 'इनडोर नेविगेशन का नया वर्ज़न बेहतर आवाज़ और बाधा पहचान के साथ उपलब्ध है।')
              : (isMandatory
                  ? 'This update includes critical safety and indoor routing fixes required to continue navigation.'
                  : 'A new update is available with enhanced voice instructions, obstacle detection, and map features.')}
          </p>

          <div
            style={{
              padding: '0.75rem 1rem',
              borderRadius: '6px',
              background: 'var(--bg-secondary)',
              fontSize: '0.85rem',
              maxHeight: '130px',
              overflowY: 'auto',
            }}
          >
            <strong>{isHindi ? 'नए बदलाव (Changelog):' : 'What’s New:'}</strong>
            <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.25rem' }}>
              {Array.isArray(release.changelog) ? (
                release.changelog.map((item, idx) => <li key={idx}>{item}</li>)
              ) : (
                <li>{release.changelog}</li>
              )}
            </ul>
          </div>
        </div>

        {/* STAGE: DOWNLOADING */}
        {stage === 'downloading' && (
          <div style={{ marginBottom: '1.5rem', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
              <span>{isHindi ? 'डाउनलोड हो रहा है...' : 'Downloading update package...'}</span>
              <span>{downloadProgress}%</span>
            </div>
            <div style={{ width: '100%', height: '8px', background: 'var(--border-color)', borderRadius: '4px', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${downloadProgress}%`,
                  height: '100%',
                  background: '#3b82f6',
                  transition: 'width 0.2s ease',
                }}
              />
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.5rem' }}>
              {isHindi ? 'क्रिप्टोग्राफिक SHA-256 अखंडता जांच स्ट्रीम जारी है' : 'Streaming cryptographic SHA-256 payload verification'}
            </span>
          </div>
        )}

        {/* STAGE: READY / VERIFIED */}
        {stage === 'ready' && (
          <div
            style={{
              padding: '0.75rem',
              borderRadius: '6px',
              background: 'rgba(34, 197, 94, 0.1)',
              border: '1px solid #22c55e',
              color: '#4ade80',
              fontSize: '0.85rem',
              marginBottom: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <ShieldCheck size={20} />
            <div>
              <strong>{isHindi ? 'SHA-256 अखंडता सत्यापित!' : 'SHA-256 Cryptographic Integrity Verified!'}</strong>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-primary)', marginTop: '0.2rem', wordBreak: 'break-all' }}>
                <code>{verifiedResult?.sha256}</code>
              </div>
              {installNotice && <div role="status">{installNotice}</div>}
            </div>
          </div>
        )}

        {/* STAGE: ERROR */}
        {stage === 'error' && (
          <div
            role="alert"
            style={{
              padding: '0.75rem',
              borderRadius: '6px',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid #ef4444',
              color: '#f87171',
              fontSize: '0.85rem',
              marginBottom: '1.25rem',
            }}
          >
            <strong>{isHindi ? 'त्रुटि:' : 'Verification Error:'}</strong> {errorMessage}
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
          {stage === 'prompt' && !isMandatory && (
            <button
              onClick={handlePostpone}
              className="btn btn-secondary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.65rem 1.25rem' }}
            >
              <Clock size={16} />
              {isHindi ? 'बाद में (Postpone)' : 'Later'}
            </button>
          )}

          {stage === 'prompt' && (
            <button
              onClick={handleStartDownload}
              className="btn btn-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1.25rem' }}
            >
              <Download size={18} />
              {isHindi ? 'डाउनलोड और सत्यापित करें' : 'Download & Verify'}
            </button>
          )}

          {stage === 'ready' && (
            <button
              onClick={handleTriggerInstall}
              className="btn btn-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.5rem', background: '#22c55e', borderColor: '#22c55e' }}
            >
              <CheckCircle2 size={18} />
              {isHindi ? 'अभी इंस्टॉल करें (Install Now)' : 'Install Update Now'}
            </button>
          )}

          {stage === 'error' && (
            <button
              onClick={handleStartDownload}
              className="btn btn-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1.25rem' }}
            >
              <RefreshCw size={16} />
              {isHindi ? 'पुनः प्रयास करें' : 'Retry Verification'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
