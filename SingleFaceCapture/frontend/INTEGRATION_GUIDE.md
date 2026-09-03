# 🎨 Frontend Integration Guide

This guide explains how to drop and integrate the **SingleFaceCapture Frontend** into any React, Next.js, or Vite repository.

---

## 📦 What's Inside the `frontend/` Folder

```
frontend/
├── src/
│   ├── components/
│   │   ├── camera/CinematicCameraView.tsx       # 4:5 camera viewport with ambient glow
│   │   ├── face-guide/DynamicBiometricMeshOverlay.tsx # 468-landmark AI constellation mesh
│   │   ├── face-guide/BiometricFaceGuide.tsx    # Radial countdown & oval guide
│   │   ├── flow/UserRegistrationStep.tsx        # Step 1: User onboarding
│   │   ├── flow/PanUploadStep.tsx               # Step 2: PAN upload & OCR verification
│   │   └── status/CentralStatusBanner.tsx       # Live motion & error banner
│   ├── face-engine/                             # Client-side Anti-Spoofing & Liveness
│   │   ├── antiSpoofDetector.ts                 # Interactive challenge state machine & 7-D signature
│   │   ├── eyeStateDetector.ts                  # Eye aspect ratio (EAR) blink detection
│   │   ├── glassesDetector.ts                   # Forehead-normalized spectacles detector
│   │   ├── phoneDetector.ts                     # COCO-SSD neural handheld device detector
│   │   ├── screenBezelDetector.ts               # Symmetrical screen border analyzer
│   │   └── closeScreenDetector.ts               # Moiré subpixel lattice grid analyzer
│   ├── hooks/
│   │   └── useSingleBiometricCaptureSession.ts  # Master hook orchestrating capture & MySQL persistence
│   ├── pages/
│   │   ├── SingleFaceCapturePage.tsx            # Full-screen guided face capture interface
│   │   └── SingleCompletionScreen.tsx           # Verification match results & telemetry breakdown
│   ├── services/apiClient.ts                    # Dynamic relative API client (supports LAN/mobile)
│   ├── App.tsx                                  # Complete multi-step KYC verification workflow
│   └── index.ts                                 # Clean module export entry point
├── tailwind.config.js                           # Design tokens, biometric glows, & animations
└── vite.config.ts                               # Dev server with HTTPS proxy for mobile testing
```

---

## 🚀 Option 1: Run as a Standalone Frontend App

```bash
cd frontend
npm install
npm run dev -- --host
```
Open `http://localhost:5173` on PC, or `https://<YOUR_PC_IP>:5173` on mobile devices on the same Wi-Fi.

---

## 🔌 Option 2: Embed the Complete KYC Flow into an Existing React App

You can render the entire 4-step KYC onboarding flow (`User Registration -> PAN Upload -> Guided Capture -> Biometric Verification`) as a single component:

```tsx
import React from 'react';
import { KYCVerificationFlow } from './path/to/SingleFaceCapture/frontend/src';

export function KYCPage() {
  return (
    <div className="w-full h-screen">
      <KYCVerificationFlow />
    </div>
  );
}
```

---

## 🎯 Option 3: Embed Only the Guided Face Capture Camera

If your app already collects user information and PAN documents, and you only need the **AI Guided Face Capture & Anti-Spoofing Camera**:

```tsx
import React from 'react';
import { SingleFaceCapturePage } from './path/to/SingleFaceCapture/frontend/src';

export function MyFaceVerificationModal({ user, pan, onComplete }) {
  return (
    <SingleFaceCapturePage
      user={{ userId: user.id, fullName: user.name, email: user.email }}
      pan={{ panDocumentId: pan.id, panNumber: pan.number, panName: pan.name }}
      onNewSession={() => console.log('Session reset')}
      onOpenGallery={() => console.log('Open photo gallery')}
    />
  );
}
```

---

## 📋 Required NPM Dependencies for Your Host App

If copying the components into an existing React project, ensure your `package.json` includes:

```bash
npm install @mediapipe/tasks-vision @tensorflow/tfjs @tensorflow/tfjs-core @tensorflow/tfjs-backend-cpu @tensorflow-models/coco-ssd framer-motion lucide-react clsx tailwind-merge
```

---

## 🎨 Tailwind CSS Configuration

Add the biometric glowing animations to your `tailwind.config.js`:

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'apple-dark': '#0c0d14',
        'apple-accent': '#0A84FF',
        'apple-green': '#30D158',
        'apple-red': '#FF453A',
        'apple-amber': '#FF9F0A',
      },
      boxShadow: {
        'glow-green': '0 0 25px rgba(48, 209, 88, 0.4)',
        'glow-amber': '0 0 25px rgba(255, 159, 10, 0.4)',
        'glow-red': '0 0 25px rgba(255, 69, 58, 0.4)',
        'glow-blue': '0 0 25px rgba(10, 132, 255, 0.4)',
      },
    },
  },
  plugins: [],
};
```

---

## 🌐 Connecting to Your Backend

The frontend API client (`src/services/apiClient.ts`) uses relative API URLs (`/api/...`).
To connect it to your backend:
1. **In Vite / Local Dev**: Configure `vite.config.ts` proxy:
   ```typescript
   server: {
     proxy: {
       '/api': { target: 'http://localhost:5000', changeOrigin: true },
     }
   }
   ```
2. **In Production (Vercel / Nginx / Docker)**: Configure your reverse proxy to forward `/api` requests to your backend service.
