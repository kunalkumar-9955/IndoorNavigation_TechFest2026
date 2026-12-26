# AI Indoor Navigation for the Visually Impaired
### Microsoft TechFest 2026 · Official System Documentation & Architectural Specification

[![Android APK](https://img.shields.io/badge/Android%20APK-v1.0.1-success?logo=android&logoColor=white)](android/app/build/outputs/apk/debug/app-debug.apk)
[![Tests Passing](https://img.shields.io/badge/Vitest-188%20passed%20%28100%25%29-brightgreen?logo=vitest&logoColor=white)](src/__tests__)
[![Accessibility](https://img.shields.io/badge/Accessibility-WCAG%202.2%20AAA%20%26%20TalkBack-blue)](src)
[![Edge AI](https://img.shields.io/badge/Inference-Local%20TensorFlow.js%20COCO--SSD-orange?logo=tensorflow)](src/utils/objectDetection.js)

---

## 1. Executive Summary

**AI Indoor Navigation for the Visually Impaired** is a mobile-first, voice-centric Android application built using **React 19, Capacitor 7, and Android Studio**. The project is specifically engineered for blind and low-vision individuals navigating complex multi-floor indoor facilities (campuses, hospitals, transit terminals, and corporate facilities).

Unlike traditional outdoor GPS applications (which suffer from severe multipath signal attenuation indoors), this solution combines **Voice-First interaction, A*/Dijkstra multi-floor topological graph pathfinding, on-device optical obstacle awareness via TensorFlow.js, physical tactile haptic patterns, and dynamic QR positioning checkpoints with automatic route recalculation**.

---

## 2. Core Architectural Pillars

### 2.1 Voice-First User Experience
- **Giant 1-Tap Microphone Touch Target:** Minimum 72px tactile button supporting native `@capacitor-community/speech-recognition` and Web Speech fallback.
- **Bilingual Speech Engine:** Supports fluid English (`en-US`) and Hindi (`hi-IN`) turn-by-turn guidance, arrival announcements, and obstacle warnings.
- **Audio Routing & Hardware Ducking:** Background noises and repetitive alerts are automatically ducked during critical navigation safety announcements.
- **TalkBack & Screen-Reader Optimization:** Fully semantic HTML5 structure with strict `aria-live="assertive"`, `aria-atomic="true"`, and standard focus management for complete TalkBack compatibility.
- **Emergency Stop Navigation:** High-contrast, persistent 1-tap emergency cancel button immediately silences speech and halts guidance with heavy haptic feedback.

### 2.2 On-Device AI Camera Vision & Hazard Awareness
- **Local TensorFlow.js MobileNetV2 COCO-SSD Model:** Runs entirely on-device; video frames are never streamed to remote servers, preserving privacy and enabling 100% offline functionality.
- **Calibrated Pinhole Distance Formulation:**
  
  $$d \approx \frac{f_{\text{px}} \times H_{\text{real}}}{h_{\text{px}}}$$
  
  Utilizes physical object height priors ($H_{\text{person}} = 1.7\text{m}$, $H_{\text{chair}} = 0.85\text{m}$, $H_{\text{table}} = 0.75\text{m}$, $H_{\text{bag}} = 0.45\text{m}$) with calibrated error bounds ($\pm 25\%$ at 1–3m; $\pm 50\%$ beyond 3m).
- **Temporal Persistence Tracker (`DetectionTracker`):** An object must be detected across at least 2 out of 4 consecutive frames with an IoU $\ge 0.45$ before raising an audible alert, eliminating single-frame false-alarm flickers.
- **Intelligent Alert Suppression (`shouldSuppressAlert`):** Prevents repetitive voice spam when stationary, while immediately bypassing cooldown if an obstacle enters critical proximity ($d \le 1.2\text{m}$).
- **Truthful Safety Standard:** Clearly communicates what the model detects (80 COCO classes) versus what it **cannot** detect (stairs, drop-offs, floor edges, bare walls, clear glass). A white cane or mobility aid is explicitly mandated in all guidance.

### 2.3 Dynamic QR Checkpoint Positioning & Recalculation
- **Multi-Format Checkpoint Parser:** Supports colon-delimited strings (`INDOOR_NAV:BUILDING_DEMO:FLOOR_1:ROOM_101`), structured JSON payloads, and URL fragments.
- **Dynamic Recalculation:** Scanning any valid checkpoint along the route updates the verified location, advances remaining instructions, and announces updated distance.
- **Off-Route Detection (`isOffRoute`):** If a user takes a wrong turn and scans an off-path checkpoint, the system alerts the user and recalculates the optimal route to the destination.
- **Destination Arrival:** Automatically triggers celebratory arrival audio and terminates active guidance upon scanning the destination checkpoint.

### 2.4 Facility Management & Printable Checkpoint Generator
- **Accessible Local Admin Panel:** Accessible locally via desktop browser for facility managers.
- **High-Contrast Printable Cards:** Generates printable A4 sheets with High Error Correction (Level H — 30% damage recovery) QR codes.
- **Mounting Standards:** Checkpoint cards include explicit physical placement guidelines (mount 1.2m–1.4m from floor on door frames/handrails with tactile dots).
- **Scan Simulator & JSON Export:** Allows testing routing scenarios without a phone camera and exporting the complete facility checkpoint directory.

---

## 3. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Mobile Runtime** | Android 14+ (API 34), Capacitor 7, Android Studio Gradle |
| **Frontend Framework** | React 19, Vite 8, Lucide React Icons |
| **Computer Vision** | TensorFlow.js 4.22, MobileNetV2 COCO-SSD |
| **Barcode / Positioning** | `html5-qrcode` (Live Camera Scanner), `qrcode` (Generator) |
| **Speech & Haptics** | Web Speech API, Capacitor Speech Recognition, Text-to-Speech, Capacitor Haptics |
| **Routing & Pathfinding**| Dijkstra's Uniform Cost Search, A* Euclidean Heuristic Search |
| **Testing & Quality** | Vitest 5 (190 tests), Oxlint |
| **Release Management** | Express 5, Dropbox API SDK, SHA-256 Checksum Validator |

---

## 4. Verification & Testing Evidence

### 4.1 Automated Test Suite Summary
```text
Test Files  20 passed (20)
     Tests  190 passed (190)
```
- **Coverage Areas:** Optical distance math, multi-language speech routing, navigation lifecycle state machine, wheelchair route accessibility, QR checkpoint parsing/validation, off-route detection, Capacitor Android native integration, backend release integrity, and 100-node graph performance benchmarks.

### 4.2 Linter Verification
```text
Oxlint completes with existing React hook and Fast Refresh warnings.
```

### 4.3 Android Debug APK Artifact
- **File Location:** [`android/app/build/outputs/apk/debug/app-debug.apk`](android/app/build/outputs/apk/debug/app-debug.apk)
- **Version:** `1.0.1` (version code `4`)
- **Size and SHA-256:** Recalculate from the delivered APK after each build; never reuse an old build's values.

---

## 5. Quick Start & Developer Guide

### 5.1 Release and Update Setup

1. Copy `.env.example` to `.env`.
2. Set `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and `ADMIN_SESSION_SECRET` to deployment-specific values.
3. Set `APPLICATION_ID=com.kunal.microsofttechfest2026` unless the Android application ID is intentionally changed.
4. Start the local backend with `npm run server`; start the UI with `npm run dev`.
5. Configure Dropbox only on the server with `DROPBOX_APP_KEY`, `DROPBOX_APP_SECRET`, and `DROPBOX_REFRESH_TOKEN`.
6. APK uploads are inspected using Android `aapt`; configure `ANDROID_SDK_ROOT` (or `ANDROID_AAPT_PATH`) for the backend process.
7. For production, deploy the backend over HTTPS and set `VITE_API_BASE_URL` to that public HTTPS origin. Without it, production online update checks are unavailable.
8. The current fresh debug APK is version `1.0.1` (code `4`); build subsequent APKs with a higher code, for example `.\android\gradlew.bat -p android -PVERSION_CODE=5 -PVERSION_NAME=1.0.2 assembleDebug`.
9. Publish an APK only after verifying `applicationId`, version name/code, signing certificate, SHA-256 checksum, and package availability. The Admin API verifies APK manifest identity and version before upload.
10. For rollback, select the previous source version in Admin, rebuild it with the suggested higher version code, and upload that APK; Android will not install a lower version code over a newer one.
11. Keep the original release keystore. No original signing key was found in the restored workspace. A release APK signed with a different certificate cannot replace an app installed by the old certificate.

Never place Dropbox credentials, administrator passwords, keystore passwords, or keystore files in `VITE_*` variables, source control, or frontend code.

### 5.1 Prerequisites
- **Node.js:** v20.x or later
- **Java Development Kit (JDK):** JDK 17 or JDK 21 (for Android Studio Gradle build)
- **Android Studio:** Ladybug or newer with Android SDK Platform 34+

### 5.2 Local Development Server
```bash
# 1. Install dependencies
npm install

# 2. Run local development Vite server
npm run dev

# 3. Run all unit and integration tests
npm test

# 4. Run Oxlint code inspection
npm run lint
```

### 5.3 Compiling Android APK
```bash
# 1. Build production web assets and sync Capacitor plugins
npm run build
npx cap sync android

# 2. Build debug APK using Gradle wrapper
.\android\gradlew.bat -p android assembleDebug

# Output APK: android/app/build/outputs/apk/debug/app-debug.apk
```

### 5.4 Installing on an Android Device
```bash
# Connect Android device via USB with USB Debugging enabled:
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

---

## 6. Project Directory Layout

```text
├── android/                      # Native Android Studio Capacitor project
│   ├── app/                      # Main application module, manifests, and assets
│   └── build/outputs/apk/debug/  # Compiled app-debug.apk binary
├── docs/                         # Technical documentation & research
│   ├── API_CONTRACTS.md          # REST API contracts for update checking & admin
│   └── VISION_MODELS_AND_HAZARDS_RESEARCH.md # Edge AI & hazard detection research
├── server/                       # Optional release management backend server
│   ├── routes/                   # Admin auth, upload, and update endpoints
│   └── services/                 # Database, Dropbox integration, and checksums
├── src/
│   ├── __tests__/                # 20 Vitest test suites (188 tests)
│   ├── components/               # Accessible React components
│   │   ├── AdminCheckpointManager.jsx # QR generator & printable A4 sheet
│   │   ├── AdminPanel.jsx        # Local desktop developer/admin portal
│   │   ├── CameraVisionPanel.jsx # AI obstacle awareness & live metrics
│   │   ├── LocationSelector.jsx  # Accessible start & destination picker
│   │   ├── NavigationControlHero.jsx # 1-tap navigation guidance controls
│   │   ├── NavigationStatusPanel.jsx # Compact high-contrast status bar
│   │   └── VoiceAssistantPanel.jsx   # Voice-first assistant dialog & onboarding
│   ├── context/                  # Central AppContext & navigation state machine
│   ├── data/                     # Indoor floor map topology (SAMPLE_BUILDING)
│   ├── services/                 # Speech, haptics, voice recognition, update services
│   └── utils/                    # A*/Dijkstra pathfinding, QR parsing, optical distance
└── package.json                  # Dependencies and build scripts
```

---

## 7. Competition & Hackathon Presentation Script

For judges and evaluators, a complete demonstration walkthrough and pitch script is available in the project documentation:
- **Problem Statement:** Blind users cannot rely on GPS indoors; traditional indoor navigation apps are visual maps that visually impaired individuals cannot use.
- **The Solution:** A voice-first, TalkBack-friendly Android app that gives turn-by-turn spoken guidance, detects walking obstacles using edge AI, provides tactile vibration cues for turns, and verifies location via wall-mounted QR checkpoints.
- **Key Innovation:** Zero remote server dependency during navigation, realistic optical distance estimation, and printable high-durability physical QR checkpoints with automated route recalculation.

---
*Created for Microsoft TechFest 2026 · Engineered for Real-World Blind Navigation Accessibility*
