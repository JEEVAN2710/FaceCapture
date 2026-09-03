# 📦 Biometric FaceCapture & KYC Integration Handbook

This repository is structured into two clean, self-contained, and standalone folders for effortless drop-in integration into any project repository:

```
FaceCapture/
│
├── backend/                  # 🖥️ Standalone Node.js / Express / MySQL Backend Service
│   ├── models/               # Pre-downloaded FaceNet & SSD MobileNet neural models
│   ├── src/                  # 128-D Vector Embeddings, PAN OCR Validation & MySQL
│   ├── schema.sql            # Instant MySQL database setup script
│   └── INTEGRATION_GUIDE.md  # Step-by-step backend integration documentation
│
├── frontend/                 # 📱 Standalone React 18 / TypeScript / Vite Client
│   ├── src/                  # MediaPipe FaceMesh, Anti-Spoofing & KYC UI
│   ├── tailwind.config.js    # Biometric UI styles & glow tokens
│   └── INTEGRATION_GUIDE.md  # Step-by-step frontend integration documentation
│
├── README.md                 # Complete System Architecture & Deep-Dive Specs
└── INTEGRATION_GUIDE.md      # This file
```

---

## ⚡ Quick 3-Step Setup

### Step 1: Initialize MySQL Database
```bash
mysql -u root -p < SingleFaceCapture/backend/schema.sql
```

### Step 2: Start the Backend (Port 5000)
```bash
cd SingleFaceCapture/backend
npm install
npm run dev
```

### Step 3: Start the Frontend (Port 5173)
```bash
cd SingleFaceCapture/frontend
npm install
npm run dev -- --host
```

Open `http://localhost:5173` on your PC, or `https://<YOUR_PC_IP>:5173` on your mobile phone on the same Wi-Fi network.

---

## 🔌 How to Drop into Existing Repositories

### Option A: Integrate into an Existing Backend Repository
Read the 👉 **[Backend Integration Guide](file:///SingleFaceCapture/backend/INTEGRATION_GUIDE.md)** for:
* Mounting `/api/pan`, `/api/face-capture`, and `/api/face-verification` into your existing Express/Nest server.
* Running standalone 128-D vector face comparison in pure TypeScript:
  ```typescript
  import { faceComparisonService } from './backend/src';
  const result = await faceComparisonService.compareImages(panBase64, liveBase64);
  ```

### Option B: Integrate into an Existing Frontend Repository
Read the 👉 **[Frontend Integration Guide](file:///SingleFaceCapture/frontend/INTEGRATION_GUIDE.md)** for:
* Embedding the entire 4-step KYC onboarding flow:
  ```tsx
  import { KYCVerificationFlow } from './frontend/src';
  <KYCVerificationFlow />
  ```
* Or embedding just the guided biometric face capture camera:
  ```tsx
  import { SingleFaceCapturePage } from './frontend/src';
  <SingleFaceCapturePage user={user} pan={pan} />
  ```
