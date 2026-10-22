import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, AlertCircle, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function LiveQrScanner() {
  const { processQrCheckpoint, capabilities, activeCameraUser, setActiveCameraUser } = useApp();

  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [lastScannedResult, setLastScannedResult] = useState(null);

  const scannerRef = useRef(null);
  const containerId = 'qr-camera-viewport';

  // Stop camera stream safely and release hardware tracks
  const stopScanner = useCallback(async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        await scannerRef.current.clear();
      } catch (err) {
        console.warn('Error clearing QR scanner:', err);
      } finally {
        scannerRef.current = null;
        setIsScanning(false);
        if (setActiveCameraUser) setActiveCameraUser(null);
      }
    }
  }, [setActiveCameraUser]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
      if (setActiveCameraUser) setActiveCameraUser(null);
    };
  }, [setActiveCameraUser]);

  // Start live camera stream
  const startScanner = async () => {
    setCameraError(null);
    setLastScannedResult(null);

    if (activeCameraUser === 'vision') {
      setCameraError(
        'Camera is currently in use by AI Camera Vision. Please stop AI Vision before starting QR Scanner.'
      );
      return;
    }

    if (!capabilities.camera) {
      setCameraError(
        'Camera API is not supported in this browser or context. Live camera requires localhost or an HTTPS connection.'
      );
      return;
    }

    try {
      const html5QrCode = new Html5Qrcode(containerId);
      scannerRef.current = html5QrCode;

      const config = {
        fps: 10,
        qrbox: { width: 250, height: 250 },
        aspectRatio: 1.0,
      };

      const qrCodeSuccessCallback = (decodedText) => {
        setLastScannedResult(decodedText);
        // Process checkpoint and trigger route recalculation
        processQrCheckpoint(decodedText, true);
      };

      const qrCodeErrorCallback = () => {
        // Continuous frame analysis errors are expected before a QR is in view
      };

      await html5QrCode.start(
        { facingMode: 'environment' },
        config,
        qrCodeSuccessCallback,
        qrCodeErrorCallback
      );

      setIsScanning(true);
      if (setActiveCameraUser) setActiveCameraUser('qr');
    } catch (err) {
      console.error('Camera start failure:', err);
      let message = 'Failed to start camera.';
      if (err?.name === 'NotAllowedError') {
        message = 'Camera permission denied. Please allow camera permissions in your browser.';
      } else if (err?.name === 'NotFoundError') {
        message = 'No video camera detected on this device.';
      } else if (err?.message) {
        message = `Camera error: ${err.message}`;
      }
      setCameraError(message);
      setIsScanning(false);
      scannerRef.current = null;
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.85rem',
        backgroundColor: 'var(--bg-surface-elevated)',
        border: '2px solid var(--border-prominent)',
        borderRadius: 'var(--border-radius-md)',
        padding: '1.25rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Camera size={22} color="var(--primary)" aria-hidden="true" />
          <h3 style={{ fontSize: '1.1rem', fontWeight: 800 }}>Live Camera QR Scanner</h3>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {!isScanning ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={startScanner}
              aria-label="Start camera stream to scan QR checkpoint"
            >
              <Camera size={18} aria-hidden="true" />
              <span>Start Camera Scanner</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={stopScanner}
              style={{ borderColor: 'var(--accent-danger)', color: 'var(--accent-danger)' }}
              aria-label="Stop camera stream"
            >
              <CameraOff size={18} aria-hidden="true" />
              <span>Stop Camera</span>
            </button>
          )}
        </div>
      </div>

      {/* Camera Stream Viewport Container */}
      <div
        id={containerId}
        style={{
          width: '100%',
          maxWidth: '380px',
          minHeight: isScanning ? '280px' : '0px',
          margin: '0 auto',
          borderRadius: 'var(--border-radius-sm)',
          overflow: 'hidden',
          backgroundColor: '#000000',
          display: isScanning ? 'block' : 'none',
        }}
      />

      {/* Scanning status banner */}
      {isScanning && (
        <div
          role="status"
          aria-live="polite"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.5rem 0.75rem',
            backgroundColor: 'var(--accent-info-bg)',
            borderRadius: 'var(--border-radius-sm)',
            fontSize: '0.85rem',
            color: 'var(--text-primary)',
          }}
        >
          <RefreshCw size={16} className="spin" aria-hidden="true" />
          <span>Camera stream active. Align QR code inside the viewfinder box.</span>
        </div>
      )}

      {/* Camera Error Message */}
      {cameraError && (
        <div
          role="alert"
          aria-live="assertive"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.65rem',
            padding: '0.75rem 1rem',
            borderRadius: 'var(--border-radius-sm)',
            backgroundColor: 'var(--accent-danger-bg)',
            border: '2px solid var(--accent-danger)',
            fontSize: '0.85rem',
          }}
        >
          <AlertCircle size={20} color="var(--accent-danger)" aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Camera Unavailable: </strong>
            <span>{cameraError}</span>
            <div style={{ marginTop: '0.35rem', color: 'var(--text-muted)' }}>
              Note: You can always use the manual payload testing buttons below to verify any checkpoint!
            </div>
          </div>
        </div>
      )}

      {/* Last Decoded QR text */}
      {lastScannedResult && (
        <div
          style={{
            fontSize: '0.85rem',
            padding: '0.5rem 0.75rem',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--border-radius-sm)',
          }}
        >
          <strong>Last Scanned Payload: </strong>
          <code>{lastScannedResult}</code>
        </div>
      )}

      <small style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: '1.4', display: 'block' }}>
        <strong>Operational Scope:</strong> A scanned QR code confirms arrival at that specific physical checkpoint. It does not provide continuous satellite GPS or dead-reckoning indoor tracking between checkpoints.
      </small>
    </div>
  );
}
