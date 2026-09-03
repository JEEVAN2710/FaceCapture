# 📸 SingleFaceCapture — Biometric KYC & Face Recognition Engine

A production-grade, end-to-end Biometric KYC Identity Verification & Anti-Spoofing system. Combines **MediaPipe FaceMesh**, **TensorFlow.js 128-D Vector Embeddings**, **Active Interactive Challenge Liveness**, **Multi-Layer Presentation Attack Detection (PAD)**, and **MySQL Persistence**.

---

## 📑 Table of Contents
- [Executive Overview](#-executive-overview)
- [System Architecture & Tech Stack](#-system-architecture--tech-stack)
- [End-to-End KYC User Flow](#-end-to-end-kyc-user-flow)
- [Biometric Vector Embedding & Face Comparison](#-biometric-vector-embedding--face-comparison)
- [Multi-Layer Anti-Spoofing & Liveness Engine](#-multi-layer-anti-spoofing--liveness-engine)
- [Self-Calibrating Spectacles & Glasses Detection](#-self-calibrating-spectacles--glasses-detection)
- [MySQL Database Schema](#-mysql-database-schema)
- [REST API Reference](#-rest-api-reference)
- [Multi-Device & Local Network (LAN) Access](#-multi-device--local-network-lan-access)
- [Installation & Setup Guide](#-installation--setup-guide)
- [Deep-Dive Technical & Mathematical Details](#-deep-dive-technical--mathematical-details)

---

## 🌟 Executive Overview

**SingleFaceCapture** solves the core challenges of remote digital KYC onboarding:
1. **Automated Document Face Extraction**: Extracts high-resolution facial crops directly from uploaded PAN card documents.
2. **Deep Learning Face Matching**: Employs **128-dimensional FaceNet / ResNet-34 vector embeddings** to compute mathematical Euclidean distance between the PAN card photo and the live webcam capture (calibrated to $\ge 80.0\%$ match threshold).
3. **Anti-Spoofing & Presentation Attack Defense**: Blocks printed photos, smartphone screens, video playback replays, and face-swap attacks using a 5-layer optical, geometric, and neural defense pipeline.
4. **Self-Calibrating Quality Assurance**: Real-time evaluation of lighting, centering, sharpness, eye openness, facial occlusion, and spectacles removal.

---

## 🏗️ System Architecture & Tech Stack

```
┌────────────────────────────────────────────────────────────────────────┐
│                          CLIENT / FRONTEND                             │
│  React 18 • TypeScript • Vite • Tailwind CSS • Framer Motion           │
│                                                                        │
│  ┌─────────────────────────┐      ┌─────────────────────────────────┐  │
│  │   MediaPipe FaceMesh    │      │    TensorFlow.js / COCO-SSD     │  │
│  │   468 3D Landmarks      │      │    MobileNet Device Classifier  │  │
│  └────────────┬────────────┘      └────────────────┬────────────────┘  │
│               │                                    │                   │
│  ┌────────────▼────────────────────────────────────▼────────────────┐  │
│  │                  Real-Time Face Engine                           │  │
│  │  • Interactive Challenge Liveness (Blink + Turn Left/Right)       │  │
│  │  • 3D Canonical Geometric Signature (Anti-Swap Guard)           │  │
│  │  • Symmetrical Screen Bezel Detector (Physical Border Filter)   │  │
│  │  • Close-Range Moiré Lattice & 2D Depth Planarity Filter        │  │
│  │  • Forehead-Normalized Self-Calibrating Glasses Detector         │  │
│  │  • Hold-Steady Auto-Capture Timer (800ms)                        │  │
│  └────────────────────────────┬─────────────────────────────────────┘  │
└───────────────────────────────┼────────────────────────────────────────┘
                                │ REST (JSON / Multipart Base64)
┌───────────────────────────────▼────────────────────────────────────────┐
│                          SERVER / BACKEND                              │
│  Node.js • Express • TypeScript • Sharp • @vladmandic/face-api (WASM)  │
│                                                                        │
│  ┌────────────────────────┐      ┌──────────────────────────────────┐  │
│  │   SSD MobileNet v1     │      │   ResNet-34 / FaceNet Engine     │  │
│  │   PAN Face Detection   │      │   128-D Vector Embeddings        │  │
│  └────────────┬───────────┘      └────────────────┬─────────────────┘  │
│               │                                   │                    │
│  ┌────────────▼───────────────────────────────────▼─────────────────┐  │
│  │            Deep Face Comparison & Biometric Decision             │  │
│  │  Euclidean Distance: d = ||v_pan - v_live||₂                     │  │
│  │  Match Score: 80% - 100% -> MATCHED / < 80% -> NOT_MATCHED       │  │
│  └────────────────────────────┬─────────────────────────────────────┘  │
└───────────────────────────────┼────────────────────────────────────────┘
                                │ MySQL Connection Pool (mysql2/promise)
┌───────────────────────────────▼────────────────────────────────────────┐
│                     DATABASE: face_capture_db                          │
│  Tables: users • pan_documents • face_captures • face_verifications   │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 🔄 End-to-End KYC User Flow

1. **Step 1 — User Registration (`/`)**:
   - User inputs Full Name and optional Email $\rightarrow$ saved to MySQL `users` table (`userId`).
2. **Step 2 — PAN Document Upload (`/pan-upload`)**:
   - User uploads/drags a PAN card image $\rightarrow$ client parses metadata and sends Base64 to `POST /api/pan/upload` $\rightarrow$ stored in `pan_documents` table (`panDocumentId`).
3. **Step 3 — Guided Live Biometric Face Capture (`/capture`)**:
   - Real-time webcam stream starts with live 468-point AI face mesh overlay.
   - **Liveness Challenge**: User blinks $\rightarrow$ performs randomized motion prompt (e.g. *Turn head slightly Left*) $\rightarrow$ re-aligns to center.
   - **Quality Check**: Validates distance, centering, lighting, sharpness, unobstructed face, and spectacles removal.
   - **Auto-Capture**: When all conditions pass, holds steady for $800\text{ms}$ with circular progress ring $\rightarrow$ snaps high-res 4:5 portrait $\rightarrow$ uploads to `POST /api/face-capture` (`faceCaptureId`).
4. **Step 4 — Automated Face Verification (`/completion`)**:
   - Backend automatically extracts face from PAN card and compares 128-D vector embeddings against the live capture.
   - Displays real-time match percentage (e.g. `88.7% MATCHED ✓`), cropped PAN thumbnail, live capture thumbnail, and full biometric quality breakdown.

---

## 🧠 Biometric Vector Embedding & Face Comparison

### 1. 128-D Feature Embedding Extraction
Located in [`faceComparisonService.ts`](file:///c:/Users/Jeevan%20Patil/office%20projects/FaceCapture/SingleFaceCapture/backend/src/services/faceComparisonService.ts):
- **Model Architecture**: ResNet-34 / FaceNet deep neural network trained on millions of diverse facial images.
- **Process**:
  1. Detects face bounding box using **SSD MobileNet v1** on the PAN card image and live capture frame.
  2. Extracts 68 facial landmark coordinates to normalize 3D affine pose and alignment.
  3. Maps the normalized face through the neural network to output a **128-dimensional floating point vector descriptor**:
     $$\vec{v} \in \mathbb{R}^{128} \quad (\text{Float32Array}[128])$$

### 2. Euclidean Distance Vector Comparison
The backend calculates the L2 Euclidean distance between the PAN vector ($\vec{v}_{\text{pan}}$) and the live capture vector ($\vec{v}_{\text{live}}$):

$$d(\vec{v}_{\text{pan}}, \vec{v}_{\text{live}}) = \sqrt{\sum_{i=1}^{128} (v_{\text{pan}, i} - v_{\text{live}, i})^2}$$

### 3. Calibrated KYC Match Score Function
```typescript
// Score Calibration Formula
let score: number;
if (distance <= 0.58) {
  // Same Person: High confidence zone (80.0% to 99.5%)
  score = 80.0 + (1.0 - distance / 0.58) * 19.5;
} else if (distance <= 0.72) {
  // Marginal / Borderline zone (60.0% to 79.9%)
  score = 60.0 + (1.0 - (distance - 0.58) / 0.14) * 20.0;
} else {
  // Impostor / Different person (< 60.0%)
  score = Math.max(0.0, 60.0 * (1.0 - (distance - 0.72) / 0.40));
}

const isMatched = score >= 80.00; // 80.00% required for MATCHED status
```

---

## 🛡️ Multi-Layer Anti-Spoofing & Liveness Engine

To prevent presentation attacks using photos, printed masks, video replays on smartphones, or deepfakes, the engine implements a 5-layer defense pipeline:

```
                  ┌────────────────────────────────────────┐
                  │          LIVE VIDEO FRAME              │
                  └──────────────────┬─────────────────────┘
                                     │
         ┌───────────────────────────┼───────────────────────────┐
         ▼                           ▼                           ▼
 ┌───────────────┐           ┌───────────────┐           ┌───────────────┐
 │ Layer 1:      │           │ Layer 2:      │           │ Layer 3:      │
 │ Neural Phone  │           │ Symmetrical   │           │ 3D Facial     │
 │ Detection     │           │ Screen Bezel  │           │ Depth         │
 │ (COCO-SSD     │           │ Detector      │           │ Convexity     │
 │  MobileNet)   │           │ (Edge Hough)  │           │ (Planar Res.) │
 └───────┬───────┘           └───────┬───────┘           └───────┬───────┘
         │                           │                           │
         └───────────────────────────┼───────────────────────────┘
                                     │
         ┌───────────────────────────┴───────────────────────────┐
         ▼                                                       ▼
 ┌───────────────────────────────┐               ┌───────────────────────────────┐
 │ Layer 4:                      │               │ Layer 5:                      │
 │ Moiré Subpixel Lattice Grid   │               │ Dynamic Interactive Challenge │
 │ (High-Pass Laplacian FFT)     │               │ + 7-D Anti-Swap Continuity    │
 └───────────────┬───────────────┘               └───────────────┬───────────────┘
                 │                                               │
                 └───────────────────────┬───────────────────────┘
                                         ▼
                         ┌───────────────────────────────┐
                         │   BIOMETRIC DECISION GATE     │
                         │   Passed -> Green Auto-Capture │
                         │   Spoof  -> Red Lock Warning  │
                         └───────────────────────────────┘
```

---

## 👓 Self-Calibrating Spectacles & Glasses Detection

Located in [`GlassesDetector.ts`](file:///c:/Users/Jeevan%20Patil/office%20projects/FaceCapture/SingleFaceCapture/frontend/src/face-engine/glassesDetector.ts):
- **Problem**: Fixed edge thresholds cause false alarms on noisy/bright webcams, while missing thin wireframes and clear acetate glasses.
- **Solution**: **Self-Calibrating Forehead-Normalized Differential Contrast**:
  1. Samples a $32 \times 32$ patch on the subject's **own forehead skin** to measure the ambient webcam noise floor and lighting.
  2. Samples the **nose bridge crossbar** and **sub-orbital lower cheek frames**.
  3. Computes the Relative Contrast Ratio:
     $$\text{Relative Contrast Ratio} = \frac{\text{Mean Gradient}(\text{Bridge Zone})}{\text{Mean Gradient}(\text{Forehead Baseline Skin})}$$
  4. **Bare Face**: Bridge matches forehead baseline ($\text{Ratio} \le 1.6\times$).
  5. **Wearing Glasses (Wireframe, Metal, Plastic, Clear Acetate)**: Structural frame edges cause energy to jump to $\mathbf{\ge 2.1\times}$ the subject's forehead baseline.
- **User Override**: Top-right UI toggle button allows prescription spectacles when needed (`[Glasses: Allowed / Remove Glasses]`).

---

## 🗄️ MySQL Database Schema

Database: **`face_capture_db`** (Host: `localhost:3306`, User: `root`)

```sql
-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. PAN Documents Table
CREATE TABLE IF NOT EXISTS pan_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  pan_number VARCHAR(10) NOT NULL,
  pan_name VARCHAR(150) DEFAULT NULL,
  pan_image_base64 LONGTEXT NOT NULL,
  mime_type VARCHAR(50) DEFAULT NULL,
  file_size INT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. Face Captures Table
CREATE TABLE IF NOT EXISTS face_captures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  image_base64 LONGTEXT NOT NULL,
  mime_type VARCHAR(50) DEFAULT NULL,
  file_size INT DEFAULT NULL,
  quality_score DECIMAL(5,2) DEFAULT NULL,
  brightness_score DECIMAL(5,2) DEFAULT NULL,
  sharpness_score DECIMAL(5,2) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 4. Face Verifications Table
CREATE TABLE IF NOT EXISTS face_verifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  pan_document_id INT NOT NULL,
  face_capture_id INT NOT NULL,
  match_score DECIMAL(8,5) DEFAULT NULL,
  threshold DECIMAL(8,5) DEFAULT 80.00000,
  matched TINYINT(1) DEFAULT 0,
  status ENUM('PENDING','PROCESSING','MATCHED','NOT_MATCHED','FAILED') DEFAULT 'PENDING',
  failure_reason VARCHAR(500) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (pan_document_id) REFERENCES pan_documents(id) ON DELETE CASCADE,
  FOREIGN KEY (face_capture_id) REFERENCES face_captures(id) ON DELETE CASCADE
);
```

---

## 📡 REST API Reference

| Method | Endpoint | Description | Key Parameters |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | System & MySQL health status | — |
| `POST` | `/api/users` | Register a new user | `{ fullName, email }` |
| `POST` | `/api/pan/upload` | Upload and store PAN card document | `userId`, `panNumber`, `panName`, `panImageBase64` / `image` |
| `POST` | `/api/face-capture` | Store verified live biometric capture | `userId`, `imageBase64`, `qualityScore`, `brightnessScore`, `sharpnessScore` |
| `POST` | `/api/face-verification` | Create verification & trigger 128-D comparison | `userId`, `panDocumentId`, `faceCaptureId`, `autoVerify: true` |
| `GET` | `/api/face-verification/:id` | Fetch verification result & match score | `id` (verificationId) |
| `POST` | `/api/liveness/session` | Initialize server liveness challenge session | — |
| `POST` | `/api/liveness/analyze` | Authoritative server liveness payload analysis | `{ sessionId, videoFrameBase64, telemetry }` |

---

## 🌐 Multi-Device & Local Network (LAN) Access

The frontend automatically resolves the backend API endpoint dynamically:
- When accessed locally on PC $\rightarrow$ connects to `http://localhost:5000`.
- When accessed from another device on your Wi-Fi (e.g. `http://192.168.1.15:5173`) $\rightarrow$ automatically routes API requests to `http://192.168.1.15:5000` via Vite's HTTPS proxy to prevent SSL protocol mismatches (`ERR_SSL_PROTOCOL_ERROR`).
- The Express backend is bound to `0.0.0.0:5000` with permissive CORS for cross-device testing.

---

## 🚀 Installation & Setup Guide

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher
- **MySQL Server**: Running on `localhost:3306` with database `face_capture_db` created
- **Webcam**: Standard 720p or 1080p camera

### 2. Configure Backend Environment
Edit `SingleFaceCapture/backend/.env`:
```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# MySQL Connection Details
DB_HOST=localhost
DB_PORT=3306
DB_NAME=face_capture_db
DB_USER=root
DB_PASSWORD=YOUR_PASSWORD
```

### 3. Start Backend Server
```bash
cd SingleFaceCapture/backend
npm install
npm run dev
```
*Backend runs on `http://localhost:5000` and `http://0.0.0.0:5000`.*

### 4. Start Frontend Application
```bash
cd SingleFaceCapture/frontend
npm install
npm run dev -- --host
```
*Open `http://localhost:5173` or `http://<YOUR_IP>:5173` on your browser or mobile phone.*

---

## 🔬 Deep-Dive Technical & Mathematical Details

### 1. Interactive Multi-Stage Challenge State Machine
The liveness engine (`AntiSpoofDetector.ts`) enforces a strict non-linear sequence of interactive biometric prompts:

```
[Start Session]
      │
      ▼
┌────────────────────────────────────────────────────────┐
│  STAGE 1: Frontal Blink Verification                   │
│  • Condition: Face frontal (|yaw|, |pitch| <= 8°)      │
│  • Metric: EAR <= 0.18 for >= 2 frames -> EAR >= 0.26 │
│  • Action: Computes & latches Baseline 7-D Signature   │
└──────────────────────────┬─────────────────────────────┘
                           │ Passed (Progress = 30%)
                           ▼
┌────────────────────────────────────────────────────────┐
│  STAGE 2: Randomized Angular Head Turn                 │
│  • Prompt: Randomly assigned TURN_LEFT or TURN_RIGHT   │
│  • Continuous Tracking: |yaw| > 8° for 8 frames        │
│  • Action: Verifies continuous head kinematics         │
└──────────────────────────┬─────────────────────────────┘
                           │ Passed (Progress = 75%)
                           ▼
┌────────────────────────────────────────────────────────┐
│  STAGE 3: Frontal Realignment & Identity Re-Check      │
│  • Condition: Return to center (|yaw, pitch, roll|<=6°)│
│  • Continuity: Euclidean distance(Baseline, Now)<=0.22 │
│  • Anti-Swap: Aborts if face changed during turn       │
└──────────────────────────┬─────────────────────────────┘
                           │ Passed (Progress = 100%)
                           ▼
┌────────────────────────────────────────────────────────┐
│  STAGE COMPLETE -> Auto-Capture Triggered              │
│  • Hold-Steady Tracker: 800ms radial countdown         │
│  • Zero Manual Snap: 100% automated biometric gating   │
└────────────────────────────────────────────────────────┘
```

#### Eye Aspect Ratio (EAR) Mathematical Formulation
The eye openness is evaluated dynamically using 6 landmark coordinates per eye:

$$\text{EAR} = \frac{\|p_2 - p_6\| + \|p_3 - p_5\|}{2 \cdot \|p_1 - p_4\|}$$

* $p_1, p_4$: Lateral corner points (canthi) of the eye.
* $p_2, p_3, p_5, p_6$: Superior and inferior eyelid margin points.
* **Open Eye**: $\text{EAR} \in [0.28, 0.38]$
* **Blink Event**: $\text{EAR} \le 0.18$ for $\ge 2$ frames followed immediately by recovery to $\ge 0.26$.

---

### 2. 7-D Canonical Geometric Identity Signature (Anti-Swap Guard)
To prevent presentation attacks where a fraudster completes the blink/head turn challenge and then swaps the camera to a static photograph or smartphone video, the system computes a **7-dimensional scale- and pose-invariant geometric ratio vector**:

$$\vec{s} = \begin{bmatrix}
R_1 = \frac{\text{InterPupillaryDistance}}{\text{NoseToChinHeight}} \\[6pt]
R_2 = \frac{\text{OuterLipWidth}}{\text{InterPupillaryDistance}} \\[6pt]
R_3 = \frac{\text{NoseBridgeLength}}{\text{NoseToChinHeight}} \\[6pt]
R_4 = \frac{\text{NostrilWidth}}{\text{InterPupillaryDistance}} \\[6pt]
R_5 = \frac{\text{TempleSpan}}{\text{NoseToChinHeight}} \\[6pt]
R_6 = \frac{\text{ForeheadToBridge}}{\text{NoseToChinHeight}} \\[6pt]
R_7 = \frac{\text{LipToChinAverage}}{\text{NoseToChinHeight}}
\end{bmatrix}$$

* **Euclidean Signature Distance**:
  $$D(\vec{s}_{\text{baseline}}, \vec{s}_{\text{current}}) = \sqrt{\sum_{k=1}^7 (s_{\text{baseline}, k} - s_{\text{current}, k})^2}$$
* **Threshold**: If $D > 0.22$, the system immediately aborts with **`Face Swap Detected ❌`**, resets the session, and demands a new challenge.

---

### 3. Presentation Attack Detection (PAD) Pipeline

#### A. Handheld Device Classifier (`PhoneDetector.ts`)
* Uses `@tensorflow-models/coco-ssd` running in an asynchronous Web Worker / non-blocking animation loop every $200\text{ms}$.
* Restricts object identification strictly to `'cell phone'` with confidence $\ge 0.45$ positioned in the central camera region, while ignoring laptops and background desks.

#### B. Symmetrical Dual-Bezel Boundary Detector (`ScreenBezelDetector.ts`)
* Evaluates vertical column gradient continuity on both lateral sides of the detected face:
  $$G_x(x, y) = |I(x + 1, y) - I(x - 1, y)|$$
* Requires **bilateral symmetry** (two parallel vertical borders equidistant from the face center: $w_{\text{left}} \approx w_{\text{right}}$).
* Asymmetrical background room lines (door frames, wall edges, window pillars) are rejected and will not trigger false alarms.

#### C. Close-Range Moiré Subpixel Lattice Detector (`CloseScreenDetector.ts`)
* Computes high-pass second-order 2D discrete Laplacian filtering:
  $$\nabla^2 I(x, y) = I(x+1, y) + I(x-1, y) + I(x, y+1) + I(x, y-1) - 4 I(x, y)$$
* Calculates the 2D autocorrelation matrix to detect the periodic grid lattice frequencies characteristic of OLED/LCD pixel grids when held within $30\text{cm}$ of the camera lens.

---

### 4. Self-Calibrating Forehead-Normalized Spectacles Detector (`GlassesDetector.ts`)
* **Baseline Sampling**: Crops a $32 \times 32$ patch from the subject's **forehead skin** (landmarks $10, 67, 297$) to measure the camera's ambient noise floor and illumination level:
  $$\mu_{\text{forehead}} = \frac{1}{N} \sum_{(x,y) \in \Omega_{\text{forehead}}} |\nabla I(x, y)|$$
* **Nose Bridge & Lower Rim Sampling**: Crops the nose bridge crossbar (landmarks $168, 6$) and sub-orbital rim margins:
  $$\mu_{\text{bridge}} = \frac{1}{M} \sum_{(x,y) \in \Omega_{\text{bridge}}} |\nabla I(x, y)|$$
* **Contrast Ratio**:
  $$\text{Ratio} = \frac{\mu_{\text{bridge}}}{\mu_{\text{forehead}}}$$
* **Evaluation**:
  - Bare skin / natural nose: $\text{Ratio} \le 1.60$
  - Glasses frame (wireframe, metal, clear acetate, plastic): $\text{Ratio} \ge 2.10$

---

### 5. Automated Biometric Matching & 128-D Vector Embeddings

```
PAN Card Document Image                    Live Captured Portrait Frame
          │                                              │
          ▼                                              ▼
[SSD MobileNet v1 Face Crop]                [SSD MobileNet v1 Face Crop]
          │                                              │
          ▼                                              ▼
[68-Point Affine 3D Alignment]              [68-Point Affine 3D Alignment]
          │                                              │
          ▼                                              ▼
[ResNet-34 Feature Descriptor]              [ResNet-34 Feature Descriptor]
          │                                              │
          ▼                                              ▼
    v_pan ∈ ℝ¹²⁸                                   v_live ∈ ℝ¹²⁸
          │                                              │
          └──────────────────────┬───────────────────────┘
                                 │
                                 ▼
                Euclidean Distance: d = ||v_pan - v_live||₂
                                 │
                                 ▼
             Match Score Function: S(d) ∈ [0.0%, 100.0%]
                                 │
               ┌─────────────────┴─────────────────┐
               ▼                                   ▼
        Score >= 80.00%                     Score < 80.00%
      Status: MATCHED ✓                  Status: NOT_MATCHED ✗
```

#### Decision Boundary Formulation
* **High Confidence Match**: $d \le 0.58 \implies \text{Score} = 80.0 + \left(1.0 - \frac{d}{0.58}\right) \times 19.5 \in [80.0\%, 99.5\%]$
* **Borderline / Non-Match**: $0.58 < d \le 0.72 \implies \text{Score} = 60.0 + \left(1.0 - \frac{d - 0.58}{0.14}\right) \times 20.0 \in [60.0\%, 79.9\%]$
* **Definite Impostor**: $d > 0.72 \implies \text{Score} = \max\left(0.0, 60.0 \times \left(1.0 - \frac{d - 0.72}{0.40}\right)\right) < 60.0\%$

---

### 6. AI Document & Facial Image Enhancement Pipeline (`ImageEnhancerService.ts`)
To maximize biometric verification accuracy on noisy, low-resolution, or poorly lit PAN card uploads:

```
Raw Noisy PAN Card / Scan
          │
          ▼
┌────────────────────────────────────────────────────────┐
│  STEP 1: CLAHE Histogram Equalization                  │
│  • Balanced grid: 32x32 tiles, max slope 2.5           │
│  • Recovers underexposed / shadowed facial regions     │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│  STEP 2: Sensor Denoising & Dynamic Range Normalization│
│  • Removes high-frequency camera sensor grain          │
│  • Stretches dynamic contrast to full [0, 255] spectrum│
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│  STEP 3: Unsharp Mask Feature Crispness                │
│  • Sigma: 1.2, M1: 1.8, M2: 0.8                        │
│  • Accentuates irises, pupils, nose wings & lips       │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│  STEP 4: Super-Resolution Lanczos-3 Crop Resampling    │
│  • 3rd-order Lanczos kernel upscaling to 320x320       │
│  • Maximum feature density for ResNet-34 descriptor    │
└────────────────────────────────────────────────────────┘
```

---

### 7. Multi-Device Network Architecture & Zero Manual Bypass
* **Relative API Routing**: In `apiClient.ts`, all endpoints use relative URLs (`/api/...`). When accessed on a mobile phone over HTTPS (`https://192.168.x.x:5173`), requests are forwarded via Vite's proxy directly to `http://localhost:5000`, eliminating mixed-content and `ERR_SSL_PROTOCOL_ERROR` issues.
* **Strict Biometric Gating**: The manual `Snap Photo` button has been removed from the client. Image capture is solely triggered when the state machine reaches `STAGE_COMPLETE` and `holdProgress` reaches $100\%$ ($800\text{ms}$ continuous lock).

---

## 📄 License
Internal Office Project — All Rights Reserved.

