# CrossSight — AI-Powered Proactive Road Safety Intelligence System

**Developed for:** Road Safety Innovation Challenge and Hackathon 2027, India

---

## 1. Project Introduction

**CrossSight** is a browser-local computer vision and road-safety intelligence application engineered to identify hazardous interactions between two-wheeler riders, pedestrians, cyclists, and four-wheeled or heavy vehicles before they escalate into severe road crashes.

Instead of relying on reactive post-crash CCTV review, CrossSight analyses live webcam streams or uploaded road footage directly in the browser, tracks persistent road-user trajectories, monitors user-defined pedestrian crossing zones, computes explainable visual near-miss risk indicators, and translates recurring patterns into actionable road-engineering and enforcement interventions.

---

## 2. Problem Statement

Indian urban roads, intersections, school zones, market corridors, and highway service roads face disproportionately high casualties among vulnerable road users (VRUs)—specifically **motorcycle/scooter riders**, **pedestrians**, and **cyclists**. Existing traffic monitoring setups primarily record incidents after accidents happen, leaving traffic engineers and enforcement agencies without proactive near-miss telemetry or micro-level conflict hotspot intelligence.

---

## 3. Selected Hackathon Theme

**Proactive AI & Computer Vision for Vulnerable Road User (Two-Wheeler & Pedestrian) Safety in India**

---

## 4. Innovation and Novelty

- **Reactive to Proactive Shift:** Identifies visual near-miss indicators, converging trajectories, and crossing-zone encroachments prior to collision.
- **100% Local Browser Inference:** Runs TensorFlow.js (`COCO-SSD`) on-device via WebGL/CPU with zero paid cloud API keys and zero raw video uploads.
- **1.0s Forward Trajectory Prediction & Visual TTP:** Renders constant-velocity 1.0-second motion vectors ahead of moving vehicles/two-wheelers and computes an uncalibrated 2D image-plane Time-to-Proximity (TTP) proxy.
- **Live Spatial Conflict Heatmap:** Accumulates recurring near-miss interaction coordinates into a real-time Gaussian-style conflict hotspot overlay.
- **Edge Privacy Masking Shields:** Applies local pixel/shield masking over pedestrian head regions and vehicle plate regions during canvas rendering before frame thumbnails are archived.
- **Explainable Multi-Factor Scoring & What-If Calibration:** Breaks down every 0–100 risk score into four auditable factors (proximity, converging trajectory, crossing-zone intrusion, persistence) with an interactive Low/Balanced/High sensitivity simulator.
- **Strict Separation of Real & Simulated Telemetry:** Keeps neural-network detections strictly separate from 3 deterministic demonstration scenarios (`Urban Crossing`, `School Zone`, `Night Market`), plus an offline WebM sample clip generator.
- **Pattern-Driven Safety Engineering:** Correlates interaction-pair matrices, repeated intrusions, two-wheeler conflicts, and night-time clustering into concrete infrastructure recommendations.

---

## 5. Key Features & Modules

- **Module A — Command Center:** Executive KPIs (videos analysed, objects detected, pedestrians, two-wheelers, risk events, high-risk incidents, average visual risk score, active live sessions), near-miss trend chart, high-risk corridors, recent incident feed, and recent analysis sessions.
- **Module B — Live Road Monitoring:** WebRTC camera stream integration with live FPS/latency readout, bounding boxes, persistent track IDs, 1s trajectory vectors, spatial heatmap toggle, privacy mask toggle, crossing-zone overlays, and instant risk alerts.
- **Module C — Video Intelligence Lab:** Local MP4/WebM/MOV/OGG upload, offline synthetic WebM sample generator, frame-sampled COCO-SSD detection, live mid-stream overlay/threshold controls, centroid tracking table, timestamped event timeline with click-to-seek, CSV/JSON export, and 3-scenario Interactive Road Demo.
- **Module D — Near-Miss Risk Engine:** Explainable 0–100 visual risk scoring (`LOW`, `MEDIUM`, `HIGH`), Visual TTP indicator, interaction-pair filter (`2W ↔ Pedestrian`, `Car/Heavy ↔ Pedestrian`, `2W ↔ Vehicle`, `Vehicle ↔ Cyclist`), 4-factor breakdown bars, What-If sensitivity calibration simulator, and one-click promotion to Incident Management.
- **Module E — Pedestrian Crossing Safety:** Interactive canvas polygon editor with `Undo` vertex and `Standard Zebra Crossing Template` preset to calibrate crossing zones, school zones, and junction aprons on a road plane or uploaded reference frame.
- **Module F — Risk Intelligence Map:** Leaflet + OpenStreetMap corridor visualization with severity/date filters, manual road-location registration, and honest handling of unmapped coordinates (`Coordinates Unavailable`).
- **Module G — Incident Management:** Automated alert queue separated from human-verified incidents, review statuses (`New`, `Under Review`, `Verified`, `Resolved`, `False Positive`), officer remarks, deletion, CSV/JSON export, and printable audit briefs.
- **Module H & I — Analytics & Recommendation Engine:** Interaction Pair Risk Matrix, road-user exposure volume, location-wise risk & crossing violations, 24-hour distribution charts, and pattern-triggered engineering recommendations.
- **Settings & Privacy Governance:** Persistent IndexedDB/localStorage configuration for confidence threshold, sensitivity, frame interval, enabled classes, edge privacy masking defaults, retention window, dark/light theme, and one-click deletion of stored records.

