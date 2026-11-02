# Android APK Build & Installation Guide (Microsoft TechFest 2026)

This document provides complete instructions for building, running, and installing the **Indoor Navigation AI** Android APK on physical devices and emulators using Capacitor and Android Studio.

---

## 1. Environment & Prerequisites

The project is preconfigured and integrated directly inside `E:\MicroSoft_TechFest2026`.

### Verified Tooling on System:
- **Android SDK:** `C:\Users\Kunal Kumar\AppData\Local\Android\Sdk`
  - Platforms: Android 35 (`android-35`), Android 34, Android 33
  - Build Tools: `34.0.0`
- **JDK:** `C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot` (Microsoft Build of OpenJDK 21 LTS)
- **Android Studio:** `C:\Program Files\Android\Android Studio`
- **Gradle:** `8.11.1` via Gradle Wrapper (`gradlew.bat`)
- **Capacitor Core & Android:** `7.6.9`

---

## 2. Verified APK Deliverable

- **Package Name (App ID):** `com.kunal.microsofttechfest2026`
- **Application Name:** `Indoor Navigation AI`
- **Build Type:** Debug APK
- **Verified Output File:**  
  `E:\MicroSoft_TechFest2026\android\app\build\outputs\apk\debug\app-debug.apk`
- **Binary Size:** ~5.3 MB

---

## 3. How to Build the APK via Command Line

Whenever you make frontend changes in React/Vite, run:

```powershell
# 1. Build Vite frontend bundle
npm run build

# 2. Sync web assets into Android project
npx cap sync android

# 3. Set JDK 21 environment and compile APK
$env:JAVA_HOME = "C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot"
.\android\gradlew.bat -p android assembleDebug
```

Or using the npm helper script:
```powershell
npm run cap:build
```

---

## 4. How to Open the Project in Android Studio

To launch the native project inside Android Studio:

```powershell
npm run cap:open
```
*Alternatively, launch Android Studio manually, select **Open**, and choose folder: `E:\MicroSoft_TechFest2026\android`.*

---

## 5. Installing the APK on a Physical Android Phone

### Option A: Via ADB (USB Debugging)
1. Enable **Developer Options** and **USB Debugging** on your Android phone.
2. Connect your phone to your computer via USB cable.
3. Open PowerShell and run:
   ```powershell
   & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r android\app\build\outputs\apk\debug\app-debug.apk
   ```
4. The app **Indoor Navigation AI** will appear directly in your phone's app drawer!

### Option B: Direct File Transfer
1. Copy `android\app\build\outputs\apk\debug\app-debug.apk` to your phone via USB cable, Google Drive, WhatsApp, or local network.
2. On your phone, tap `app-debug.apk` in your Files / Downloads app.
3. If prompted, allow "Install unknown apps" for your file manager.
4. Tap **Install** and open **Indoor Navigation AI**.

---

## 6. Native Features & Accessibility Highlights

1. **Hardware Camera AI Obstacle Vision:**
   - Real-time TensorFlow.js `COCO-SSD` model running inference on actual camera frames.
   - Pinhole optical geometric distance estimation.
   - Dual-mode coordination with QR scanner ensuring mutual exclusion.
2. **Hybrid Voice Recognition:**
   - Native Android Speech Recognition via `@capacitor-community/speech-recognition` with Google Speech Services support.
   - Automatic microphone permission request and fallback to Web Speech API when run in browsers.
3. **Multilingual Speech Guidance:**
   - Complete Hindi (`hi-IN`) and English (`en-US`) text-to-speech with priority queuing.
4. **Tactile Haptic Feedback:**
   - Hardware vibration cues via `@capacitor/haptics` for directional turns (left/right/straight), obstacle warnings, and destination arrival.
5. **Android Hardware Controls:**
   - Physical Back button intercepts active navigation with safety confirmation.
   - Background/foreground lifecycle pauses camera stream to conserve battery.
