import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import {
  Eye,
  Camera,
  CameraOff,
  AlertTriangle,
  Volume2,
  VolumeX,
  ShieldAlert,
  Clock,
  Sparkles,
  Info,
} from 'lucide-react';
import {
  loadVisionModel,
  estimateOpticalDistance,
  getSpatialZone,
  evaluateObstacleAlert,
  OBSTACLE_CLASSES,
  SYNTHETIC_DEMO_SCENES,
  DetectionTracker,
  shouldSuppressAlert,
} from '../utils/objectDetection';
import { HapticService } from '../services/hapticService';

export function CameraVisionPanel() {
  const {
    capabilities,
    activeCameraUser,
    setActiveCameraUser,
    announceVoice,
    language,
  } = useApp();

  // Camera & Model State
  const [isActive, setIsActive] = useState(false);
  const [modelStatus, setModelStatus] = useState('idle'); // 'idle' | 'loading' | 'loaded' | 'error'
  const [cameraError, setCameraError] = useState(null);
  const [activeDetections, setActiveDetections] = useState([]);
  const [activeAlert, setActiveAlert] = useState(null);
  const [metrics, setMetrics] = useState({ latencyMs: null, fps: null });

  // User Settings
  const [isVoiceMuted, setIsVoiceMuted] = useState(false);
  const [alertCooldownSec, setAlertCooldownSec] = useState(4);
  const [activeDemoScene, setActiveDemoScene] = useState(null);

  // References
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const modelRef = useRef(null);
  const lastSpokenTimeRef = useRef(0);
  const lastSpokenAlertRef = useRef(null);
  const animationFrameIdRef = useRef(null);
  const isDetectingRef = useRef(false);
  const loopTimeoutRef = useRef(null);
  const loopCallbackRef = useRef(null);
  const trackerRef = useRef(new DetectionTracker(4, 2));
  const lastFrameTimeRef = useRef(0);

  // Clean up camera hardware tracks safely
  const stopCameraStream = useCallback(() => {
    if (animationFrameIdRef.current) {
      cancelAnimationFrame(animationFrameIdRef.current);
      animationFrameIdRef.current = null;
    }
    if (loopTimeoutRef.current) {
      clearTimeout(loopTimeoutRef.current);
      loopTimeoutRef.current = null;
    }
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((track) => track.stop());
      } catch (err) {
        console.warn('Error stopping camera tracks:', err);
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (setActiveCameraUser) {
      setActiveCameraUser((current) => (current === 'vision' ? null : current));
    }
    trackerRef.current.reset();
    setMetrics({ latencyMs: null, fps: null });
    setIsActive(false);
  }, [setActiveCameraUser]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  // Render bounding boxes and distance tags on HTML5 overlay canvas
  const drawDetectionsOnCanvas = useCallback((detections, width, height) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);

    detections.forEach((det) => {
      const [x, y, w, h] = det.bbox;
      const isObstacle = OBSTACLE_CLASSES.has(det.class.toLowerCase());
      const dist = det.distance;

      // Color coding based on proximity
      let strokeColor = '#00e5ff'; // Cyan (Safe / Far)
      if (isObstacle) {
        if (dist !== null && dist <= 1.5) {
          strokeColor = '#ff5252'; // Red (Close obstacle)
        } else if (dist !== null && dist <= 2.5) {
          strokeColor = '#ffb300'; // Amber (Medium obstacle)
        } else {
          strokeColor = '#00e676'; // Green / Teal
        }
      }

      // 1. Draw Bounding Box Rectangle
      ctx.lineWidth = 3;
      ctx.strokeStyle = strokeColor;
      ctx.strokeRect(x, y, w, h);

      // 2. Draw Tag Background
      const confidencePct = Math.round(det.score * 100);
      const distLabel = dist !== null ? `~${dist}m` : 'Dist N/A';
      const labelText = `${det.class.toUpperCase()} (${confidencePct}%) • ${distLabel}`;

      ctx.font = 'bold 13px system-ui, sans-serif';
      const textWidth = ctx.measureText(labelText).width;
      ctx.fillStyle = strokeColor;
      ctx.fillRect(x, Math.max(0, y - 24), textWidth + 12, 24);

      // 3. Draw Tag Text
      ctx.fillStyle = '#0d131f';
      ctx.fillText(labelText, x + 6, Math.max(16, y - 7));
    });
  }, []);

  // Continuous Inference Loop
  const runInferenceLoop = useCallback(async () => {
    if (!videoRef.current || !modelRef.current || !isActive) return;

    const video = videoRef.current;
    if (video.readyState === 4 && !isDetectingRef.current) {
      isDetectingRef.current = true;
      try {
        const t0 = performance.now();
        const rawDetections = await modelRef.current.detect(video);
        const t1 = performance.now();
        const latency = Math.round(t1 - t0);

        // Run multi-frame temporal consistency tracker
        const trackedDetections = trackerRef.current.update(rawDetections);

        const filtered = trackedDetections
          .filter((d) => d.score >= 0.5)
          .map((d) => {
            const [x, , w, h] = d.bbox;
            const distance = estimateOpticalDistance(d.class, h, video.videoHeight || 480);
            const zone = getSpatialZone(x, w, video.videoWidth || 640);
            return {
              ...d,
              distance,
              zone,
            };
          });

        const nowTime = performance.now();
        const deltaSec = (nowTime - lastFrameTimeRef.current) / 1000;
        lastFrameTimeRef.current = nowTime;
        const currentFps = deltaSec > 0 ? Math.min(30, Math.round(1 / deltaSec)) : 0;
        setMetrics({ latencyMs: latency, fps: currentFps });

        setActiveDetections(filtered);
        drawDetectionsOnCanvas(filtered, video.videoWidth || 640, video.videoHeight || 480);

        // Evaluate obstacle warning
        const alert = evaluateObstacleAlert(filtered, language);
        setActiveAlert(alert);

        if (alert && !isVoiceMuted) {
          const now = Date.now();
          const shouldSuppress = shouldSuppressAlert(
            alert,
            lastSpokenAlertRef.current,
            lastSpokenTimeRef.current,
            now,
            alertCooldownSec * 1000
          );

          if (!shouldSuppress) {
            lastSpokenTimeRef.current = now;
            lastSpokenAlertRef.current = alert;
            announceVoice(alert.spokenText, false);
            HapticService.triggerObstacleAlert();
          }
        }
      } catch (err) {
        console.warn('Inference frame cycle warning:', err);
      } finally {
        isDetectingRef.current = false;
      }
    }

    if (isActive) {
      animationFrameIdRef.current = requestAnimationFrame(() => {
        loopTimeoutRef.current = setTimeout(() => {
          loopCallbackRef.current?.();
        }, 300);
      });
    }
  }, [
    isActive,
    language,
    isVoiceMuted,
    alertCooldownSec,
    announceVoice,
    drawDetectionsOnCanvas,
  ]);

  useEffect(() => {
    loopCallbackRef.current = runInferenceLoop;
  }, [runInferenceLoop]);

  // Start Live Camera Vision
  const startCameraVision = async () => {
    setCameraError(null);
    setActiveDemoScene(null);

    // Mutual exclusion check with QR scanner
    if (activeCameraUser === 'qr') {
      setCameraError(
        'Camera is currently in use by the QR Checkpoint Scanner. Please stop the QR scanner before starting AI Vision.'
      );
      return;
    }

    if (!capabilities.camera) {
      setCameraError(
        'Camera API is not supported in this browser context. Live camera requires localhost or an HTTPS connection.'
      );
      return;
    }

    try {
      setModelStatus('loading');
      const loadedModel = await loadVisionModel();
      modelRef.current = loadedModel;
      setModelStatus('loaded');

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setIsActive(true);
      if (setActiveCameraUser) {
        setActiveCameraUser('vision');
      }

      announceVoice(
        language === 'hi'
          ? 'एआई कैमरा दृष्टि सक्रिय है। स्थानीय वस्तु पहचान प्रारंभ।'
          : 'AI Camera Vision active. Local browser obstacle detection initialized.'
      );
    } catch (err) {
      console.error('Camera vision start failure:', err);
      let msg = 'Failed to access camera.';
      if (err?.name === 'NotAllowedError') {
        msg = 'Camera permission denied. Please allow camera permissions in your browser.';
      } else if (err?.name === 'NotFoundError') {
        msg = 'No video camera detected on this device.';
      } else if (err?.message) {
        msg = `Camera Vision Error: ${err.message}`;
      }
      setCameraError(msg);
      setModelStatus('error');
      stopCameraStream();
      announceVoice(
        language === 'hi'
          ? `कैमरा त्रुटि: ${msg}`
          : `Camera error: ${msg}`,
        true
      );
    }
  };

  // Sync camera hardware with activeCameraUser coordinator
  useEffect(() => {
    if (activeCameraUser === 'vision' && !isActive && !cameraError) {
      startCameraVision();
    } else if (activeCameraUser !== 'vision' && isActive) {
      stopCameraStream();
    }
  }, [activeCameraUser, isActive, cameraError]);

  // Run continuous loop whenever active state changes
  useEffect(() => {
    if (isActive) {
      runInferenceLoop();
    }
    return () => {
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
    };
  }, [isActive, runInferenceLoop]);

  // Demo Simulation Scene Trigger
  const handleSelectDemoScene = (scene) => {
    stopCameraStream();
    setCameraError(null);
    setActiveDemoScene(scene);
    setActiveDetections(scene.detections);

    // Draw on canvas overlay
    drawDetectionsOnCanvas(scene.detections, 640, 480);

    const alert = evaluateObstacleAlert(scene.detections, language);
    setActiveAlert(alert);

    if (alert && !isVoiceMuted) {
      announceVoice(alert.spokenText, true);
    } else if (scene.detections.length === 0) {
      announceVoice(
        language === 'hi' ? 'मार्ग साफ है। कोई बाधा नहीं पाई गई।' : 'Pathway is clear. No obstacles detected ahead.',
        true
      );
    }
  };

  return (
    <section className="section-card" aria-labelledby="ai-vision-heading">
      <div className="section-header">
        <h2 id="ai-vision-heading">
          <Eye size={22} aria-hidden="true" />
          AI Camera Vision & Obstacle Awareness
        </h2>
        <span className="phase-notice-badge">
          {modelStatus === 'loading' ? 'Loading AI Weights...' : 'Local In-Browser TensorFlow.js'}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {/* Research Context, Genuine Classes & Optical Distance Disclaimer - Collapsible */}
        <details
          className="advanced-tools-accordion"
          style={{
            padding: '0.65rem 0.85rem',
            backgroundColor: 'var(--bg-surface-elevated)',
            borderLeft: '4px solid var(--accent-accessible)',
            borderRadius: 'var(--border-radius-sm)',
            fontSize: '0.88rem',
            lineHeight: '1.5',
          }}
        >
          <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--text-primary)' }}>
            <Info size={18} color="var(--accent-accessible)" aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: '0.4rem' }} />
            <span>Local Edge AI & Calibrated Optical Distance Model</span>
          </summary>
          <div style={{ marginTop: '0.65rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <p style={{ margin: 0 }}>
              {language === 'hi'
                ? 'बिना फ़्रेम अपलोड किए सीधे आपके डिवाइस में TensorFlow.js MobileNet/COCO-SSD मॉडल चलता है। दूरी का अनुमान मानक पिनहोल प्रोजेक्शन (d ≈ (F × H) / h) से लगाया जाता है।'
                : 'Inference runs entirely on-device using TensorFlow.js MobileNet/COCO-SSD without streaming video frames to servers. Distance is estimated optically using calibrated geometric pinhole projection (d ≈ (F × H) / h).'}
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.5rem', marginTop: '0.25rem' }}>
              <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid #10b981', padding: '0.5rem', borderRadius: '4px' }}>
                <strong style={{ color: '#10b981', display: 'block', fontSize: '0.82rem' }}>
                  ✓ {language === 'hi' ? 'पहचाने जाने वाले तत्व (COCO 80):' : 'Detectable Obstacles (COCO 80):'}
                </strong>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  {language === 'hi'
                    ? 'लोग, कुर्सियां, मेज, सोफा, बैकपैक, सूटकेस, बोतलें, डिब्बे आदि।'
                    : 'People, chairs, tables, couches, backpacks, suitcases, bottles, trash cans, bicycles.'}
                </span>
              </div>
              <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid #ef4444', padding: '0.5rem', borderRadius: '4px' }}>
                <strong style={{ color: '#ef4444', display: 'block', fontSize: '0.82rem' }}>
                  ✕ {language === 'hi' ? 'असमर्थित खतरे (कैमरा नहीं देख सकता):' : 'Unsupported Hazards (Cannot Detect):'}
                </strong>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  {language === 'hi'
                    ? 'सीढ़ियां (नीचे/ऊपर), खाली दीवारें, कांच के दरवाजे, गड्ढे, पानी, लटके तार।'
                    : 'Stairs (drop-offs/steps), curbs, bare walls, clear glass doors, puddles, potholes, low overhead wires.'}
                </span>
              </div>
            </div>

            <p style={{ margin: '0.25rem 0 0 0', color: 'var(--accent-warning)', fontStyle: 'italic', fontSize: '0.82rem' }}>
              {language === 'hi'
                ? '⚠️ अनिवार्य चेतावनी: ऑप्टिकल कैमरा विज़न केवल एक द्वितीयक जागरूकता उपकरण है। यह सफेद छड़ी, गाइड डॉग, या गतिशीलता प्रशिक्षण का विकल्प नहीं है।'
                : '⚠️ Critical Safety Notice: Camera AI is a secondary awareness tool. It NEVER replaces a white cane, guide dog, or physical tactile feedback.'}
            </p>
          </div>
        </details>

        {/* Camera Hardware Conflict Notice */}
        {activeCameraUser === 'qr' && !isActive && (
          <div
            role="alert"
            style={{
              padding: '0.75rem 1rem',
              backgroundColor: 'var(--accent-warning-bg)',
              border: '2px solid var(--accent-warning)',
              borderRadius: 'var(--border-radius-sm)',
              fontSize: '0.9rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <AlertTriangle size={20} color="var(--accent-warning)" aria-hidden="true" />
            <span>
              {language === 'hi'
                ? 'कैमरा वर्तमान में क्यूआर स्कैनर द्वारा उपयोग में है।'
                : 'Camera is currently in use by QR Checkpoint Scanner. Stop QR scanning before launching AI Vision to prevent hardware lock.'}
            </span>
          </div>
        )}

        {/* Camera Resource Coordinator Mode Switcher (Part A6) */}
        <div
          role="group"
          aria-label="Camera Hardware Mode Switcher"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.35rem',
            background: 'var(--bg-surface-elevated)',
            borderRadius: 'var(--border-radius-md)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', paddingLeft: '0.5rem' }}>
            {language === 'hi' ? 'कैमरा मोड:' : 'Camera Mode:'}
          </span>
          <button
            type="button"
            onClick={() => {
              if (activeCameraUser === 'qr') {
                stopCameraStream();
              }
              startCameraVision();
            }}
            style={{
              padding: '0.35rem 0.75rem',
              fontSize: '0.82rem',
              fontWeight: 700,
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              background: activeCameraUser === 'vision' ? 'var(--primary)' : 'transparent',
              color: activeCameraUser === 'vision' ? 'var(--primary-contrast)' : 'var(--text-secondary)',
            }}
            aria-pressed={activeCameraUser === 'vision'}
          >
            {language === 'hi' ? 'ऑब्जेक्ट विज़न मोड' : 'Object Vision Mode'}
          </button>
          <button
            type="button"
            onClick={() => {
              stopCameraStream();
              if (setActiveCameraUser) setActiveCameraUser('qr');
              announceVoice(
                language === 'hi' ? 'क्यूआर चेकपॉइंट स्कैनर मोड चालू किया गया।' : 'Switched to QR Checkpoint Scanner mode.'
              );
            }}
            style={{
              padding: '0.35rem 0.75rem',
              fontSize: '0.82rem',
              fontWeight: 700,
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              background: activeCameraUser === 'qr' ? 'var(--accent-warning)' : 'transparent',
              color: activeCameraUser === 'qr' ? '#000' : 'var(--text-secondary)',
            }}
            aria-pressed={activeCameraUser === 'qr'}
          >
            {language === 'hi' ? 'क्यूआर स्कैनर मोड' : 'QR Scanner Mode'}
          </button>
          <button
            type="button"
            onClick={() => {
              stopCameraStream();
              if (setActiveCameraUser) setActiveCameraUser(null);
              announceVoice(language === 'hi' ? 'कैमरा बंद किया गया।' : 'Camera stopped.');
            }}
            style={{
              padding: '0.35rem 0.75rem',
              fontSize: '0.82rem',
              fontWeight: 700,
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              background: !activeCameraUser ? 'rgba(255,255,255,0.1)' : 'transparent',
              color: !activeCameraUser ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
            aria-pressed={!activeCameraUser}
          >
            {language === 'hi' ? 'कैमरा बंद' : 'Camera Off'}
          </button>
        </div>

        {/* Camera Start / Stop Controls */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          {!isActive ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={startCameraVision}
              aria-label="Start AI Camera Vision and Obstacle Detection"
            >
              <Camera size={18} aria-hidden="true" />
              <span>{language === 'hi' ? 'कैमरा विज़न शुरू करें' : 'Start Camera Vision'}</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={stopCameraStream}
              style={{ borderColor: 'var(--accent-danger)', color: 'var(--accent-danger)' }}
              aria-label="Stop AI Camera Vision and Release Camera"
            >
              <CameraOff size={18} aria-hidden="true" />
              <span>{language === 'hi' ? 'कैमरा विज़न रोकें' : 'Stop Camera Vision'}</span>
            </button>
          )}

          {/* Repeat Alert Button */}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              if (activeAlert) {
                announceVoice(activeAlert.spokenText, true);
              } else {
                announceVoice('No active obstacle alert to repeat.', true);
              }
            }}
            aria-label="Repeat latest obstacle alert"
            title="Repeat latest obstacle warning"
          >
            <Volume2 size={18} aria-hidden="true" />
            <span>Repeat Alert</span>
          </button>

          {/* Mute Voice Alerts Toggle */}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setIsVoiceMuted(!isVoiceMuted)}
            aria-pressed={isVoiceMuted}
            aria-label={isVoiceMuted ? 'Unmute obstacle voice warnings' : 'Mute obstacle voice warnings'}
          >
            {isVoiceMuted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
            <span>{isVoiceMuted ? 'Voice Alerts: Muted' : 'Voice Alerts: Spoken'}</span>
          </button>

          {/* Cooldown Settings */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
            <Clock size={16} aria-hidden="true" />
            <label htmlFor="vision-cooldown-select">
              Cooldown:
            </label>
            <select
              id="vision-cooldown-select"
              value={alertCooldownSec}
              onChange={(e) => setAlertCooldownSec(Number(e.target.value))}
              style={{ padding: '0.25rem 0.5rem', borderRadius: 'var(--border-radius-sm)' }}
              aria-label="Obstacle announcement cooldown duration"
            >
              <option value={2}>2s (Frequent)</option>
              <option value={4}>4s (Standard)</option>
              <option value={6}>6s (Relaxed)</option>
            </select>
          </div>

          {/* Real-time Edge AI Performance Badge */}
          {isActive && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.78rem',
                padding: '0.25rem 0.6rem',
                borderRadius: '4px',
                background: 'rgba(56, 189, 248, 0.12)',
                color: '#38bdf8',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                fontWeight: 600,
              }}
              aria-label="Edge AI Inference Metrics"
            >
              <span>⚡</span>
              <span>
                {metrics.latencyMs !== null ? `${metrics.latencyMs}ms inference` : 'Benchmarking...'}
                {metrics.fps !== null ? ` • ~${metrics.fps} FPS` : ''}
              </span>
            </div>
          )}
        </div>

        {/* Camera Viewport & Overlay Canvas */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: '640px',
            minHeight: '260px',
            backgroundColor: '#05080f',
            borderRadius: 'var(--border-radius-md)',
            overflow: 'hidden',
            border: '2px solid var(--border-prominent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Live Video Feed */}
          <video
            ref={videoRef}
            playsInline
            muted
            style={{
              width: '100%',
              height: 'auto',
              display: isActive ? 'block' : 'none',
              objectFit: 'cover',
            }}
          />

          {/* Spatial Visual Zones HUD Overlay (Part A3) */}
          {isActive && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'grid',
                gridTemplateColumns: '35% 30% 35%',
                pointerEvents: 'none',
                border: '1px solid rgba(56, 189, 248, 0.2)',
              }}
              aria-hidden="true"
            >
              <div
                style={{
                  borderRight: '1px dashed rgba(255, 255, 255, 0.15)',
                  padding: '6px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'flex-start',
                }}
              >
                <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '2px 6px', borderRadius: '4px', background: 'rgba(0,0,0,0.65)', color: '#38bdf8' }}>
                  LEFT REGION
                </span>
              </div>
              <div
                style={{
                  borderRight: '1px dashed rgba(255, 255, 255, 0.15)',
                  padding: '6px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'center',
                }}
              >
                <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '2px 6px', borderRadius: '4px', background: 'rgba(0,0,0,0.65)', color: '#10b981' }}>
                  CENTER (AHEAD)
                </span>
              </div>
              <div
                style={{
                  padding: '6px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'flex-end',
                }}
              >
                <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '2px 6px', borderRadius: '4px', background: 'rgba(0,0,0,0.65)', color: '#38bdf8' }}>
                  RIGHT REGION
                </span>
              </div>
            </div>
          )}

          {/* Canvas for Bounding Boxes */}
          <canvas
            ref={canvasRef}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
            }}
          />

          {/* Placeholder when camera is inactive */}
          {!isActive && (
            <div
              style={{
                padding: '2rem 1.5rem',
                textAlign: 'center',
                color: 'var(--text-muted)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.65rem',
              }}
            >
              <Eye size={44} strokeWidth={1.5} aria-hidden="true" />
              <div>
                <strong style={{ display: 'block', fontSize: '1rem', color: 'var(--text-primary)' }}>
                  {activeDemoScene
                    ? `Demo Simulation Active: ${activeDemoScene.label}`
                    : 'AI Camera Vision Inactive'}
                </strong>
                <span style={{ fontSize: '0.85rem' }}>
                  {activeDemoScene
                    ? activeDemoScene.description
                    : 'Click "Start Camera Vision" to begin live object detection, or choose a demo simulation scene below.'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Camera Permission or Hardware Error */}
        {cameraError && (
          <div
            role="alert"
            style={{
              padding: '0.85rem 1rem',
              backgroundColor: 'var(--accent-danger-bg)',
              border: '2px solid var(--accent-danger)',
              borderRadius: 'var(--border-radius-sm)',
              fontSize: '0.9rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
            }}
          >
            <ShieldAlert size={22} color="var(--accent-danger)" aria-hidden="true" />
            <div>
              <strong>Camera Access Notice: </strong>
              <span>{cameraError}</span>
            </div>
          </div>
        )}

        {/* Live Obstacle Alert Banner */}
        {activeAlert && (
          <div
            role="alert"
            aria-live="assertive"
            style={{
              padding: '0.85rem 1rem',
              borderRadius: 'var(--border-radius-sm)',
              backgroundColor:
                activeAlert.alertLevel === 'danger'
                  ? 'var(--accent-danger-bg)'
                  : 'var(--accent-warning-bg)',
              border: `2px solid ${
                activeAlert.alertLevel === 'danger'
                  ? 'var(--accent-danger)'
                  : 'var(--accent-warning)'
              }`,
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
            }}
          >
            <AlertTriangle
              size={24}
              color={activeAlert.alertLevel === 'danger' ? 'var(--accent-danger)' : 'var(--accent-warning)'}
              aria-hidden="true"
            />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>
                {activeAlert.spokenText}
              </div>
              <small style={{ color: 'var(--text-muted)' }}>
                Target: {activeAlert.targetClass} • Estimated Distance: {activeAlert.distance !== null ? `~${activeAlert.distance}m` : 'Unavailable'}
              </small>
            </div>
          </div>
        )}

        {/* List of Detected Objects in View */}
        <div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.5rem' }}>
            Detected Objects in Camera Field ({activeDetections.length})
          </h3>

          {activeDetections.length === 0 ? (
            <p style={{ fontStyle: 'italic', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No objects currently detected in camera view. Note: stairs, walls, and drop-offs cannot be detected. Continue following route instructions cautiously with a mobility aid.
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.65rem' }}>
              {activeDetections.map((item, idx) => {
                const isObstacle = OBSTACLE_CLASSES.has(item.class.toLowerCase());
                return (
                  <div
                    key={idx}
                    style={{
                      padding: '0.65rem 0.85rem',
                      borderRadius: 'var(--border-radius-sm)',
                      backgroundColor: 'var(--bg-surface-elevated)',
                      border: `1px solid ${isObstacle ? 'var(--accent-warning)' : 'var(--border-subtle)'}`,
                      fontSize: '0.88rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.2rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                      <span style={{ textTransform: 'capitalize' }}>{item.class}</span>
                      <span style={{ color: 'var(--primary)' }}>{Math.round(item.score * 100)}%</span>
                    </div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      <strong>Distance: </strong>
                      {item.distance !== null ? `~${item.distance}m (Optical)` : 'Distance estimation unavailable'}
                    </div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                      Position: <strong>{item.zone.toUpperCase()}</strong> • {isObstacle ? '⚠️ Potential Obstacle' : 'ℹ️ Environmental Object'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Synthetic Demo Scenes for Lab Verification - Collapsed by default for clean blind-first UI */}
        <details
          className="advanced-tools-accordion"
          style={{
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--border-radius-sm)',
            padding: '0.65rem 0.85rem',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            <Sparkles size={16} aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />
            {language === 'hi'
              ? 'डेमो सिमुलेशन दृश्य (त्वरित परीक्षण)'
              : 'Demo Simulation Presets (Quick Verification & Testing)'}
          </summary>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.75rem' }}>
            {SYNTHETIC_DEMO_SCENES.map((scene) => (
              <button
                key={scene.id}
                type="button"
                className={`btn ${activeDemoScene?.id === scene.id ? 'btn-primary' : 'btn-secondary'}`}
                style={{ fontSize: '0.82rem', padding: '0.35rem 0.65rem' }}
                onClick={() => handleSelectDemoScene(scene)}
                aria-label={`Test ${scene.label}`}
              >
                {scene.label}
              </button>
            ))}
          </div>
        </details>
      </div>
    </section>
  );
}