---

## 6. Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion (`motion/react`), Recharts
- **Computer Vision:** TensorFlow.js (`@tensorflow/tfjs`), COCO-SSD (`@tensorflow-models/coco-ssd`), HTML5 Canvas 2D API, custom Centroid + IoU Multi-Object Tracker
- **Mapping:** Leaflet + OpenStreetMap tiles (with offline coordinate fallback list)
- **Persistence:** Browser IndexedDB with `localStorage` fallback

---

## 7. Architecture & Project Directory Structure

```text
/
├── index.html
├── metadata.json
├── package.json
├── README.md
└── src/
    ├── App.tsx
    ├── index.css
    ├── main.tsx
    ├── types/
    │   └── index.ts
    ├── utils/
    │   └── formatters.ts
    ├── context/
    │   └── RakshaContext.tsx
    ├── services/
    │   ├── analytics/
    │   │   ├── metrics.ts
    │   │   └── recommendations.ts
    │   ├── cv/
    │   │   ├── canvasRenderer.ts
    │   │   ├── cocoDetector.ts
    │   │   ├── objectTracker.ts
    │   │   ├── riskEngine.ts
    │   │   └── zoneGeometry.ts
    │   ├── demo/
    │   │   ├── demoSeedData.ts
    │   │   ├── sampleVideoGenerator.ts
    │   │   └── simulatedScenarioEngine.ts
    │   └── storage/
    │       └── persistence.ts
    ├── components/
    │   ├── common/
    │   │   ├── DatasetBanner.tsx
    │   │   └── NotificationDrawer.tsx
    │   └── layout/
    │       ├── Sidebar.tsx
    │       └── TopHeader.tsx
    └── pages/
        ├── AboutPage.tsx
        ├── AnalyticsPage.tsx
        ├── CommandCenterPage.tsx
        ├── IncidentsPage.tsx
        ├── LiveMonitoringPage.tsx
        ├── NearMissPage.tsx
        ├── PedestrianSafetyPage.tsx
        ├── RiskMapPage.tsx
        ├── SettingsPage.tsx
        └── VideoIntelligencePage.tsx
```

---

## 8. Installation & Running Locally

### Environment Requirements
- Node.js `>= 18.0.0` (recommended `20.x` or `22.x`)
- Modern desktop browser with WebGL enabled (Chrome, Edge, Firefox)
- Internet access on first load only to fetch the pre-trained COCO-SSD weights and OpenStreetMap tiles (cached by browser afterward; Demo Simulator and IndexedDB work offline).

### Commands
```bash
# 1. Install dependencies
npm install

# 2. Start development server on port 3000
npm run dev

# 3. Type-check
npm run lint

# 4. Build production bundle
npm run build
```

---

## 9. Computer Vision Model & Credits

