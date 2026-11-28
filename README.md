# Air Draw ✨

**Draw on screen with just your index finger — no mouse, no keyboard, no touchscreen.**

Air Draw uses your webcam and real-time hand tracking so people who can't easily type or use a mouse can still draw, sketch, and save their work. Everything runs in the browser.

---

## Features

- **Hand-tracked drawing** — your index fingertip becomes a virtual cursor; pinch to draw.
- **Touch-free toolbar** — hover the cursor over a tool and pinch to select it.
- **Tools** — freehand draw, eraser, rectangle, circle, clear canvas.
- **Colors** — 4 presets (black, red, blue, green) plus a custom color picker.
- **Adjustable brush/eraser size** — 2 px to 40 px.
- **Export to PDF** — saves your drawing as `air-drawing.pdf` (mirroring from the webcam view is corrected automatically).
- **Hologram stamping (experimental)** — stamp a finished drawing onto the scene as a floating 3D layer that can be positioned, rotated, and scaled.
- **Private by design** — hand tracking runs locally in your browser; no video is uploaded anywhere.

---

## Tech Stack

| Purpose | Technology |
|---|---|
| Hand tracking | [MediaPipe Hands](https://developers.google.com/mediapipe) (21 hand landmarks, 1 hand, 0.65 detection/tracking confidence) |
| Camera feed | MediaPipe Camera Utils |
| Rendering | HTML5 Canvas (drawing layer + overlay layer) |
| PDF export | jsPDF |
| UI | Vanilla JavaScript, HTML, CSS |

---

## How It Works

1. The webcam feed goes to MediaPipe Hands, which returns 21 landmarks per frame.
2. A finger counts as "extended" if its tip is farther from the wrist than its middle joint (PIP).
3. The distance between the thumb tip and index tip is used to detect a **pinch** (pen down).
4. The index-finger position is mapped from camera coordinates to canvas and screen coordinates, so the same cursor can both draw and press toolbar buttons.
5. Shapes (rectangle and circle) are previewed live by restoring a canvas snapshot on every frame until you release the pinch.

---

## Getting Started

The camera only works on `localhost` or HTTPS, so serve the folder instead of opening the file directly:

```bash
git clone https://github.com/ananya411-robinson/Air-Drawing-.git
cd Air-Drawing-/scible
python3 -m http.server 8000
```

Open http://localhost:8000 in Chrome and allow camera access.

**Tips:** use good lighting, keep one hand in frame, and stay about 0.5–1 m from the camera.

---

## Project Structure

```
Air-Drawing-/
└── scible/
    ├── index.html   # Toolbar, video and canvas layers, library imports
    ├── script.js    # Hand tracking, gesture logic, drawing tools, PDF export
    └── style.css
```

---

## Roadmap

- [ ] Undo / redo
- [ ] Gesture shortcuts (e.g. open palm to clear)
- [ ] Two-hand support
- [ ] Export as PNG
- [ ] Hosted live demo

---

## Author

[ananya411-robinson](https://github.com/ananya411-robinson)
