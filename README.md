# 📸 FaceCapture & Biometric KYC Verification Workspace

A high-performance Biometric KYC Face Capture, Anti-Spoofing, and Identity Verification workspace built with **React 18**, **Vite**, **TypeScript**, **Node.js Express**, **MediaPipe FaceMesh (468 landmarks)**, **TensorFlow.js 128-D Vector Embeddings**, **Cross-Device Mobile QR Handover**, **High-Accuracy Hardware GPS Audit**, and **MySQL**.

---

## 🗂️ Project Overview

This workspace contains two face capture systems:

1. **`SingleFaceCapture/` (Main Production KYC System)**:
   - Complete 4-step KYC onboarding flow: User Registration $\rightarrow$ PAN Card Upload $\rightarrow$ Guided Live Face Capture with Anti-Spoofing $\rightarrow$ Deep Learning Biometric Matching.
   - **Cross-Device Mobile Handover**: Seamlessly transfer sessions from PC to mobile via dynamic QR code (`https://<LAN-IP>:5173/?handoffToken=...`) with real-time desktop synchronization.
   - **High-Accuracy Hardware GPS & Street Geocoding**: Multi-tier satellite GPS and cellular fallback + Photon & Nominatim reverse geocoding to resolve physical building/street addresses and detect VPN/proxy spoofing.
   - **128-D Vector Embeddings**: ResNet-34 / FaceNet deep neural network comparing PAN card photo against live capture ($d = \|\vec{v}_{\text{pan}} - \vec{v}_{\text{live}}\|_2$, $80.0\%$ match threshold).
   - **Face Matching Module Toggle**: Enable or disable strict PAN matching via `.env` (`IS_FACE_MATCHING_ENABLED=true/false`) for capture-only flows.
   - **Multi-Layer Presentation Attack Detection (PAD)**: Handheld Phone Object Detection (COCO-SSD), Symmetrical Screen Bezel Detection, and Moiré Subpixel Lattice Grid filtering.
   - **Interactive Challenge Liveness**: Randomized head turn and blink challenge + 7-D Canonical Geometric Signature (Anti-Swap Guard).
   - **Self-Calibrating Forehead-Normalized Spectacles Detector**: Eliminates lighting/noise false alarms.
   - **MySQL Persistence**: Full relational schema across `users`, `pan_documents`, `face_captures` (with GPS audit columns), and `face_verifications`.
   - **Zero Manual Bypass**: 100% automated biometric gating (800ms hold-steady lock).
   - 👉 **[Read the Complete SingleFaceCapture Documentation](file:///SingleFaceCapture/README.md)**

2. **`FullFaceCapture/` (6-Angle Biometric Pose System)**:
   - Comprehensive 6-angle 3D face capture (Front, Left, Right, Up, Down, Final Center) with real-time pose guidance and multi-angle compilation.

---

## 🚀 Quick Start Guide

### 🌟 Option 2 (Recommended for Isolated Logs):
Open two separate PowerShell or Terminal windows:

```powershell
# Terminal 1: Backend Server (Port 5000)
cd "SingleFaceCapture/backend"
npm install
npm run dev

# Terminal 2: Frontend Web Client (Port 5173 HTTPS with LAN access)
cd "SingleFaceCapture/frontend"
npm install
npm run dev
```

### Option 1: Unified Root Startup
```powershell
cd "SingleFaceCapture"
npm install
npm run start:dev
```

- **PC Browser**: Open `https://localhost:5173`
- **Mobile Browser (Same Wi-Fi)**: Open `https://<YOUR_LAN_IP>:5173` (or scan QR code from PC)

---

## 🗄️ MySQL Database Setup

1. Create the database:
```sql
CREATE DATABASE IF NOT EXISTS face_capture_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

2. Configure `SingleFaceCapture/backend/.env`:
```env
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_NAME=face_capture_db
DB_USER=root
DB_PASSWORD=YOUR_PASSWORD
IS_FACE_MATCHING_ENABLED=true
```

---

## 📚 Technical Highlights

| Feature | Technology / Model | Implementation |
| :--- | :--- | :--- |
| **Face Tracking & Pose** | MediaPipe Vision FaceMesh | 468 3D landmarks + 5 iris landmarks |
| **Face Recognition** | FaceNet / ResNet-34 via `@vladmandic/face-api` | 128-dimensional Float32Array vector descriptors |
| **Mobile QR Handover** | Dynamic LAN IP discovery + session tokens | QR code session hydration & real-time polling sync |
| **Hardware GPS Audit** | HTML5 Geolocation + Photon/Nominatim OSM | Exact physical street address + Haversine VPN detection |
| **PAN Document Extraction** | SSD MobileNet v1 + Sharp | Automated 4:5 portrait facial crop from document |
| **Device Detection** | `@tensorflow-models/coco-ssd` MobileNet v2 | Handheld smartphone detection |
| **Screen Bezel Guard** | Column Gradient Continuity ($\partial I / \partial x$) | Symmetrical rectangular display border detection |
| **Anti-Swap Signature** | 7-D Canonical 3D Euclidean Ratio Vector | Invariant identity continuity across motions |
| **Spectacles Detector** | Forehead-Normalized Relative Contrast | Self-calibrating multi-zone edge energy |
| **Database** | MySQL 8.0 with `mysql2/promise` pool | Relational schema with cascade integrity and GPS logs |