- **Model:** `@tensorflow-models/coco-ssd` (`lite_mobilenet_v2` backbone) running on `@tensorflow/tfjs`.
- **Dataset Credit:** Pre-trained on the **Microsoft COCO (Common Objects in Context)** dataset.
- **Filtered Classes Mapped:** `person` (Pedestrian), `motorcycle` (Two-Wheeler), `bicycle` (Cyclist), `car`, `bus`, `truck`.
- **Tracking:** Custom deterministic `CentroidObjectTracker` combining constant-velocity prediction, normalized centroid distance, and bounding-box IoU gating to preserve persistent `TRK-XXX` IDs across frames.

---

## 10. Risk Scoring Methodology

Every eligible road-user pair (e.g., `motorcycle ↔ person`, `car ↔ person`, `motorcycle ↔ car/bus/truck`, `vehicle ↔ bicycle`) is evaluated across four explainable 2D image-plane indicators:

1. **Bounding-Box Proximity (`0–30` pts):** Edge-to-edge separation normalized by average object diagonal.
2. **Converging Trajectory (`0–25` pts):** Positive closing velocity derived from consecutive frame centroids.
3. **Crossing-Zone Intrusion (`0–25` pts):** Point-in-polygon ground-contact check inside active pedestrian crossing zones, elevated when both vehicles and pedestrians occupy the zone simultaneously.
4. **Interaction Persistence (`0–20` pts):** Consecutive frames and elapsed duration spent in close proximity.

The summed score is scaled by the operator's sensitivity setting (`0.82x` Low, `1.0x` Balanced, `1.2x` High), clamped to `0–100`, and classified as:
- **LOW (`0–34`):** Normal movement without significant conflict indicators.
- **MEDIUM (`35–64`):** Potentially unsafe proximity or single-actor crossing encroachment.
- **HIGH (`65–100`):** Sustained close interaction, converging trajectories, or simultaneous crossing-zone conflict.

---

## 11. Honest Technical Limitations

- **Uncalibrated Monocular Geometry:** Without camera-specific homography/extrinsic calibration, a single 2D camera cannot measure true metric distances (meters) or physical vehicle speeds (km/h). Risk scores are visual proxies, not confirmed physical collision probabilities.
- **COCO-SSD Class Coverage:** COCO-SSD does not include dedicated classes for Indian three-wheeled auto-rickshaws or e-rickshaws, which may be classified under `car` or `motorcycle` depending on viewpoint.
- **Occlusion & Lighting:** Severe night glare, heavy rain, or dense bumper-to-bumper occlusion can reduce detection confidence or fragment track IDs.
- **No Fabricated Benchmarks:** No synthetic precision, recall, F1 score, or accident-reduction percentage claims are asserted without an externally evaluated ground-truth Indian road test set.

---

## 12. Privacy & Security Considerations

- Camera permission is requested strictly upon explicit user action and released immediately when monitoring stops.
- No automatic background recording or remote video uploads occur.
- No facial recognition, license-plate OCR, or personal biometric data is collected or stored.
- Configurable local retention policy and one-click deletion of stored incidents and sessions.

---

## 13. Hackathon Demonstration Instructions (2-Minute Sequence)

1. Open **Command Center** to frame the problem and baseline metrics (toggle between *Combined View* and *Real Analysis Only*).
2. Open **Pedestrian Safety** to show or draw a custom zebra-crossing polygon zone.
3. Open **Video Intelligence Lab**, upload a local road video (MP4/WebM) and click **Start AI Analysis**—or switch to **Demo Simulator (Simulated Data)** if no sample video file is attached.
4. Show live bounding boxes, persistent `TRK-XXX` tracking IDs, crossing-zone conflict overlays, and the timestamped event timeline.
5. Click **Inspect Score** on a flagged event to review the 4-factor breakdown in **Near-Miss Detection**.
6. Open **Incident Management** to verify an automated alert, add remarks, and export CSV/JSON or printable reports.
7. Open **Analytics** to show location hotspots, hourly distributions, and pattern-triggered engineering recommendations.

---

## 14. Future Scope

- Fine-tuning lightweight custom models (e.g., YOLOv8/ONNX WebGPU) on Indian Road Dataset (IDD) classes including auto-rickshaws, tempos, and helmet/triple-riding attributes.
- Ground-plane homography calibration tool allowing operators to mark two known lane widths for approximate metric speed/TTC estimation.
- Edge deployment onto Jetson / Raspberry Pi roadside units sending lightweight anonymized JSON risk telemetry.
