# 🛠️ Backend Integration Guide

This guide explains how to drop and integrate the **SingleFaceCapture Backend** into any new or existing Node.js / Express repository.

---

## 📦 What's Inside the `backend/` Folder

```
backend/
├── models/                     # Pre-downloaded FaceNet & SSD MobileNet neural weights
│   ├── ssd_mobilenetv1_model-weights_manifest.json
│   ├── face_recognition_model-weights_manifest.json
│   └── ... (WASM / TFJS weight shards)
├── src/
│   ├── services/
│   │   ├── faceComparisonService.ts   # 128-D Vector Embeddings & FaceNet matching
│   │   ├── panValidationService.ts    # Tesseract OCR & Indian PAN card validation
│   │   ├── imageEnhancerService.ts    # CLAHE, Denoising & Lanczos-3 super-resolution
│   │   ├── panService.ts              # Document storage & metadata handling
│   │   ├── faceCaptureService.ts      # Live biometric portrait persistence
│   │   └── verificationService.ts     # KYC verification state machine
│   ├── repositories/                  # MySQL query layer (CRUD)
│   ├── routes/                        # Express API route handlers
│   ├── config/database.ts             # MySQL2 connection pool
│   ├── server.ts                      # Standalone Express application
│   └── index.ts                       # Module exports entry point
├── schema.sql                         # MySQL database tables definition
├── package.json
└── .env.example
```

---

## 🚀 Option 1: Run as a Standalone Microservice

If you want to run this backend as an independent authentication / KYC microservice:

### Step 1: Initialize Database
Run `schema.sql` against your MySQL database:
```bash
mysql -u root -p < schema.sql
```

### Step 2: Configure Environment (`.env`)
Create a `.env` file from `.env.example`:
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# MySQL Configuration
DB_HOST=localhost
DB_PORT=3306
DB_NAME=face_capture_db
DB_USER=root
DB_PASSWORD=YOUR_MYSQL_PASSWORD
```

### Step 3: Install & Start
```bash
npm install
npm run dev
```
The API is now live on `http://localhost:5000` (and `http://0.0.0.0:5000` for LAN/mobile clients).

---

## 🔌 Option 2: Mount into an Existing Express Application

If you already have an existing Express backend and want to add Biometric Face Matching & PAN Verification to it:

### Step 1: Copy Required Files
Copy the following into your backend repo:
1. `backend/models/` $\rightarrow$ copy to your project root or `assets/models/`.
2. `backend/src/services/` $\rightarrow$ copy into your services directory.
3. `backend/src/repositories/` $\rightarrow$ copy into your repositories directory.
4. `backend/src/routes/` $\rightarrow$ copy into your routes directory.

### Step 2: Install Required Dependencies
```bash
npm install @tensorflow/tfjs @tensorflow/tfjs-backend-wasm @vladmandic/face-api sharp mysql2 tesseract.js cors helmet dotenv
```

### Step 3: Mount Routes in your `app.ts` / `server.ts`
```typescript
import express from 'express';
import {
  userRoutes,
  panRoutes,
  faceCaptureRoutes,
  verificationRoutes,
  healthRoutes,
  livenessRoutes,
  faceComparisonService,
  initDatabaseConnection,
} from './path/to/SingleFaceCapture/backend/src';

const app = express();
app.use(express.json({ limit: '35mb' }));

// Mount KYC & Face Capture API endpoints
app.use('/api/users', userRoutes);
app.use('/api/pan', panRoutes);
app.use('/api/face-capture', faceCaptureRoutes);
app.use('/api/face-verification', verificationRoutes);
app.use('/api/liveness', livenessRoutes);
app.use('/api/health', healthRoutes);

// Initialize DB and AI models on server startup
app.listen(5000, async () => {
  await initDatabaseConnection();
  await faceComparisonService.initModels();
  console.log('KYC Backend Ready on port 5000');
});
```

---

## 🧠 Option 3: Call Face Comparison as a Pure TypeScript Service

You can import `faceComparisonService` directly in your code without HTTP routes:

```typescript
import { faceComparisonService } from './services/faceComparisonService';

// Initialize FaceNet models once at app startup
await faceComparisonService.initModels();

// Compare PAN card document photo against live webcam capture
const result = await faceComparisonService.compareImages(
  panImageBase64OrBuffer,
  liveWebcamCaptureBase64OrBuffer
);

console.log(result.matchScore);        // e.g. 88.5 (%)
console.log(result.matched);           // true / false (threshold: 80.0%)
console.log(result.euclideanDistance); // e.g. 0.42 (128-D vector distance)
console.log(result.panCroppedFace);    // Base64 thumbnail of cropped PAN face
```

---

## 📑 API Endpoints Summary

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/users` | `POST` | Create a user record (`{ fullName, email }`) |
| `/api/pan/upload` | `POST` | Upload and validate PAN card image via OCR |
| `/api/face-capture` | `POST` | Save verified live biometric photo |
| `/api/face-verification` | `POST` | Trigger 128-D FaceNet biometric matching |
| `/api/face-verification/:id` | `GET` | Fetch verification score & match decision |
| `/api/health` | `GET` | Health check for MySQL & AI services |
