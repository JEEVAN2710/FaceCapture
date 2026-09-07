# 📸 SingleFaceCapture — Biometric KYC & Face Recognition Engine

A production-grade, end-to-end Biometric KYC Identity Verification, Presentation Attack Defense (PAD), and Face Matching system built with **React 18**, **TypeScript**, **Vite**, **MediaPipe Vision FaceMesh**, **TensorFlow.js 128-D Vector Embeddings**, **Active Interactive Challenge Liveness**, **Cross-Device Mobile QR Handoff**, **High-Accuracy Hardware GPS Audit**, and **MySQL Persistence**.

---

## 📑 Table of Contents
1. [🌟 Executive Overview](#-executive-overview)
2. [🏗️ System Architecture & Tech Stack](#-system-architecture--tech-stack)
3. [🔄 End-to-End KYC User Flow](#-end-to-end-kyc-user-flow)
4. [📱 Cross-Device Mobile QR Handover](#-cross-device-mobile-qr-handover)
5. [🛰️ High-Accuracy Hardware GPS & Reverse Geocoding](#-high-accuracy-hardware-gps--reverse-geocoding)
6. [🧠 Biometric 128-D Face Recognition & Feature Toggle](#-biometric-128-d-face-recognition--feature-toggle)
7. [🛡️ Multi-Layer Anti-Spoofing & Liveness Engine](#-multi-layer-anti-spoofing--liveness-engine)
8. [👓 Self-Calibrating Spectacles & Glasses Detection](#-self-calibrating-spectacles--glasses-detection)
9. [🗄️ MySQL Database Schema](#-mysql-database-schema)
10. [📡 REST API Reference](#-rest-api-reference)
11. [⚙️ Configuration & Environment Variables](#-configuration--environment-variables)
12. [🚀 Running the Application](#-running-the-application)
13. [🔬 Deep-Dive Mathematical & Algorithmic Details](#-deep-dive-mathematical--algorithmic-details)
14. [🔧 Troubleshooting & FAQ](#-troubleshooting--faq)

---

## 🌟 Executive Overview

**SingleFaceCapture** provides a complete, tamper-proof digital KYC onboarding pipeline:
- **Zero-Bypass Automated Capture**: Image capture is 100% automated via biometric gating (800ms continuous lock after all quality, pose, and liveness constraints pass).
- **Cross-Device Mobile Handover**: Seamlessly switch from Desktop/Laptop to a Mobile Phone via dynamic QR code without losing session state or user data.
- **Hardware GPS & Street Geocoding**: Real-time multi-tier satellite and cellular GPS tracking with Photon & Nominatim reverse geocoding to resolve exact physical street address and flag VPN/proxy discrepancies.
- **Deep Learning Face Matching**: 128-dimensional FaceNet / ResNet-34 vector embeddings comparing PAN card portrait photo against live capture ($d = ||v_\text{pan} - v_\text{live}||_2 \ge 80.0\%$ match threshold).
- **Face Matching Module Toggle**: Enable or disable strict PAN matching via a single `.env` flag (`IS_FACE_MATCHING_ENABLED=false`) for general capture-only workflows while preserving full anti-spoofing and liveness.
- **Multi-Layer Presentation Attack Defense (PAD)**: Rejects screen replays, smartphone displays, printed photos, and identity swaps via 5 optical, geometric, and neural layers.
- **Full Relational Persistence**: Complete MySQL schema with foreign keys and cascade integrity for audit compliance.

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
│  │                  Real-Time Biometric Engine                      │  │
│  │  • Interactive Challenge Liveness (Blink + Turn Left/Right)       │  │
│  │  • 3D Canonical Geometric Signature (Anti-Swap Guard)           │  │
│  │  • Symmetrical Screen Bezel Detector (Physical Border Filter)   │  │
│  │  • Close-Range Moiré Lattice & 2D Depth Planarity Filter        │  │
│  │  • Forehead-Normalized Self-Calibrating Glasses Detector         │  │
│  │  • Multi-Tier Hardware GPS (Satellite + Cellular Triangulation) │  │
│  │  • Hold-Steady Auto-Capture Timer (800ms Radial Ring)            │  │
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
│  │  • Deep Face Comparison: Euclidean distance d = ||v_pan - v_live||│
│  │  • Cross-Device Mobile QR Session Manager (Handoff Tokens)       │  │
│  │  • Multi-Source Reverse Geocoding (Photon + Nominatim + BDC)     │  │
│  │  • VPN & Geolocation Fraud Distance Analyzer (Haversine > 400km) │  │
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

```mermaid
sequenceDiagram
    autonumber
    actor User as KYC Applicant
    participant Client as Frontend (React/Vite)
    participant Server as Backend API (Express)
    participant AI as FaceNet & MediaPipe Engine
    participant DB as MySQL Database

    User->>Client: 1. Enters Full Name & Email
    Client->>Server: POST /api/users
    Server->>DB: INSERT INTO users
    DB-->>Server: Returns userId

    User->>Client: 2. Uploads PAN Card Image
    Client->>Server: POST /api/pan/upload
    Server->>AI: Crop Face from Document
    Server->>DB: INSERT INTO pan_documents
    DB-->>Server: Returns panDocumentId

    alt Mobile Handover Flow (Optional)
        User->>Client: Clicks 'Capture on Phone'
        Client->>Server: POST /api/handoff/create
        Server-->>Client: Returns sessionToken & LAN QR URL
        User->>Client: Scans QR on Phone Browser
        Client->>Server: GET /api/handoff/:token (Hydrates Session)
    end

    User->>Client: 3. Real-Time Camera Stream
    Client->>AI: 468 Landmarks + EAR Blink + Head Kinematics
    Client->>Client: Hardware GPS Lock (±Xm) & Glasses Check
    AI-->>Client: Liveness & Quality PASSED (Hold 800ms)
    Client->>Server: POST /api/face-capture (High-Res Frame + GPS)
    Server->>DB: INSERT INTO face_captures
    DB-->>Server: Returns faceCaptureId

    Client->>Server: POST /api/face-verification (Auto-Verify)
    Server->>AI: Compute 128-D Euclidean Distance
    AI-->>Server: Match Score (e.g. 91.4% MATCHED)
    Server->>DB: INSERT INTO face_verifications
    Server-->>Client: Verification Summary Response
    Client-->>User: 4. Renders Verification Screen with Map & Quality Audit
```

---

## 📱 Cross-Device Mobile QR Handover

If a user lacks a functional PC webcam or prefers their smartphone's high-resolution front camera:

1. **Generation on Desktop**:
   - Clicking **`Capture on Phone`** invokes `POST /api/handoff/create`.
   - The backend utility automatically inspects local network interfaces to resolve the active Wi-Fi / Ethernet LAN IP (e.g., `192.168.0.110`) and creates an encrypted 15-minute handoff token.
   - An interactive QR code is rendered containing: `https://<LAN-IP>:5173/?handoffToken=<TOKEN>`.

2. **Mobile Browser Session Hydration**:
   - The user scans the QR code using their default camera app.
   - The mobile browser opens over HTTPS with SSL enabled.
   - Frontend reads `?handoffToken=...` and hydrates the exact user profile and PAN document state.
   - Distinguishes mobile mode: hides the QR modal on phone and renders progressive camera constraints for front sensors.

3. **Real-Time Cross-Device Synchronization**:
   - While the mobile phone guides the user through liveness and capture, the Desktop continuously polls `GET /api/handoff/:token/status`.
   - Once the phone finishes capture, the Desktop immediately transitions to the Completion Screen in real-time.

---

## 🛰️ High-Accuracy Hardware GPS & Reverse Geocoding

Every biometric capture is audited with physical device coordinates to prevent remote identity spoofing:

### 1. Progressive Multi-Tier GPS Acquisition (`useLiveGeolocation.ts`)
- **Tier 1 (Satellite Hardware GPS)**: Executes with `enableHighAccuracy: true`, maximumAge 10s.
- **Tier 2 Fallback (Cellular & Wi-Fi Triangulation)**: If satellite lock takes > 5 seconds or the user is indoors, immediately falls back to `enableHighAccuracy: false` (instant fix within 15-40 meters).
- **Session Persistence**: Caches active GPS fix in `sessionStorage` so coordinates are immediately available across steps.
- **Proactive Browser Permission Prompt (`DeviceLocationPrompt.tsx`)**: Shows a prominent interactive prompt on mobile/desktop to ensure explicit user-gesture compliance with browser security policies.

### 2. Multi-Provider Reverse Geocoding Engine (`locationService.ts`)
Converts raw latitude and longitude coordinates into human-readable physical street addresses:
1. **Photon by Komoot**: Blazing fast (~300ms) Elasticsearch OpenStreetMap reverse geocoding for building, street, and district.
2. **Nominatim OpenStreetMap (JSONv2, Zoom 18)**: High-precision address breakdown with custom User-Agent headers.
3. **BigDataCloud**: Locality, suburb, and administrative subdivision resolution.
4. **Smart Deduplication & Formatting**: Eliminates redundant administrative names, outputting:
   > **`[Premise/Building], [Street/Road], [Neighborhood/Area], [City], [State], PIN: [Postal Code], [Country]`**

### 3. Fraud / VPN / Proxy Detection
Calculates the great-circle Haversine distance between the device's hardware GPS coordinates and the public ISP gateway IP coordinates. If distance $\Delta > 400\text{ km}$, the system automatically flags:
```typescript
isVpnOrProxy = true; // Logged and flagged as potential VPN / Mock Location
```

---

## 🧠 Biometric 128-D Face Recognition & Feature Toggle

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

### 4. Module Toggle Flag (`IS_FACE_MATCHING_ENABLED`)
You can enable or disable strict PAN matching dynamically via `backend/.env`:
```env
IS_FACE_MATCHING_ENABLED=true   # Enforces 80% PAN match threshold
# or
IS_FACE_MATCHING_ENABLED=false  # Capture & Liveness only; marks status as DISABLED/BYPASSED
```
- When `false`, the user still undergoes 100% full liveness, anti-spoofing, and quality gating. The completion UI shows clean **"Image Captured"** without failing or requiring document comparison.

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

Database Name: **`face_capture_db`** (Default Host: `localhost:3306`, User: `root`)

The backend uses `mysql2/promise` with an active connection pool. All tables enforce relational foreign keys and cascade deletions.

```sql
CREATE DATABASE IF NOT EXISTS face_capture_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE face_capture_db;

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_email (email)
) ENGINE=InnoDB;

-- 2. PAN Documents Table
CREATE TABLE IF NOT EXISTS pan_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  pan_number VARCHAR(10) NOT NULL,
  pan_name VARCHAR(150) DEFAULT NULL,
  pan_image_base64 LONGTEXT NOT NULL,
  mime_type VARCHAR(50) DEFAULT 'image/jpeg',
  file_size INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_pan_user (user_id),
  INDEX idx_pan_number (pan_number)
) ENGINE=InnoDB;

-- 3. Face Captures Table (Includes Hardware GPS & Location Audit)
CREATE TABLE IF NOT EXISTS face_captures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  image_base64 LONGTEXT NOT NULL,
  mime_type VARCHAR(50) DEFAULT 'image/jpeg',
  file_size INT DEFAULT 0,
  quality_score DECIMAL(5,2) DEFAULT NULL,
  brightness_score DECIMAL(5,2) DEFAULT NULL,
  sharpness_score DECIMAL(5,2) DEFAULT NULL,
  ip_address VARCHAR(45) DEFAULT NULL,
  latitude DECIMAL(10,8) DEFAULT NULL,
  longitude DECIMAL(11,8) DEFAULT NULL,
  accuracy_meters DECIMAL(8,2) DEFAULT NULL,
  formatted_address TEXT DEFAULT NULL,
  city VARCHAR(100) DEFAULT NULL,
  state VARCHAR(100) DEFAULT NULL,
  postal_code VARCHAR(20) DEFAULT NULL,
  country VARCHAR(100) DEFAULT NULL,
  isp_name VARCHAR(150) DEFAULT NULL,
  is_vpn_or_proxy TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_captures_user (user_id)
) ENGINE=InnoDB;

-- 4. Face Verifications Table
CREATE TABLE IF NOT EXISTS face_verifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  pan_document_id INT NOT NULL,
  face_capture_id INT NOT NULL,
  match_score DECIMAL(8,5) DEFAULT NULL,
  threshold DECIMAL(8,5) DEFAULT 80.00000,
  matched TINYINT(1) DEFAULT 0,
  status ENUM('PENDING','PROCESSING','MATCHED','NOT_MATCHED','FAILED','BYPASSED','DISABLED') DEFAULT 'PENDING',
  failure_reason VARCHAR(500) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (pan_document_id) REFERENCES pan_documents(id) ON DELETE CASCADE,
  FOREIGN KEY (face_capture_id) REFERENCES face_captures(id) ON DELETE CASCADE,
  INDEX idx_verifications_user (user_id),
  INDEX idx_verifications_status (status)
) ENGINE=InnoDB;
```

---

## 📡 REST API Reference

All backend endpoints are prefixed with `/api` and return standardized JSON envelopes: `{ "success": boolean, ... }`.

### 1. Health & Readiness
- **`GET /api/health`**
  - **Description**: Verifies backend server uptime and live MySQL connection pool ping.
  - **Response `200 OK`**:
    ```json
    {
      "status": "UP",
      "timestamp": "2026-09-06T11:00:00.000Z",
      "services": {
        "database": {
          "status": "UP",
          "message": "MySQL database connection is healthy",
          "latencyMs": 3
        }
      }
    }
    ```

### 2. User Management
- **`POST /api/users`**
  - **Description**: Initializes an applicant record for the KYC workflow.
  - **Request Body**:
    ```json
    {
      "fullName": "Jeevan Patil",
      "email": "jeevan@example.com"
    }
    ```
  - **Response `201 Created`**:
    ```json
    {
      "success": true,
      "userId": 1,
      "message": "User registered successfully"
    }
    ```

### 3. PAN Document Upload & Facial Extraction
- **`POST /api/pan/upload`**
  - **Description**: Receives PAN card image (multipart or JSON base64), runs SSD MobileNet v1 + Sharp enhancement to detect and crop portrait face, and persists record in `pan_documents`.
  - **Request Body**:
    ```json
    {
      "userId": 1,
      "panNumber": "ABCDE1234F",
      "panName": "JEEVAN PATIL",
      "panImageBase64": "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
    }
    ```
  - **Response `201 Created`**:
    ```json
    {
      "success": true,
      "panDocumentId": 1,
      "panImageBase64": "data:image/jpeg;base64,...",
      "panCroppedFace": "data:image/jpeg;base64,...",
      "message": "PAN document processed successfully"
    }
    ```

### 4. Cross-Device Mobile QR Handover
- **`POST /api/handoff/create`**
  - **Description**: Generates an encrypted 15-minute handoff session with auto-resolved LAN IP URL for QR scanning.
  - **Request Body**:
    ```json
    {
      "userId": 1,
      "fullName": "Jeevan Patil",
      "panDocumentId": 1,
      "panNumber": "ABCDE1234F",
      "panImageBase64": "data:image/jpeg;base64,..."
    }
    ```
  - **Response `200 OK`**:
    ```json
    {
      "success": true,
      "token": "handoff_a1b2c3d4e5f6...",
      "qrUrl": "https://192.168.0.110:5173/?handoffToken=handoff_a1b2c3d4e5f6...",
      "lanIp": "192.168.0.110",
      "port": 5173,
      "expiresAt": 1788684000000
    }
    ```
- **`GET /api/handoff/:token`**
  - **Description**: Hydrates user session data on the mobile phone upon scanning the QR code.
  - **Response `200 OK`**: Returns session metadata, `userId`, and PAN document details.
- **`GET /api/handoff/:token/status`**
  - **Description**: Polled by Desktop (every 1.5s) to detect when mobile capture completes.
  - **Response `200 OK`**:
    ```json
    {
      "success": true,
      "status": "COMPLETED",
      "result": {
        "faceCaptureId": 5,
        "verificationId": 3,
        "matchScore": 91.4,
        "matched": true
      }
    }
    ```
- **`POST /api/handoff/:token/complete`**
  - **Description**: Dispatched by mobile phone after successful biometric capture and verification.

### 5. Verified Live Face Capture
- **`POST /api/face-capture`**
  - **Description**: Ingests automated high-resolution biometric frame, validates quality metrics, audits hardware GPS coordinates with reverse geocoding, and stores capture in `face_captures`.
  - **Request Body**:
    ```json
    {
      "userId": 1,
      "imageBase64": "data:image/jpeg;base64,/9j/4AAQSkZJRg...",
      "qualityScore": 96.5,
      "brightnessScore": 94.0,
      "sharpnessScore": 98.2,
      "latitude": 18.52043,
      "longitude": 73.85674,
      "accuracyMeters": 14.5
    }
    ```
  - **Response `201 Created`**:
    ```json
    {
      "success": true,
      "faceCaptureId": 5,
      "location": {
        "latitude": 18.52043,
        "longitude": 73.85674,
        "accuracyMeters": 14.5,
        "formattedAddress": "Shivaji Nagar, FC Road, Pune, Maharashtra, PIN: 411005, India",
        "city": "Pune",
        "state": "Maharashtra",
        "postalCode": "411005",
        "country": "India",
        "isVpnOrProxy": false
      },
      "message": "Live face capture saved successfully"
    }
    ```

### 6. Biometric Face Verification
- **`POST /api/face-verification`**
  - **Description**: Compares PAN card portrait against live capture using 128-D ResNet-34 vector embeddings. Respects `IS_FACE_MATCHING_ENABLED` environment toggle.
  - **Request Body**:
    ```json
    {
      "userId": 1,
      "panDocumentId": 1,
      "faceCaptureId": 5
    }
    ```
  - **Response `200 OK` (Face Matching Enabled)**:
    ```json
    {
      "success": true,
      "verificationId": 3,
      "status": "MATCHED",
      "isFaceMatchingEnabled": true,
      "matchScore": 91.42850,
      "threshold": 80.00000,
      "matched": true,
      "panFaceDetected": true,
      "liveFaceDetected": true,
      "message": "Face verification completed successfully"
    }
    ```
  - **Response `200 OK` (Face Matching Disabled / Toggle Off)**:
    ```json
    {
      "success": true,
      "verificationId": 3,
      "status": "BYPASSED",
      "isFaceMatchingEnabled": false,
      "matched": true,
      "message": "Face matching is disabled in configuration. Capture marked as BYPASSED."
    }
    ```
- **`GET /api/face-verification/:id`**
  - **Description**: Retrieves full verification audit record by ID.

---

## ⚙️ Configuration & Environment Variables

### Backend Configuration: `SingleFaceCapture/backend/.env`

Create or configure `SingleFaceCapture/backend/.env`:

```env
# Server Network Settings
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# MySQL Database Connection
DB_HOST=localhost
DB_PORT=3306
DB_NAME=face_capture_db
DB_USER=root
DB_PASSWORD=YOUR_PASSWORD

# Biometric & Location Feature Flags
# Set to 'true' to enforce strict 80% PAN card face matching.
# Set to 'false' to run capture-only mode with full liveness and anti-spoofing.
IS_FACE_MATCHING_ENABLED=true

# Set to 'true' to capture hardware GPS coordinates, reverse-geocode street address, and audit VPN distance.
# Set to 'false' to disable accurate GPS location tracking and geocoding.
IS_ACCURATE_LOCATION_ENABLED=true
```

| Variable | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | `number` | `5000` | Port for Express REST API server |
| `NODE_ENV` | `string` | `development` | Runtime environment (`development` / `production`) |
| `CLIENT_URL` | `string` | `http://localhost:5173` | Allowed CORS origin for local web client |
| `DB_HOST` | `string` | `localhost` | MySQL server hostname or IP address |
| `DB_PORT` | `number` | `3306` | MySQL server port |
| `DB_NAME` | `string` | `face_capture_db` | MySQL database name |
| `DB_USER` | `string` | `root` | MySQL user account |
| `DB_PASSWORD` | `string` | `""` | MySQL user password |
| `IS_FACE_MATCHING_ENABLED` | `boolean` | `true` | Enables/disables deep PAN facial recognition comparison |
| `IS_ACCURATE_LOCATION_ENABLED` | `boolean` | `true` | Enables/disables hardware device GPS capture, street geocoding, and VPN distance audit |


### Frontend Configuration: `SingleFaceCapture/frontend/vite.config.ts`

- **HTTPS SSL Support**: Uses `@vitejs/plugin-basic-ssl` to enable HTTPS (`https://0.0.0.0:5173`), mandatory for mobile webcams and Geolocation permissions.
- **Backend Reverse Proxy**: Proxies `/api` requests to `http://localhost:5000` to prevent mixed-content SSL protocol errors (`ERR_SSL_PROTOCOL_ERROR`).
- **Dependency Pre-bundling**: Optimizes `@mediapipe/face_mesh`, `@tensorflow/tfjs`, and `@vladmandic/face-api` for fast loading.

---

## 🚀 Running the Application

You can run the project using either of the two execution options below:

### 🌟 Option 2 (Recommended): Two Independent Terminal Windows
Running the backend and frontend in separate terminals gives you **isolated, crystal-clear real-time logs** for debugging and database verification.

#### Terminal 1 — Start Backend:
```powershell
cd "SingleFaceCapture/backend"
npm install
npm run dev
```
> **Backend Output**:
> `[INFO] MySQL Database connected successfully to [face_capture_db] on localhost:3306 (3ms)`
> `[INFO] Server running in development mode on port 5000 (http://0.0.0.0:5000)`

#### Terminal 2 — Start Frontend:
```powershell
cd "SingleFaceCapture/frontend"
npm install
npm run dev
```
> **Frontend Output**:
> `➜ Local:   https://localhost:5173/`
> `➜ Network: https://192.168.0.110:5173/`

---

### Option 1: Unified Root Startup
Runs both services concurrently in a single terminal window:
```powershell
cd "SingleFaceCapture"
npm install
npm run start:dev
```

---

### 📱 Connecting from Mobile Phone (Cross-Device Testing)

1. Ensure your PC and Smartphone are connected to the **same Wi-Fi network**.
2. Open the KYC app on your PC: `https://localhost:5173`.
3. Complete Step 1 (User Info) and Step 2 (PAN Upload).
4. At Step 3, click **`Capture on Phone`**. A dynamic QR code will be generated.
5. Open your mobile camera app and **scan the QR code**.
6. When your mobile browser prompts with a self-signed SSL warning:
   - Tap **Advanced** $\rightarrow$ **Proceed to 192.168.x.x (unsafe)**.
7. Tap **Allow** on both the **Camera Permission** and **Location (GPS) Permission** dialogs.
8. Complete the interactive blink and head-turn challenge on your phone.
9. Upon capture completion, the PC will automatically detect the result and navigate to the final Verification screen!

---

## 🔬 Deep-Dive Mathematical & Algorithmic Details

### 1. Eye Aspect Ratio (EAR) Blink Detection
Calculates the dynamic vertical-to-horizontal eyelid distance ratio across 6 canonical eye landmarks:

$$\text{EAR} = \frac{\|p_2 - p_6\|_2 + \|p_3 - p_5\|_2}{2 \cdot \|p_1 - p_4\|_2}$$

```
        p2     p3
        •──────•
   p1 •          • p4  (Horizontal Axis)
        •──────•
        p6     p5
```

- **Open State**: $\text{EAR} \in [0.28, 0.38]$
- **Blink Registered**: $\text{EAR} \le 0.18$ for $\ge 2$ consecutive frames, transitioning back to $\ge 0.26$.

---

### 2. 7-D Canonical Geometric Invariant Signature (Anti-Swap Guard)
Prevents identity substitution attacks where an attacker blinks, turns, and then swaps the camera to a photo of the victim:

$$\vec{s} = \begin{bmatrix}
R_1 = \frac{\text{InterPupillaryDistance}}{\text{NoseToChinHeight}} \\[4pt]
R_2 = \frac{\text{OuterLipWidth}}{\text{InterPupillaryDistance}} \\[4pt]
R_3 = \frac{\text{NoseBridgeLength}}{\text{NoseToChinHeight}} \\[4pt]
R_4 = \frac{\text{NostrilWidth}}{\text{InterPupillaryDistance}} \\[4pt]
R_5 = \frac{\text{TempleSpan}}{\text{NoseToChinHeight}} \\[4pt]
R_6 = \frac{\text{ForeheadToBridge}}{\text{NoseToChinHeight}} \\[4pt]
R_7 = \frac{\text{LipToChinAverage}}{\text{NoseToChinHeight}}
\end{bmatrix}, \quad D(\vec{s}_{\text{base}}, \vec{s}_{\text{live}}) = \|\vec{s}_{\text{base}} - \vec{s}_{\text{live}}\|_2$$

If $D(\vec{s}_{\text{base}}, \vec{s}_{\text{live}}) > 0.22$, the system rejects the session with **`Face Swap Detected ❌`**.

---

### 3. Haversine Great-Circle Distance (GPS vs IP Geolocation Discrepancy)
Calculates the shortest distance over the Earth's surface between the device's hardware GPS and the ISP gateway IP coordinates:

$$a = \sin^2\left(\frac{\Delta \phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta \lambda}{2}\right)$$

$$d = 2 R \cdot \arctan2\left(\sqrt{a}, \sqrt{1-a}\right) \quad (\text{where } R = 6371\text{ km})$$

If $d > 400\text{ km}$, `is_vpn_or_proxy` is flagged as `1` in the database for compliance review.

---

### 4. Self-Calibrating Forehead-Normalized Spectacles Ratio
Normalizes ambient camera sensor noise and lighting variations by computing the ratio between the nose bridge edge energy and the subject's forehead baseline skin:

$$\text{Ratio} = \frac{\frac{1}{M}\sum_{(x,y) \in \Omega_{\text{bridge}}} |\nabla I(x,y)|}{\frac{1}{N}\sum_{(x,y) \in \Omega_{\text{forehead}}} |\nabla I(x,y)|}$$

- **Bare Face**: $\text{Ratio} \le 1.60\times$
- **Prescription / Frame Glasses**: $\text{Ratio} \ge 2.10\times$

---

### 5. ResNet-34 128-D Euclidean Vector Distance & Calibrated Score
Extracts 128-D unit vector embeddings $\vec{v}_{\text{pan}}, \vec{v}_{\text{live}} \in \mathbb{R}^{128}$ and computes Euclidean distance:

$$d = \|\vec{v}_{\text{pan}} - \vec{v}_{\text{live}}\|_2 = \sqrt{\sum_{i=1}^{128} (v_{\text{pan}, i} - v_{\text{live}, i})^2}$$

$$\text{Score}(d) = \begin{cases}
80.0 + \left(1.0 - \frac{d}{0.58}\right) \times 19.5 & \text{if } d \le 0.58 \\
60.0 + \left(1.0 - \frac{d - 0.58}{0.14}\right) \times 20.0 & \text{if } 0.58 < d \le 0.72 \\
\max\left(0.0, 60.0 \times \left(1.0 - \frac{d - 0.72}{0.40}\right)\right) & \text{if } d > 0.72
\end{cases}$$

Match threshold: **$\text{Score} \ge 80.00\%$** $\implies$ `MATCHED`.

---

## 🔧 Troubleshooting & FAQ

### Q1: Why did `npm run start:dev` fail with `Missing script: "start:dev"`?
- **Answer**: The command was previously missing from the sub-package files. We have added `"start:dev"` to root `package.json`, `backend/package.json`, and `frontend/package.json`.
- **Best Practice**: Use **Option 2** with two separate terminals (`cd backend && npm run dev` and `cd frontend && npm run dev`) to inspect backend and frontend logs independently.

---

### Q2: Why does my mobile phone show an SSL Certificate Warning?
- **Answer**: Vite generates a local self-signed SSL certificate for development.
- **Solution**: On your phone's browser (Chrome/Safari), tap **"Advanced"** or **"Details"** and click **"Proceed to 192.168.x.x (unsafe)"**. HTTPS is strictly required by mobile OS browsers for WebRTC camera stream and GPS geolocation permissions.

---

### Q3: Why does the app show "Device Location Permission Pending"?
- **Answer**: Modern browsers require an explicit user gesture (button click) before popping up the native location access dialog.
- **Solution**: The app renders an interactive **`Allow Device GPS Access`** card. Click/tap it, then select **"While using the app" / "Allow"** in your browser dialog.
- **Indoor GPS**: If satellite lock takes $> 5\text{s}$, the app automatically falls back to cellular/Wi-Fi triangulation with high accuracy.

---

### Q4: Why is model loading slow on low-end mobile devices?
- **Answer**: Mobile devices with constrained RAM previously took time loading desktop-only models.
- **Solution**: We implemented mobile device detection (`isMobileDevice()`) that skips secondary object detectors on phones, pre-bundles WASM delegates, and uses GPU-to-CPU fallback for MediaPipe FaceMesh.

---

### Q5: Can I bypass PAN card face comparison for general photo capture?
- **Answer**: Yes! Simply edit `SingleFaceCapture/backend/.env`:
  ```env
  IS_FACE_MATCHING_ENABLED=false
  ```
  Restart the backend. The system will run 100% full liveness, anti-spoofing, and GPS auditing, but will bypass strict document vector matching and mark the verification status as `BYPASSED` / `COMPLETED`.

---

### Q6: MySQL Error: `ER_ACCESS_DENIED_ERROR` or `ER_BAD_DB_ERROR`
- **Answer**:
  1. Open MySQL Command Line or Workbench:
     ```sql
     CREATE DATABASE IF NOT EXISTS face_capture_db;
     ```
  2. Verify your password in `SingleFaceCapture/backend/.env`:
     ```env
     DB_USER=root
     DB_PASSWORD=YOUR_ACTUAL_MYSQL_PASSWORD
     ```

---

## 📄 License & Compliance

Internal Office Biometric KYC Platform — All Rights Reserved. Built for secure, auditable, and regulatory-compliant digital customer onboarding.

