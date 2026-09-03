# 📸 FaceCapture - iPhone-Style Guided Face Capture System

A premium, production-quality, standalone guided face capture web application inspired by Apple Face ID. Features real-time AI face landmark detection, 3D head pose estimation, intelligent quality validation, hold-steady auto-capture, audio haptics, and high-performance server-side image processing.

---

## ✨ Features

- **🎯 FaceID-Style Guided Scanning**: Circular & oval viewport with 3D pose radar, animated radial ticks, and glowing alignment feedback.
- **🧠 Real-Time On-Device AI**: Powered by Google MediaPipe Face Landmarker (478 3D landmarks) running entirely client-side via WebAssembly.
- **📐 3D Head Pose Estimation**: Precise Euler angles (Yaw, Pitch, Roll) with real-time corrective directional feedback.
- **💡 Intelligent Quality Evaluation**:
  - Distance check (Too close / Too far / Ideal ratio)
  - Centering validation (Horizontal & vertical alignment bounds)
  - Lighting & exposure analysis (Pixel luminance, under/over exposure, shadow asymmetry)
  - Motion blur / sharpness detection (Laplacian variance on face ROI)
  - Eye openness & blink state (Eye Aspect Ratio - EAR)
- **⚡ Hold-Steady Auto-Capture**: Smooth countdown ring when all criteria are met, instant shutter flash, and haptic audio cue.
- **🔊 Web Audio Synthesizer**: Self-contained Apple-style audio haptics (alignment ticks, lock chime, countdown beeps, shutter snap).
- **🖼️ Sharp Image Processing Pipeline**: Node.js/Express backend with Sharp for metadata extraction, face-focused square crop, circular mask generation, and WebP/JPEG optimization.
- **📊 Quality Scorecard & History**: Full breakdown of capture scores (Pose, Lighting, Centering, Sharpness) with instant retake or export.

---

## 🏗️ Architecture & Tech Stack

```
FaceCapture/
├── frontend/             # React + TypeScript + Vite + Tailwind CSS + MediaPipe
│   ├── src/
│   │   ├── components/   # Modular UI (camera, face-guide, status, progress, preview)
│   │   ├── face-engine/  # MediaPipe loader, pose estimator, lighting, blur, EAR
│   │   ├── capture-engine/# State machine (detecting -> aligning -> holding -> capture)
│   │   ├── services/     # API client, upload service, Web Audio feedback
│   │   ├── hooks/        # useCamera, useFaceDetection, useCaptureProcess
│   │   ├── types/        # Strict TypeScript types
│   │   ├── utils/        # Geometry, canvas extraction, sound FX
│   │   └── pages/        # FaceCapturePage, GalleryPage
│   └── .env.example
│
└── backend/              # Node.js + TypeScript + Express + Sharp + Multer
    ├── src/
    │   ├── controllers/  # Capture upload, process, history, download
    │   ├── routes/       # API endpoints
    │   ├── services/     # Sharp image processing & analysis
    │   ├── middleware/   # Multer file validation, error handlers
    │   └── server.ts     # Express bootstrap
    └── .env.example
```

---

## 🚀 Quick Start

### 1. Prerequisites
- **Node.js**: v18.0.0 or later
- **npm**: v9.0.0 or later
- Modern browser with WebRTC / Camera support (Chrome, Edge, Safari, Firefox)

### 2. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
npm run dev
```
The backend will start at `http://localhost:5000`.

### 3. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
The frontend will start at `http://localhost:5173`.

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service health status |
| `POST` | `/api/capture/upload` | Upload raw capture with quality metrics |
| `POST` | `/api/capture/process` | Upload & run Sharp face crop, webp, and luminance analysis |
| `GET` | `/api/capture/history` | List recently captured images |
| `GET` | `/api/capture/:id` | Get specific capture details & URLs |

---

## 🛡️ License
MIT
