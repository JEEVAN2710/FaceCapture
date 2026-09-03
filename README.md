# 📸 FaceCapture & Biometric KYC Verification Workspace

A high-performance Biometric KYC Face Capture and Identity Verification workspace built with **React**, **Vite**, **TypeScript**, **Node.js Express**, **MediaPipe FaceMesh**, **TensorFlow.js 128-D Vector Embeddings**, and **MySQL**.

---

## 🗂️ Project Overview

This workspace contains two face capture systems:

1. **`SingleFaceCapture/` (Main Production KYC System)**:
   - Complete 4-step KYC onboarding flow: User Registration $\rightarrow$ PAN Card Upload $\rightarrow$ Guided Live Face Capture with Anti-Spoofing $\rightarrow$ Deep Learning Biometric Matching.
   - **128-D Vector Embeddings** (ResNet-34 / FaceNet via `@vladmandic/face-api`) for Euclidean face matching against PAN document photos ($\ge 80.0\%$ threshold for `MATCHED`).
   - **Multi-Layer Presentation Attack Detection (PAD)**: Handheld Phone Object Detection (COCO-SSD), Symmetrical Screen Bezel Detection, and Moiré Subpixel Lattice Grid filtering.
   - **Interactive Challenge Liveness**: Randomized head turn and blink challenge + 7-D Canonical Geometric Signature (Anti-Swap Guard).
   - **Self-Calibrating Forehead-Normalized Spectacles Detector**: Eliminates lighting/noise false alarms.
   - **MySQL Persistence**: Full relational schema across `users`, `pan_documents`, `face_captures`, and `face_verifications`.
   - **Multi-Device Support**: Relative proxy routing for mobile phones and external devices on LAN with zero SSL errors.
   - **Zero Manual Bypass**: 100% automated biometric gating for photo capture.
   - 👉 **[Read the Full SingleFaceCapture Documentation](file:///SingleFaceCapture/README.md)**

2. **`FullFaceCapture/` (6-Angle Biometric Pose System)**:
   - Comprehensive 6-angle 3D face capture (Front, Left, Right, Up, Down, Final Center) with real-time pose guidance and multi-angle compilation.

---

## 🚀 Quick Start Guide

### Running SingleFaceCapture (Recommended)
```bash
# Terminal 1: Backend (Port 5000)
cd SingleFaceCapture/backend
npm run dev

# Terminal 2: Frontend (Port 5173 with LAN host access)
cd SingleFaceCapture/frontend
npm run dev -- --host
```

Open `http://localhost:5173` on your PC, or `https://<YOUR_PC_IP>:5173` on your mobile phone on the same Wi-Fi network.

---

## 🗄️ MySQL Database Setup

1. Create the database:
```sql
CREATE DATABASE IF NOT EXISTS face_capture_db;
```

2. Configure `SingleFaceCapture/backend/.env`:
```env
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_NAME=face_capture_db
DB_USER=root
DB_PASSWORD=YOUR_PASSWORD
```

---

## 📚 Technical Highlights

| Feature | Technology / Model | Implementation |
| :--- | :--- | :--- |
| **Face Tracking & Pose** | MediaPipe Vision FaceMesh | 468 3D landmarks + 5 iris landmarks |
| **Face Recognition** | FaceNet / ResNet-34 via `@vladmandic/face-api` | 128-dimensional Float32Array vector descriptors |
| **PAN Document Extraction** | SSD MobileNet v1 + Sharp | Automated 4:5 portrait facial crop from document |
| **Device Detection** | `@tensorflow-models/coco-ssd` MobileNet v2 | Handheld smartphone detection |
| **Screen Bezel Guard** | Column Gradient Continuity ($\partial I / \partial x$) | Symmetrical rectangular display border detection |
| **Anti-Swap Signature** | 7-D Canonical 3D Euclidean Ratio Vector | Invariant identity continuity across motions |
| **Spectacles Detector** | Forehead-Normalized Relative Contrast | Self-calibrating multi-zone edge energy |
| **Database** | MySQL 8.0 with `mysql2/promise` pool | Relational schema with cascade integrity |
