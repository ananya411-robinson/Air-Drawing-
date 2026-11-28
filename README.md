# Air Draw

Draw on the screen using only your index finger and a webcam. I built this for people who find it hard to use a keyboard or mouse. All hand tracking runs in the browser, so no video leaves your computer.

## Features

* Your index fingertip controls a cursor on screen. Pinch your thumb and index finger to draw.
* Hover over a toolbar button and pinch to select it, so no mouse is needed.
* Tools: pen, eraser, rectangle, circle and clear.
* Four preset colors plus a custom color picker.
* Brush and eraser size from 2 px to 40 px.
* Save the drawing as a PDF (`air-drawing.pdf`). The mirrored webcam view is flipped back before saving.
* Experimental stamp mode that places a finished drawing on the screen as a 3D layer you can move, rotate and scale.

## Tech stack

| Purpose | Technology |
|---|---|
| Hand tracking | [MediaPipe Hands](https://developers.google.com/mediapipe) |
| Camera input | MediaPipe Camera Utils |
| Drawing | HTML5 Canvas (one drawing layer and one overlay layer) |
| PDF export | jsPDF |
| UI | HTML, CSS, JavaScript |

## How it works

1. MediaPipe Hands returns 21 landmarks for one hand on every frame.
2. A finger counts as extended when its tip is farther from the wrist than its middle joint.
3. The distance between the thumb tip and index tip decides whether you are pinching.
4. The fingertip position is mapped from camera space to the canvas and to the page, so the same cursor can draw and press buttons.
5. Rectangles and circles are previewed live by restoring a saved copy of the canvas on each frame until you release the pinch.

## Running locally

Browsers only allow camera access on localhost or HTTPS, so run a small local server instead of opening the file directly.

```bash
git clone https://github.com/ananya411-robinson/Air-Drawing-.git
cd Air-Drawing-/scible
python3 -m http.server 8000
```

Open http://localhost:8000 in Chrome and allow camera access. It works best in good light with one hand in view, about half a metre to a metre from the camera.

## Files

```
scible/
├── index.html    toolbar, video and canvas layers
├── script.js     hand tracking, gestures, tools, PDF export
└── style.css
```

## Planned

* Undo and redo
* Gesture shortcuts, for example open palm to clear
* Two hand support
* PNG export
* Hosted demo
