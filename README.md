# ChadCheck — Privacy-First Facial Aesthetics & Physique Analysis Platform

ChadCheck is a **100% client-side, privacy-first, zero-cost** web application inspired by the visual clarity of Google Fit, powered by **in-browser MediaPipe computer vision** and **deterministic anthropometric analysis**.

All camera frames, landmark inference, metric calculations, reports, and longitudinal progress logs stay strictly on your device. No paid AI APIs, no cloud backend, and no raw image uploads.

---

## Key Features

- **Google Fit-Inspired Responsive Design**: Light, airy palette (`#F8FAFC` / `#FFFFFF`), concentric SVG progress rings, category-coded cards (Blue = Facial, Green = Physique, Orange = Posture, Purple = Overall), desktop sidebar + right-side insights panel, and mobile bottom navigation bar with full-screen camera scanning.
- **Guided 7-Angle Facial Scanner** (`MediaPipe Face Landmarker`):
  - Captures Front, Left 3/4, Left Profile, Right 3/4, Right Profile, Slight Upward Tilt, and Slight Downward Tilt.
  - Real-time 3D head pose estimation (yaw, pitch, roll) from MediaPipe facial transformation matrices.
  - Live quality gate that rejects dim/overexposed frames, blurry frames (Laplacian variance), excessive head movement, and poor framing — sampling 5 valid frames per angle and retaining the highest-quality frame.
  - Local photo analysis fallback using the same MediaPipe Face Landmarker model when no webcam is attached.
- **13-Metric Deterministic Facial Geometry Engine**:
  - Facial symmetry estimate, facial thirds, fWHR, interocular distance, eye spacing (one-eye rule), nose-to-face proportions, jaw width index, jaw-to-cheek width ratio, chin proportions, facial length-to-width ratio, lower-face chin-to-philtrum ratio, profile convexity geometry, and facial alignment / canthal tilt.
  - Every metric includes its measured value, reference range, visual gauge, confidence score, data source pill (`CV Estimate` / `Calculated Ratio`), explanation, and expandable reference methodology.
- **Guided 3-Angle Upper-Body & Posture Scanner** (`MediaPipe Pose Landmarker`):
  - Captures Front, Side, and Back relaxed postures with a live skeleton overlay, posture plumb line, and built-in step-back countdown timer.
  - Evaluates V-taper visual index, shoulder-to-waist visual ratio, torso & arm proportions, left-right shoulder symmetry, forward-head cervical offset, shoulder levelness, and torso plumb alignment.
  - Explicitly distinguishes **User Entered** measurements, **CV Visual Estimates**, and **Calculated Ratios** — never falsely claiming to measure muscle mass or body-fat percentage from webcam video.
- **Manual Height & Body Proportion Engine**:
  - Height (cm) is **manually entered** during onboarding or in My Profile and used as the reference anchor for normalized ratios (estimated shoulder-width-to-height, torso context, plus exact tape ratios when waist/shoulder/arm-span are entered).
- **Configurable Scoring Rubric**:
  - Customize category weights and playful entertainment tier thresholds (`Chad`, `High-tier normie`, `Normie`, `Below-average presentation`) in **Settings**.
- **Zero-API Local AI + Optional Ollama Integration**:
  - Works out of the box with a deterministic coaching engine.
  - Optionally connect a locally running [Ollama](https://ollama.com/) model (`http://localhost:11434`) for narrative explanations grounded strictly in measured CV results.
- **Progress Tracking & Exports**:
  - Interactive `Recharts` longitudinal graphs, side-by-side scan comparison with automatic **lighting & scan quality mismatch warnings**, structured vector **PDF Report** export (`jsPDF`), and a privacy-safe **Shareable PNG Result Card** rendered via HTML5 Canvas.
- **Privacy & Data Ownership**:
  - Persistent local storage via **IndexedDB** (`idb`) + LocalStorage preferences.
  - Raw camera frames are discarded by default.
  - Full JSON export, JSON backup import, and one-click **Delete All Local Data**.

---

## Local Setup & Development

### Prerequisites
- Node.js 20+ and npm 10+

### 1. Install dependencies
```bash
npm install
```

### 2. Stage MediaPipe WASM & `.task` models locally
```bash
npm run setup:mediapipe
```
This copies the `@mediapipe/tasks-vision` WASM runtime into `public/mediapipe/wasm` and downloads `face_landmarker.task` and `pose_landmarker_lite.task` into `public/models/` so inference runs locally even offline (with automatic CDN fallback if local model files are absent).

### 3. Run the development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser. Camera access requires `localhost` or `HTTPS`.

### 4. Type-check & Static Production Build
```bash
npm run typecheck
npm run build
```
The static export is generated in the `out/` directory.

---

## Optional Local AI Setup (Ollama)

ChadCheck never makes paid commercial AI API calls. To enable optional local LLM narratives:

1. Install [Ollama](https://ollama.com/) and pull a lightweight local model:
   ```bash
   ollama pull llama3.2
   ```
2. Start Ollama with browser CORS enabled:
   ```bash
   # macOS / Linux
   OLLAMA_ORIGINS="*" ollama serve

   # Windows PowerShell
   $env:OLLAMA_ORIGINS="*"; ollama serve
   ```
3. Open **Settings → Optional Local AI (Ollama)** in ChadCheck, click **Test Ollama Connection**, choose your model, and toggle **Enable**.

If Ollama is stopped or unreachable, ChadCheck seamlessly falls back to its built-in deterministic insights engine.

---

## Zero-Cost Deployment (Free Tier)

Because `next.config.ts` uses `output: "export"`, ChadCheck deploys as a pure static site with zero backend costs:

- **Vercel (Free Hobby Tier)**: Import the repository; Vercel automatically builds `next build` and serves the static bundle over HTTPS.
- **Cloudflare Pages (Free Tier)**: Connect the repository with build command `npm run setup:mediapipe && npm run build` and output directory `out`.

---

## Model Dependencies & Licences

| Component | Role | Licence |
|---|---|---|
| `@mediapipe/tasks-vision` | In-browser WebAssembly / WebGL vision runtime | Apache-2.0 (Google) |
| `face_landmarker.task` (float16) | 478-point 3D facial mesh & transformation matrix | Apache-2.0 (Google) |
| `pose_landmarker_lite.task` (float16) | 33-point upper-body pose & posture landmarks | Apache-2.0 (Google) |
| Next.js / React / Tailwind CSS | Web application framework & responsive UI | MIT |
| Recharts | Longitudinal progress line charts | MIT |
| Lucide React | Minimalist icon system | ISC |
| jsPDF | Client-side vector PDF report export | MIT |
| idb | Lightweight IndexedDB wrapper | ISC |
| Ollama (Optional) | User-hosted local LLM runtime | MIT |

---

## Scientific & Privacy Notice

- Camera-derived facial and physique ratios are computer-vision estimates affected by lens distortion, lighting, posture, and clothing — they are **not** medical, anthropometric-clinical, or body-composition measurements.
- Aesthetic scores and internet-culture tiers are **subjective, configurable, and entertainment-oriented**. Race, ethnicity, and other sensitive demographic traits are never used as scoring variables.
