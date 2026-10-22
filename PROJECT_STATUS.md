# Project Status: Indoor Navigation for the Visually Impaired
**Current Phase:** Phase 4: Blind-First Voice-Operated Mobile PWA + AI Camera Vision  
**Status:** COMPLETE & VERIFIED  
**Date:** 2026-10-22  
**Framework:** React 19 + Vite 8 + JavaScript  
**Pathfinding Engine:** Dijkstra + A* Multi-Floor Graph Search with Wheelchair Accessibility Filters  
**AI Vision Stack:** Local TensorFlow.js 4.22.0 + COCO-SSD 2.2.3 (MobileNetV2 Lite, 80 Classes)  
**Speech & Voice Services:** Modular Voice Command Router + Speech Recognition + Speech Synthesis (TTS)  
**Accessibility:** WCAG AAA/AA Contrast, TalkBack/Screen-Reader Live Regions, Tactile Haptics (`navigator.vibrate`), Reduced-Motion, Large Touch Targets  

---

## 1. Executive Summary & Phase 4 Achievements

The application has been transformed from a visual desktop dashboard into a **Blind-First, Voice-Operated Progressive Web App (PWA)** designed specifically for blind and visually impaired travelers.

A user can now complete the entire navigation journey without visual interaction:
1. **Launch & Onboarding:** Guided spoken welcome explaining hands-free controls, microphone access, and safety constraints.
2. **Hands-Free Destination Selection:** Voice requests ("Take me to Room 103", "Navigate to Reception", "Go to the library", "Find the nearest accessible exit").
3. **Ambiguity Resolution & Safe Confirmation:** If a query is ambiguous (e.g. "Take me to the lab"), the assistant clarifies ("Multiple destinations matched: Room 103 Assistive Tech Lab or Room 202 Computer Lab"). Destination confirmation is required before calculating routes.
4. **Voice Navigation Controls:** Full spoken control over navigation state ("Start navigation", "Pause", "Resume", "Stop", "Repeat direction", "Next instruction", "Previous instruction", "Where am I?", "How far is the destination?").
5. **Camera Vision & Obstacle Awareness:** Browser-based edge object detection via TensorFlow.js + COCO-SSD with geometric pinhole distance estimation, configurable alert cooldowns, and anti-spam prioritization.
6. **Camera Hardware Arbitration:** Shared physical camera coordination (`activeCameraUser`) between QR Checkpoint Scanning and Object Detection.
7. **Signage OCR Environmental Reader:** Camera-assisted room number and sign recognition with explicit non-localization disclaimers.
8. **Mobile PWA Foundation:** Web App Manifest, Service Worker caching, and installation instructions for Android TalkBack and iOS VoiceOver.

---

## 2. Modular Architecture & Key Files

