# Release Management & Distribution API Contracts (Microsoft TechFest 2026)

This document specifies the server-side API contracts, release metadata schemas, authorization model, and Dropbox storage integration.

---

## 1. Authentication & Security Architecture

All administrative release endpoints under `/api/admin/*` require server-side authorization.

### Authentication Scheme:
- **Header:** `Authorization: Bearer <signed_session_token>`
- **Token Format:** Cryptographic HMAC-SHA256 signed session token (`payload.signature`)
- **Session Duration:** 12 Hours (`43200` seconds)
- **Timing-Attack Resistance:** Enforced via `crypto.timingSafeEqual()`
- **Audit Logging:** Every login attempt (success or failure) and privileged administrative action (upload, publish, rollback) is permanently recorded in `server/data/audit_log.json`.

---

## 2. Release Metadata Schema

```typescript
interface ReleaseRecord {
  id: string;                         // Unique ID (e.g., "rel_1792736136780_1")
  applicationId: string;              // "com.kunal.microsofttechfest2026"
  versionName: string;                // Semantic version (e.g., "1.0.0", "1.1.0")
  versionCode: number;                // Monotonically increasing positive integer (e.g., 1, 2)
  releaseChannel: 'stable' | 'beta' | 'nightly';
  minSupportedVersionCode: number;    // Older clients below this code must perform a mandatory update
  isMandatory: boolean;               // True if the update is strictly required
  changelog: string[];                // User-facing list of features and bug fixes
  apkFileName: string;                // Uploaded APK binary filename
  downloadUrl: string;                // Direct download URL (Dropbox direct link or server download)
  sha256: string;                     // 64-character lowercase SHA-256 cryptographic checksum
  fileSize: number;                   // Size of the APK in bytes
  storageProvider: 'dropbox_cloud' | 'local_staging_storage';
  isMockStorage: boolean;             // False when Dropbox is live; True when in local staging
  status: 'published' | 'draft' | 'archived' | 'rolled_back';
  rollbackReason?: string;            // Documented reason if rolled back
  createdAt: string;                  // ISO 8601 timestamp
  updatedAt: string;                  // ISO 8601 timestamp
  publishedAt: string | null;         // ISO 8601 timestamp
  createdBy: string;                  // Admin username or system process
}
```

---

## 3. Administrator Endpoints (`/api/admin`)

### `POST /api/admin/login`
- **Description:** Authenticates administrator credentials.
- **Request Body:**
  ```json
  {
    "username": "admin",
    "password": "TechFest2026!Admin"
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "token": "eyJ1c2VybmFtZSI6ImFkbWluIi...<signature>",
    "user": { "username": "admin", "role": "admin" },
    "expiresIn": 43200
  }
  ```

### `GET /api/admin/status`
- **Header:** `Authorization: Bearer <token>`
- **Description:** Returns storage provider status (Dropbox Live vs Local Mock Mode) and repository statistics.
- **Response `200 OK`:**
  ```json
  {
    "serverTime": "2026-10-23T06:20:31.302Z",
    "dropbox": {
      "status": "unconfigured_mock_mode",
      "provider": "local_staging_storage",
      "configured": false,
      "folderPath": "/IndoorNavReleases",
      "message": "Dropbox API credentials are not set in .env. Operating in Safe Local Storage Mock Mode for development.",
      "requiredEnvVars": ["DROPBOX_APP_KEY", "DROPBOX_APP_SECRET", "DROPBOX_REFRESH_TOKEN"]
    },
    "stats": {
      "totalReleases": 1,
      "publishedReleases": 1,
      "totalAuditEntries": 1
    }
  }
  ```

### `GET /api/admin/releases`
- **Header:** `Authorization: Bearer <token>`
- **Description:** Retrieves all releases across all statuses and channels.

### `POST /api/admin/releases/upload`
- **Header:** `Authorization: Bearer <token>`
- **Content-Type:** `multipart/form-data`
- **Fields:**
  - `apk`: Binary file (must have `.apk` extension)
  - `versionName`: string (e.g., `"1.1.0"`)
  - `versionCode`: integer (e.g., `2`)
  - `releaseChannel`: `"stable"` | `"beta"` | `"nightly"`
  - `minSupportedVersionCode`: integer (e.g., `1`)
  - `isMandatory`: boolean
  - `publishImmediately`: boolean
  - `changelog`: string or multiline text
- **Behavior:**
  1. Validates metadata schema.
  2. Generates SHA-256 hash server-side.
  3. Uploads to Dropbox Cloud if configured, or saves to local staging.
  4. Records entry in database and creates an audit log entry.

### `POST /api/admin/releases/:id/publish`
- **Header:** `Authorization: Bearer <token>`
- **Description:** Marks a draft or archived release as active on its channel, automatically archiving previous active releases.

### `POST /api/admin/releases/:id/rollback`
- **Header:** `Authorization: Bearer <token>`
- **Request Body:** `{ "reason": "Discovered critical bug" }`
- **Description:** Immediately rolls back the release, reverts to the previous highest version code, and logs the action.

### `GET /api/admin/audit-logs`
- **Header:** `Authorization: Bearer <token>`
- **Description:** Fetches historical audit log entries with timestamps, admin usernames, IP addresses, and action payloads.

---

## 4. Public Release & Client Endpoints (`/api/releases`)

### `GET /api/releases/latest?channel=stable`
- **Description:** Returns the current published release metadata for the requested channel.
- **Response `200 OK`:**
  ```json
  {
    "release": {
      "id": "rel_prod_100",
      "versionName": "1.0.0",
      "versionCode": 1,
      "releaseChannel": "stable",
      "minSupportedVersionCode": 1,
      "isMandatory": false,
      "changelog": ["..."],
      "downloadUrl": "http://localhost:3001/api/releases/download/indoor-navigation-v1.0.0.apk",
      "sha256": "361cee7a5baa421ef81f7035aae4e295a51284e08bb0704e54c23c081b29eb7b",
      "fileSize": 5301413,
      "publishedAt": "2026-10-23T11:22:35.000Z"
    }
  }
  ```

### `GET /api/releases/check?versionCode=1&channel=stable`
- **Description:** Checks whether an update is available for the calling client.
- **Response `200 OK`:**
  ```json
  {
    "updateAvailable": false,
    "isMandatory": false,
    "clientVersionCode": 1,
    "latestVersionCode": 1,
    "latestVersionName": "1.0.0",
    "release": null
  }
  ```

### `GET /api/releases/download/:filename`
- **Description:** Streams the raw APK binary for direct client installation in development or local staging mode.