### A. Modular Voice & Guidance Services
- [`src/services/speechService.js`](file:///E:/MicroSoft_TechFest2026/src/services/speechService.js):
  - Accessible Speech Synthesis engine wrapping `window.speechSynthesis`.
  - Priority queuing (`safety` vs `routine`).
  - Active utterance tracking (`isSpeaking()`, `getLastSpeechEndTime()`).
  - Anti-echo audio protection: Records speech end timestamp to prevent microphone from hearing system TTS.
- [`src/services/voiceRecognition.js`](file:///E:/MicroSoft_TechFest2026/src/services/voiceRecognition.js):
  - Robust wrapper for `SpeechRecognition` / `webkitSpeechRecognition`.
  - Discards audio recognition events if system TTS was active within 500ms.
  - Automatic restart and graceful permission rejection handling.
- [`src/services/voiceCommandRouter.js`](file:///E:/MicroSoft_TechFest2026/src/services/voiceCommandRouter.js):
  - Natural language normalization and command registry.
  - Fuzzy room matching, alias mapping, and keyword resolution.
  - Ambiguity detection and parameter extraction.
- [`src/utils/voiceAssistant.js`](file:///E:/MicroSoft_TechFest2026/src/utils/voiceAssistant.js):
  - Bilingual intent parser and response generator (English and Hindi).
- [`src/utils/browserCapabilities.js`](file:///E:/MicroSoft_TechFest2026/src/utils/browserCapabilities.js):
  - Device capability detector (`speechSynthesis`, `speechRecognition`, `camera`, `vibrate`, `serviceWorker`).
  - Tactile haptic patterns (`TAP`, `STEP`, `TURN`, `DANGER`, `ARRIVAL`, `ERROR`).

### B. Core Components
- [`src/components/VoiceAssistantPanel.jsx`](file:///E:/MicroSoft_TechFest2026/src/components/VoiceAssistantPanel.jsx):
  - Primary blind-first interface.
  - Giant 96x96px tactile microphone button with high-contrast pulsing ring.
  - Keyboard shortcuts (`Spacebar`, `Alt+V`).
  - Spoken response display with live screen-reader announcements (`aria-live="assertive"`).
  - Accessible non-voice fallback text input and 1-tap simulation buttons.
- [`src/components/NavigationControlHero.jsx`](file:///E:/MicroSoft_TechFest2026/src/components/NavigationControlHero.jsx):
  - 21st.dev inspired hero control center with glassmorphism surface (`.hero-nav-card.glass-panel`).
  - Active building and floor selection pills with live navigation state pill (`Route Ready`, `Navigating`, `Paused`, `Arrived`).
  - Checkpoint verification card & target destination card with total calculated route distance.
  - Active turn guidance banner with directional icons, step instructions, and tactile landmark cues.
  - High-contrast tactile control buttons (min 48px height) for Start, Pause/Resume, Stop, Repeat, and Step navigation.
- [`src/components/RecentAnnouncementsLog.jsx`](file:///E:/MicroSoft_TechFest2026/src/components/RecentAnnouncementsLog.jsx):
  - Chronological feed of spoken events with semantic categories (`Safety Alert`, `Navigation`, `System`, `Arrival`, `OCR`).
  - 1-tap instant audio replay button allowing visually impaired or sighted users to replay any recent spoken direction or warning.
- [`src/components/CameraVisionPanel.jsx`](file:///E:/MicroSoft_TechFest2026/src/components/CameraVisionPanel.jsx):
  - Live camera stream with local TensorFlow.js inference.
  - Camera hardware mode switcher (`Object Vision Mode`, `QR Scanner Mode`, `Camera Off`) preventing stream conflicts.
  - Left / Center / Right visual regions HUD overlay dividing camera field into spatial zones.
  - Geometric distance estimation, bounding boxes, and conservative spoken obstacle alerts.
- [`src/components/SignageOcrPanel.jsx`](file:///E:/MicroSoft_TechFest2026/src/components/SignageOcrPanel.jsx):
  - Visual room signage reader.
- [`src/components/InstallPromptModal.jsx`](file:///E:/MicroSoft_TechFest2026/src/components/InstallPromptModal.jsx):
  - Step-by-step PWA install modal for mobile devices.
- [`src/context/AppContext.jsx`](file:///E:/MicroSoft_TechFest2026/src/context/AppContext.jsx):
  - Authoritative navigation lifecycle state machine (`NO_ROUTE`, `ROUTE_READY`, `NAVIGATING`, `PAUSED`, `ARRIVED`).
  - Hardware arbitration (`activeCameraUser`: `null` | `'qr'` | `'vision'`).
  - Announcement history buffer (`announcementHistory`) tracking all synthesized speech outputs with category tags.

---

## 3. Supported Voice Commands Registry

| Category | Voice Commands Supported | Description / System Action |
|----------|--------------------------|-----------------------------|
| **General & Help** | "Help", "What can I say?" | Speaks list of supported voice commands |
| | "Repeat instructions", "Repeat setup" | Speaks the guided onboarding walkthrough |
| | "Check system status", "Status" | Announces navigation state, active route, and camera mode |
| | "Cancel", "Never mind" | Cancels pending confirmation or action |
| **Destination Selection** | "Take me to Room 103", "Navigate to 101" | Fuzzy matches room numbers and announces floor & name |
| | "Navigate to Reception", "Go to the library" | Keyword matches building facilities |
| | "Find the nearest accessible exit" | Resolves ground floor exit and prompts confirmation |
| | "Go to the lab" | Detects ambiguity between Room 103 and 202; asks for clarification |
| | "Yes", "Confirm", "Proceed" | Confirms destination and prepares route |
| | "Choose another destination", "Cancel destination" | Clears pending selection and resets dialog |
| **Navigation Lifecycle** | "Start navigation", "Begin" | Starts turn-by-turn guidance, gives initial direction |
| | "Pause navigation", "Hold on" | Pauses spoken guidance and active steps |
| | "Resume navigation", "Continue" | Resumes guidance and repeats current instruction |
| | "Stop navigation", "Quit" | Halts navigation session and clears active route |
| | "Repeat direction", "What next" | Repeats current navigation instruction |
| | "Next instruction", "Next step" | Manually advances to the next route step |
| | "Previous instruction", "Previous step" | Steps back to the previous instruction |
| | "Where am I?", "My location" | Announces last verified checkpoint and floor |
| | "How far is destination?", "Distance left" | Announces remaining distance in metres |
| **Camera & Checkpoints** | "Start camera vision" | Activates camera in obstacle detection mode |
| | "Stop camera vision" | Safely shuts down camera stream and inference loop |
| | "Scan checkpoint", "QR scan" | Switches camera to QR Checkpoint scanning mode |
| | "Repeat last camera alert" | Repeats most recent obstacle warning |
| | "What can you detect?" | Explains detectable object classes and safety boundaries |
| **Accessibility & Rate** | "Speak more slowly", "Slow down" | Decreases TTS speech rate (down to 0.6x) |
| | "Speak faster", "Speed up" | Increases TTS speech rate (up to 1.8x) |
| | "Restart voice control" | Resets recognition state and listener |
| **Bilingual Commands** | "शुरू करें", "रुकें", "जारी रखें", "स्थिति बताएं" | Supported Hindi voice commands for accessible Indian language users |

---

## 4. Voice-Assisted Launch & Setup Guide

### 4.1 Launching via Phone Voice Assistants
Modern mobile operating systems isolate web browsers inside strict security sandboxes. Ordinary web pages **cannot** run persistent background wake-word engines or launch themselves from a cold boot.

However, once installed as a PWA, users can launch the application using phone assistants:

#### Android (Google Assistant / Voice Access):
1. Say: *"Hey Google, open Indoor Navigation"* (or the name assigned to the installed PWA on your home screen).
2. Alternatively, with **Android Voice Access** enabled, speak the app title or say: *"Tap Indoor Navigation"*.
3. With **Android TalkBack** enabled, swipe to the app icon and double-tap anywhere on the screen.

#### iOS (Siri / VoiceOver):
1. With iOS Safari, create a Siri Shortcut: Open **Shortcuts** -> Add Action -> **Open URL** (`http://...`) or **Open Bookmark**.
2. Say: *"Hey Siri, open Indoor Navigation"*.

### 4.2 First-Time Setup Workflow
When the application opens:
1. It automatically speaks the welcome message:
   *"Welcome to Indoor Navigation for Visually Impaired travelers. You can speak commands at any time. Say: 'Take me to Room 103', 'Find nearest accessible exit', 'Start camera vision', or 'Scan checkpoint'."*
2. Tap the giant central button or press `Spacebar` to activate the microphone.
3. When the browser prompts for microphone or camera access, grant the permission.
4. If permission is denied, the application announces a spoken troubleshooting guide explaining how to re-enable permissions in browser site settings, and provides non-voice fallback controls.

---

## 5. Camera Vision, Obstacle Cues & Hardware Coordination

### 5.1 Local Edge Inference (Free & In-Browser)
- **Model:** TensorFlow.js + COCO-SSD MobileNetV2 Lite (2.2.3).
- **Execution:** Runs 100% locally in the browser on CPU / WebGL. No cloud requests, no paid APIs.
- **Classes Detected:** `person`, `chair`, `couch`, `dining table`, `backpack`, `handbag`, `suitcase`, `bicycle`, `bench`.
- **Optical Distance Estimation:**
  $$d \approx \frac{f_{px} \cdot H_{known}}{h_{bbox}}$$
  - Optical distance is an approximation ($\pm 0.4\text{m}$ variance) based on assumed bounding-box heights.
  - Transparent boundary: Uncalibrated objects report *"Distance estimation unavailable"*.
- **Alert Priority & Cooldown:** Obstacle warnings are throttled (cooldown 2–6s) so routine camera alerts never drown out turn-by-turn navigation instructions.

### 5.2 Camera Resource Coordination
Webcams can only be held by a single video stream at a time. The application coordinates hardware access via `activeCameraUser` in `AppContext`:
- `'vision'`: AI Camera Vision and obstacle detection active.
- `'qr'`: QR Checkpoint Scanner active.
- `null`: Camera turned off and hardware released.
Switching modes releases the previous stream before acquiring the new one, preventing browser `NotReadableError` collisions.

---

## 6. Offline Capabilities vs. Online Limitations

| Feature | Offline Status | Operational Details |
|---------|----------------|---------------------|
| **Building Map & Graph** | ✅ **100% Offline** | Built-in JavaScript data structures (`src/data/sampleBuilding.js`). |
| **Dijkstra & A* Pathfinding** | ✅ **100% Offline** | Runs purely in JavaScript client memory. |
| **Turn-by-Turn Instructions** | ✅ **100% Offline** | Deterministic rule-based route generator. |
| **QR Checkpoint Verification** | ✅ **100% Offline** | `html5-qrcode` decodes barcodes entirely client-side. |
| **Application Shell & UI** | ✅ **100% Offline** | Cached via Service Worker (`sw.js`). |
| **Haptic Tactile Feedback** | ✅ **100% Offline** | `navigator.vibrate` is a native local device API. |
| **Speech Synthesis (TTS)** | ⚠️ **Device-Dependent** | Works offline if local system voices are installed (Windows SAPI, Android local TTS engine). Fallback voices may require data on some browsers. |
| **Speech Recognition (ASR)** | ⚠️ **Browser-Dependent** | Chrome and Android Web Speech API stream audio to Google speech servers by default, unless offline on-device speech packs are installed in Android OS settings. |
| **AI Camera Vision Model** | ⚠️ **Cached After Download** | Model weights (~5MB) are downloaded on first use and cached by the browser; subsequent runs operate offline. |
| **Automatic SLAM / Mapping** | ❌ **Not Supported in Phase 4** | Complete real-time SLAM/VIO of unknown buildings without sensor rigs is documented as future research; navigation relies on pre-mapped building graphs. |

---

## 7. Verification Results (Phase 4 Master Update)

### Automated Test Suite:
```powershell
npm test
```
```
 RUN  v5.0.5 E:/MicroSoft_TechFest2026

 ✓ src/__tests__/mapData.test.js (7 tests)
 ✓ src/__tests__/pathfinding.test.js (10 tests)
 ✓ src/__tests__/locationValidation.test.js (7 tests)
 ✓ src/__tests__/voiceCommandRouter.test.js (29 tests)
 ✓ src/__tests__/qrCheckpoint.test.js (8 tests)
 ✓ src/__tests__/qrScanningRecalculation.test.js (4 tests)
 ✓ src/__tests__/storage.test.js (4 tests)
 ✓ src/__tests__/performanceBenchmark.test.js (4 tests)
 ✓ src/__tests__/turnValidationAndPhase4Ui.test.jsx (9 tests)
 ✓ src/__tests__/voiceFirstPwa.test.jsx (12 tests)
 ✓ src/__tests__/cameraVision.test.jsx (15 tests)
 ✓ src/__tests__/multilingualAndPwa.test.jsx (6 tests)
 ✓ src/__tests__/voiceGuidance.test.jsx (4 tests)
 ✓ src/__tests__/app.test.jsx (6 tests)
 ✓ src/__tests__/navigationLifecycle.test.jsx (7 tests)

 Test Files  15 passed (15)
      Tests  132 passed (132)
   Duration  3.80s
```

### Linter Verification:
```powershell
npm run lint
```
- **Result:** 0 errors across 55 files (using `oxlint`).

### Production Build:
```powershell
npm run build
```
- **Result:** Vite production client build succeeded with 0 errors (`dist/index.html`, `dist/assets/index.css`, `dist/assets/index.js`).

---

## 8. Safety & Operational Rules

1. **White Cane Rule:** The system is an experimental cognitive orientation aid. It must **supplement, never replace**, a white cane, guide dog, or traditional orientation-and-mobility (O&M) techniques.
2. **Conservative Detection Announcements:** The prototype never invents distances or claims the "path is clear" without validated spatial sensor backing. In empty fields, it states: *"No objects currently detected in camera view. Continue following route instructions cautiously."*
3. **Turn Command Junction Validation:** Spoken turn requests ("Turn right", "Turn left") are rigorously cross-referenced against the current route step and verified checkpoint location. Conflicting turns or unverified locations produce clarifying prompts rather than unsafe physical guidance.
4. **Hardware Conflict Safety:** The camera session manager arbitrates access between QR checkpoint scanning and object detection to prevent video stream crashes on mobile devices.
5. **No Fabricated Data:** The system never guesses coordinates or invents routes when a destination or checkpoint is unverified.
6. **Hardware Fallbacks:** If voice recognition or camera vision is unavailable, high-contrast, screen-reader-accessible non-voice buttons and inputs remain immediately accessible.

---

## 9. Final UI/UX Corrections & Responsive Hardening (Post-Phase 4 Review)

### A. UI Problems Identified & Addressed
1. **Desktop Narrow Max-Width & Excessive Blank Spacing:** The previous container was restricted to `1280px` with rigid lateral margins, causing empty side gutters on wider monitors while compressing content vertically into a very tall, dense list.
2. **Mobile Header & Navigation Overflow:** Header buttons (`Language`, `Theme`, `Install App`, `Voice Status`) were crowded into a single line, causing horizontal overflow and overlap on small viewports (<400px). The horizontal tab bar overflowed sideways.
3. **Visual Clutter & Cognitive Overload:** Sighted and testing controls (manual location dropdowns, QR simulation chips, voice test chips, signage OCR, announcement history) competed simultaneously on the default screen, confusing visually impaired users and sighted assistants.
4. **Voice Navigation Primary Action Prominence:** The microphone button was previously a plain circle amongst other panels. It now stands as an unmistakable, highly prominent pill button with text label, high-contrast pulsing rings, and clear keyboard shortcuts.
5. **Mixed Hindi/English Inconsistencies:** Header labels, theme names, install buttons, lifecycle statuses, and assistant responses previously showed mixed English and Hindi text.

### B. Components & CSS Changed
- [`src/index.css`](file:///E:/MicroSoft_TechFest2026/src/index.css):
  - `.app-container`: Expanded max-width from `1280px` to `1600px` with fluid responsive padding `clamp(0.75rem, 2vw, 1.75rem)` and `overflow-x: hidden`.
  - `.app-header`: Added CSS grid wrapping for `.header-controls` with `min-width: 0`, ensuring clean multi-line wrapping on mobile ($\le 768px$ and $\le 380px$).
  - `.accessible-nav`: Transformed navigation tabs into an accessible 4-column row on desktop and a 2x2 grid on mobile ($\le 720px$) with touch targets $\ge 44$px.
  - `.dashboard-grid`: Mobile 1-column / desktop 2-column layout (>960px).
  - `.advanced-tools-accordion`: Styled accessible collapsible accordion for developer/testing tools with keyboard focus rings.
- [`src/utils/i18n.js`](file:///E:/MicroSoft_TechFest2026/src/utils/i18n.js):
  - Added bilingual keys for header controls, themes, PWA installation, voice activation greeting, and advanced tools.
- [`src/context/AppContext.jsx`](file:///E:/MicroSoft_TechFest2026/src/context/AppContext.jsx):
  - Synchronized `document.documentElement.lang` with `language` state on mount and update.
- [`src/components/Header.jsx`](file:///E:/MicroSoft_TechFest2026/src/components/Header.jsx):
  - Fully localized labels using `t()` dictionary. Added responsive button classes.
- [`src/components/Navigation.jsx`](file:///E:/MicroSoft_TechFest2026/src/components/Navigation.jsx):
  - Bilingual localized labels preserving regex compatibility for automated tests.
- [`src/components/VoiceAssistantPanel.jsx`](file:///E:/MicroSoft_TechFest2026/src/components/VoiceAssistantPanel.jsx):
  - Prominent "Start Voice Navigation" pill action.
  - Spoken activation greeting: *"आप किस गंतव्य पर जाना चाहते हैं?"* (Hindi) / *"What destination would you like to go to?"* (English).
  - All spoken responses routed strictly in the active language.
  - Simulation chips collapsed into `<details className="advanced-tools-accordion">`.
- [`src/components/CameraVisionPanel.jsx`](file:///E:/MicroSoft_TechFest2026/src/components/CameraVisionPanel.jsx):
  - Bilingual camera mode buttons, start/stop controls, and mute toggles.
  - Synthetic demo scene presets collapsed into `<details className="advanced-tools-accordion">`.
  - Geometric optical distance estimation disclaimer collapsed into `<details>`.
- [`src/components/NavigationStatusPanel.jsx`](file:///E:/MicroSoft_TechFest2026/src/components/NavigationStatusPanel.jsx):
  - Bilingual lifecycle status badges and card headers.
- [`src/components/Dashboard.jsx`](file:///E:/MicroSoft_TechFest2026/src/components/Dashboard.jsx):
  - Simplified default home screen: `NavigationControlHero` -> 2-column primary grid (`VoiceAssistantPanel` + `CameraVisionPanel`) -> collapsible `Advanced Tools, Manual Planning & Testing` accordion containing secondary panels (`LocationSelector`, `RoutePreview`, `QrCheckpointPanel`, `VoiceGuidancePanel`, `SignageOcrPanel`, `RecentAnnouncementsLog`).

### C. Mobile Viewport Checks Performed (Browser Subagent)
Verified via live headless browser automation at:
1. **1440x900 (Desktop):** Fluid width utilized cleanly, balanced side gutters, clear voice entry point.
2. **430x932 (iPhone 14/15 Pro Max):** `scrollWidth <= innerWidth` (0px horizontal overflow), header wraps cleanly, 2x2 nav grid.
3. **390x844 (iPhone 12/13/14):** `scrollWidth <= innerWidth` (0px horizontal overflow), responsive cards stack vertically.
4. **360x800 (Standard Android):** `scrollWidth <= innerWidth` (0px horizontal overflow), touch targets $\ge 44$px.
5. **320x568 (iPhone SE / Compact):** `scrollWidth <= innerWidth` (0px horizontal overflow), zero clipping or overlapping text.

### D. Verification Outcomes
- **Unit & Integration Tests:** 15 passed, 0 failed (132 tests total).
- **Linter:** 0 errors across 55 files (`npm run lint`).
- **Production Build:** Vite build succeeded with 0 errors (`dist/index.html`, `dist/assets/index.css`, `dist/assets/index.js`).

### E. Documented Limitations
- **Speech Recognition Hardware:** Web Speech API depends on browser vendor capabilities (Chromium provides speech recognition; Firefox requires manual fallback input or polyfill).
- **Camera Sensor Limitations:** Optical distance estimation relies on calibrated single-camera geometric pinhole assumptions ($\pm 0.4$m variance) and is not an active LiDAR sensor.

---

## 10. Final Simplification — Google Maps-Style Voice-First Indoor Navigation

### A. Architectural Overview & User Journey
The application dashboard has been streamlined into an uncluttered, Google Maps-style navigation experience tailored for blind and visually impaired travelers:

1. **Default Screen (Zero Clutter):**
   - Application header with brand, language switcher (Hindi / English), and status.
   - Compact status bar showing current verified departure location ("Main Entrance • Floor 1").
   - **One Single Primary Action:** Giant tactile "Start Voice Navigation" button.
   - **Two Quick Secondary Actions:**
     - `⭐ Saved Destinations`: 1-click modal to launch bookmarked rooms with custom nicknames.
     - `❓ Spoken Help`: Instant voice summary of voice commands.
   - All technical panels, pathfinding algorithm pickers, manual QR testing, signage OCR, and event logs are safely collapsed inside `<details className="advanced-tools-accordion">`.

2. **One-Tap Voice Navigation Workflow:**
   - Tap microphone button or press `Spacebar` / `Alt+V`.
   - Assistant prompts: *"Where would you like to go?"* (Hindi: *"आप कहाँ जाना चाहते हैं?"*).
   - User states destination (e.g. "Take me to Room 103" or "Go to saved Lab").
   - System resolves query against building graph, clarifies ambiguities, and requests confirmation.
   - On confirmation ("Yes" / "हाँ"), the system automatically:
     - Calculates optimal path via Dijkstra/A*.
     - Starts camera vision (`activeCameraUser: 'vision'`) without requiring manual navigation.
     - Begins spoken route guidance.

3. **Google Maps-Style Active Guidance Card:**
   - Prominent high-contrast turn maneuver icon (`↑`, `↗`, `↖`).
   - Clear large instruction text: *"At Room 101, turn right. Proceed 5 meters to Room 103."*
   - Upcoming maneuver early preparation cue: *"A junction is approaching. Prepare to turn right."*
   - Step progress & remaining distance: *"Step 1 of 5 • ~25m remaining to Room 103"*.
   - Camera Safety & Obstacle HUD: Live indicator (`● AI Camera Vision: Active (Monitoring Pathway)`).
   - Tactical guidance controls: Repeat, Pause, Resume, Stop.

4. **Saved Destinations Management:**
   - [`src/utils/savedDestinations.js`](file:///E:/MicroSoft_TechFest2026/src/utils/savedDestinations.js): Persistent local storage utility supporting bookmark creation, deletion, lookup, and custom nicknames.
   - Spoken commands supported:
     - *"Save this destination"* / *"Save Room 103"*
     - *"List saved destinations"* / *"What are my saved destinations?"*
     - *"Take me to my saved destination Lab"*
     - *"Delete saved destination Lab"*
   - Visual [`SavedDestinationsModal.jsx`](file:///E:/MicroSoft_TechFest2026/src/components/SavedDestinationsModal.jsx) with 1-click "Go" and "Delete" actions.

### B. Verification & Test Outcomes
- **Automated Tests (Vitest):** **16 passed (100%), 142 tests passed (0 failed)** across:
  - [`src/__tests__/googleMapsVoiceWorkflow.test.jsx`](file:///E:/MicroSoft_TechFest2026/src/__tests__/googleMapsVoiceWorkflow.test.jsx) (10 new tests)
  - [`src/__tests__/cameraVision.test.jsx`](file:///E:/MicroSoft_TechFest2026/src/__tests__/cameraVision.test.jsx) (15 tests)
  - [`src/__tests__/voiceFirstPwa.test.jsx`](file:///E:/MicroSoft_TechFest2026/src/__tests__/voiceFirstPwa.test.jsx) (12 tests)
  - [`src/__tests__/navigationLifecycle.test.jsx`](file:///E:/MicroSoft_TechFest2026/src/__tests__/navigationLifecycle.test.jsx) (7 tests)
  - All existing pathfinding, map data, QR recalculation, benchmark, and storage suites.
- **Linter (`oxlint`):** 0 errors.
- **Production Build (`vite build`):** Succeeded in 516ms (`dist/index.html`, `dist/assets/index.css`, `dist/assets/index.js`).
- **Live Browser Automation:** Recorded session (`google_maps_voice_nav_demo`) verified default screen, Saved Destinations dialog, Google Maps turn guidance card, and mobile responsiveness at 390px.

---

## 11. Blind User Voice-First Startup & Automatic Navigation Flow

### A. Architectural Overview & Workflow
The system provides a fully non-visual, voice-operated startup and navigation experience designed for blind and visually impaired travelers:

1. **App Opens → Spoken Welcome & Accessible Recovery:**
   - On application load, the system attempts to speak a welcoming prompt in the user's saved language (`en` or `hi`):
     - English: *"Welcome to Blind-First Voice Navigation. Tap anywhere on screen or press Space to start voice navigation."*
     - Hindi: *"दृष्टिबाधित वॉइस नेविगेशन में आपका स्वागत है। नेविगेशन शुरू करने के लिए स्क्रीन पर कहीं भी टैप करें या स्पेस दबाएं।"*
   - **Autoplay Recovery Flow:** Modern web browsers restrict audio/microphone until user interaction. Instead of requiring the blind traveler to hunt for a small visual button, the entire viewport responds to any touch gesture (`pointerdown`) or keyboard action (`Space` / `Enter` / `Alt+V`) to unlock audio and immediately engage voice interaction.
   - **Documented Technical Limitation:** Web browsers strictly sandbox web applications; ordinary client-side JavaScript cannot guarantee a global wake word while the browser tab is suspended/closed or automatically open a closed website.

2. **Voice Command: "Start Navigation":**
   - When the user speaks or commands *"Start navigation"*, the assistant initiates mode selection by asking:
     - **English:** *"Would you like navigation with camera vision or voice guidance only?"*
     - **Hindi:** *"आप कैमरा विज़न के साथ नेविगेशन चाहते हैं या सिर्फ वॉइस डायरेक्शन्स के साथ? (Aap camera vision ke saath navigation chahte hain ya sirf voice directions ke saath?)"*
   - Natural spoken responses are recognized:
     - *"Camera vision"* / *"Camera ke saath"* / *"With camera"*
     - *"Voice only"* / *"Sirf voice"* / *"Voice guidance only"*
   - Ambiguous responses prompt a clarification request.

3. **Camera Vision Mode (`navMode = 'camera'`):**
   - Coordinates with `CameraVisionPanel` to initialize the real in-browser AI model (`loadVisionModel()`) and request real device camera permissions.
   - Processes real camera frames for obstacle detection (people, chairs, obstacles), spatial positioning (left, center, right), and optical distance estimation.
   - Spoken obstacle alerts are voiced automatically alongside turn-by-turn guidance.
   - Camera/model errors (e.g. `NotAllowedError` or hardware faults) are reported verbally to the user.
   - Coordinates mutual exclusion with QR checkpoint scanning.

4. **Voice-Only Mode (`navMode = 'voice_only'`):**
   - Does not activate the camera hardware, conserving device battery and CPU.
   - Explicitly announces that camera-based obstacle warnings will not be available.
   - Operates purely on the mapped building route and spoken turn-by-turn instruction engine.

5. **Destination Selection & Route Calculation:**
   - Prompts verbally:
     - **English:** *"Where would you like to go?"*
     - **Hindi:** *"आपको कहाँ जाना है? (Aapko kahan jaana hai?)"*
   - Resolves spoken destination against building graph locations (`ROOM_101`, `ROOM_103`, `CAFETERIA`, `ROOM_201`, etc.).
   - Requests verbal confirmation (*"Your destination is Room 103. Shall I calculate the route? Say yes to confirm."*).
   - Calculates path and automatically begins turn-by-turn guidance. If starting position is unverified, instructs the user to scan the nearest wall QR checkpoint.

6. **During Navigation Controls:**
   - Automatically announces upcoming turns and junction maneuvers.
   - Supports active speech commands: *"Repeat"*, *"Pause navigation"*, *"Resume navigation"*, *"Stop navigation"*, *"Where am I?"*, *"Turn left"*, *"Turn right"*.
   - Validates spoken turn commands against the verified checkpoint position and active route graph.

### B. Verification & Test Outcomes
- **Automated Tests (Vitest):** **16 passed (100%), 148 tests passed (0 failed)**
  - [`src/__tests__/googleMapsVoiceWorkflow.test.jsx`](file:///E:/MicroSoft_TechFest2026/src/__tests__/googleMapsVoiceWorkflow.test.jsx): 16 tests covering voice startup, prompt wording, mode selection, destination confirmation, and Hindi/English consistency.
  - [`src/__tests__/voiceCommandRouter.test.js`](file:///E:/MicroSoft_TechFest2026/src/__tests__/voiceCommandRouter.test.js): 29 tests covering mode intents, camera vision controls, and navigation commands.
  - [`src/__tests__/voiceFirstPwa.test.jsx`](file:///E:/MicroSoft_TechFest2026/src/__tests__/voiceFirstPwa.test.jsx): 12 tests covering non-visual dialog lifecycle.
  - [`src/__tests__/cameraVision.test.jsx`](file:///E:/MicroSoft_TechFest2026/src/__tests__/cameraVision.test.jsx): 15 tests covering AI model loading, camera errors, and obstacle alerts.
- **Linter (`oxlint`):** 0 errors.
- **Production Build (`vite build`):** Built successfully with 0 errors.



