const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const overlayCanvas = document.getElementById("overlay-canvas");

const ctx = canvas.getContext("2d", { willReadFrequently: true });
const overlayCtx = overlayCanvas.getContext("2d");

const cursor = document.getElementById("hand-cursor");
const colorPicker = document.getElementById("colorPicker");
const colorPickerWrapper = document.querySelector(".custom-color-wrapper");

let currentTool = "draw"; 
let currentColor = "black";
let brushSize = 10;
let isPinching = false;
let startShapeX = null;
let startShapeY = null;
let prevX = null;
let prevY = null;
let shapeBackup = null;

let videoW = 640;
let videoH = 480;

let systemActive = true;
let hasDrawn = false;

function isFingerExtended(landmarks, tipIdx, pipIdx) {
    const wrist = landmarks[0];
    const tip = landmarks[tipIdx];
    const pip = landmarks[pipIdx];
    return Math.hypot(tip.x - wrist.x, tip.y - wrist.y) > Math.hypot(pip.x - wrist.x, pip.y - wrist.y);
}

function setupCanvasDimensions() {
    videoW = video.videoWidth || 640;
    videoH = video.videoHeight || 480;
    canvas.width = videoW;
    canvas.height = videoH;
    overlayCanvas.width = videoW;
    overlayCanvas.height = videoH;
}
video.addEventListener('loadedmetadata', setupCanvasDimensions);
setupCanvasDimensions();

window.addEventListener('resize', () => {});

// Color logic
const colorBtns = document.querySelectorAll(".color-btn");
function selectColor(c) {
  currentColor = c;
  colorBtns.forEach(b => b.classList.remove("active"));
  colorPickerWrapper.classList.remove("active");
  const btn = document.querySelector(`.color-btn[data-color="${c}"]`);
  if (btn) btn.classList.add("active");
  else colorPickerWrapper.classList.add("active");
}
colorBtns.forEach(b => b.addEventListener("click", () => selectColor(b.dataset.color)));
colorPicker.addEventListener("input", (e) => selectColor(e.target.value));
colorPicker.addEventListener("click", () => selectColor(colorPicker.value));

const sizeSlider = document.getElementById("sizeSlider");
const sizeValue = document.getElementById("sizeValue");
function updateSizeLabel() {
  const label = currentTool === "eraser" ? "Eraser size" : "Brush size";
  sizeValue.textContent = `${label}: ${brushSize}px`;
}
sizeSlider.addEventListener("input", (e) => {
  brushSize = Number(e.target.value);
  updateSizeLabel();
});
updateSizeLabel();

const jsPDFConstructor = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : (window.jsPDF || window.jspPDF || null);

// Tool logic
const toolBtns = document.querySelectorAll(".tool-btn");
function selectTool(t) {
  if (t === "clear") {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasDrawn = false;

    // Additionally clear all hovering placed 3D stamps
    document.querySelectorAll('.stamped-drawing').forEach(s => s.remove());

    const btn = document.querySelector(`.tool-btn[data-tool="clear"]`);
    btn.classList.add("active");
    setTimeout(() => btn.classList.remove("active"), 200);
    return;
  }
  if (t === "savepdf") {
    saveCanvasAsPdf();
    const btn = document.querySelector(`.tool-btn[data-tool="savepdf"]`);
    if (btn) {
      btn.classList.add("active");
      setTimeout(() => btn.classList.remove("active"), 200);
    }
    return;
  }
  currentTool = t;
  toolBtns.forEach(b => b.classList.remove("active"));
  const selected = document.querySelector(`.tool-btn[data-tool="${t}"]`);
  if (selected) selected.classList.add("active");
  updateSizeLabel();
}
toolBtns.forEach(b => b.addEventListener("click", () => selectTool(b.dataset.tool)));

function stampCanvas() {
    if (!hasDrawn) return;
    
    logDiagnostic("Feature Locked: Stamped onto background!");

    const stamp = document.createElement("img");
    stamp.src = canvas.toDataURL("image/png");
    stamp.className = "stamped-drawing";
    
    const hX = window.hologramX || 0;
    const hY = window.hologramY || 0;
    const rX = window.hologramRotX || 0; 
    const rY = window.hologramRotY || 0;
    const s = window.hologramScale || 1;
    
    stamp.style.transform = `perspective(1000px) translate3d(${hX}px, ${hY}px, 0) rotateX(${rX}deg) rotateY(${rY}deg) scale(${s}) scaleX(-1)`;
    document.body.appendChild(stamp);
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasDrawn = false;
}

// Tracking Setup
let lastHoveredElement = null;
let pinchDebounce = false;

const hands = new Hands({
  locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${file}`
});
hands.setOptions({
  maxNumHands: 1,
  modelComplexity: 1,
  minDetectionConfidence: 0.65,
  minTrackingConfidence: 0.65
});
hands.onResults(onResults);

const camera = new Camera(video, {
  onFrame: async () => {
    try {
        await hands.send({ image: video });
    } catch (e) {
        logDiagnostic("AI Error: " + (e.message || e));
    }
  },
  width: 640,
  height: 480
});

const debugPanel = document.createElement('div');
debugPanel.style.position = 'absolute';
debugPanel.style.top = '10px';
debugPanel.style.right = '10px';
debugPanel.style.color = 'lime';
debugPanel.style.zIndex = '9999';
debugPanel.style.backgroundColor = 'rgba(0,0,0,0.5)';
debugPanel.style.padding = '10px';
debugPanel.style.borderRadius = '5px';
debugPanel.style.maxWidth = '300px';
debugPanel.style.wordWrap = 'break-word';
document.body.appendChild(debugPanel);

let lastLog = "";
function logDiagnostic(msg) {
    if (msg === lastLog) return;
    lastLog = msg;
    debugPanel.innerHTML = 'System Status: ' + msg;
}

logDiagnostic("Starting camera...");
camera.start().catch(e => logDiagnostic("Camera Error: " + e));

function onResults(results) {
  if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
    overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    cursor.style.display = "none";
    if (isPinching && ["rectangle", "circle"].includes(currentTool)) shapeBackup = null;
    isPinching = false;
    startShapeX = null; startShapeY = null; prevX = null; prevY = null;
    if (lastHoveredElement) {
        lastHoveredElement.classList.remove("hovered");
        lastHoveredElement = null;
    }
    return;
  }
  
  overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
  const landmarks = results.multiHandLandmarks[0];

  // Gesture Recognition Heuristics
  const extendedFingers = [
      isFingerExtended(landmarks, 4, 3) && (landmarks[4].y < landmarks[3].y), // Thumb (must point UP roughly)
      isFingerExtended(landmarks, 8, 6),  // Index
      isFingerExtended(landmarks, 12, 10),// Middle
      isFingerExtended(landmarks, 16, 14),// Ring
      isFingerExtended(landmarks, 20, 18) // Pinky
  ];
  
  const extendedCount = (extendedFingers[1]?1:0) + (extendedFingers[2]?1:0) + (extendedFingers[3]?1:0) + (extendedFingers[4]?1:0);
  
  // SPATIAL STICKER STAMPING LOGIC
  if (extendedCount === 0 && extendedFingers[0]) {
      if (!systemActive) {
          stampCanvas(); // Transition out of Hologram mode spawns a sticker in the background!
      }
      systemActive = true;
      logDiagnostic("Tracking ACTIVE! ✨ (Thumbs Up)");
  } else if (extendedCount >= 4) {
      systemActive = false;
      logDiagnostic("Tracking PAUSED ✋ (Open Hand)");
  } else if (systemActive) {
      logDiagnostic("Tracking ACTIVE! ✨ (Ready)");
  }

  // Draw the net-like structure (skeleton)
  if (typeof drawConnectors !== 'undefined' && typeof drawLandmarks !== 'undefined') {
      overlayCtx.save();
      const netColor = systemActive ? '#00E676' : '#FF1744'; // Green if active, Red if paused
      drawConnectors(overlayCtx, landmarks, HAND_CONNECTIONS, {color: netColor, lineWidth: 3});
      drawLandmarks(overlayCtx, landmarks, {color: '#FFFFFF', lineWidth: 1, radius: 3});
      overlayCtx.restore();
  }

  // Calculating display physical aspect ratio
  const winW = window.innerWidth;
  const winH = window.innerHeight;
  const scale = Math.max(winW / videoW, winH / videoH);
  const renderW = videoW * scale;
  const renderH = videoH * scale;
  const offsetX = (winW - renderW) / 2;
  const offsetY = (winH - renderH) / 2;

  const index = landmarks[8];
  const thumb = landmarks[4];

  // Canvas-native mapping
  const drawX = index.x * videoW;
  const drawY = index.y * videoH;

  // DOM Screen Mapping
  const cx = index.x * renderW + offsetX;
  const cy = index.y * renderH + offsetY;
  const screenX = winW - cx;
  const screenY = cy;

  cursor.style.display = "block";
  cursor.style.left = `${screenX}px`;
  cursor.style.top = `${screenY}px`;

  // Calculate distance for pinch mapping
  const distPixels = Math.hypot((index.x - thumb.x) * renderW, (index.y - thumb.y) * renderH);
  const pinchThreshold = 45;

  if (!systemActive) {
      // --- HOLOGRAM SPATIAL MODE ---
      cursor.style.display = "block";
      cursor.style.left = `${screenX}px`;
      cursor.style.top = `${screenY}px`;
      cursor.style.background = "rgba(0, 200, 255, 0.7)"; 
      cursor.style.boxShadow = "0 0 20px rgba(0, 200, 255, 0.9)";

      const rotateX = (screenY / winH - 0.5) * -50; 
      const rotateY = (screenX / winW - 0.5) * 50; 
      window.hologramRotX = rotateX;
      window.hologramRotY = rotateY;

      const handSize = Math.hypot((landmarks[9].x - landmarks[0].x) * winW, (landmarks[9].y - landmarks[0].y) * winH);
      const targetScale = Math.max(0.4, Math.min(3, handSize / 150)); 
      if (typeof window.hologramScale === 'undefined') window.hologramScale = 1;
      window.hologramScale += (targetScale - window.hologramScale) * 0.1; 

      if (distPixels < pinchThreshold) {
          if (!isPinching) {
              isPinching = true;
              cursor.classList.add("pinched");
              prevX = screenX;
              prevY = screenY;
          } else {
              if (typeof window.hologramX === 'undefined') window.hologramX = 0;
              if (typeof window.hologramY === 'undefined') window.hologramY = 0;
              window.hologramX += (screenX - prevX);
              window.hologramY += (screenY - prevY);
              prevX = screenX;
              prevY = screenY;
          }
      } else {
          isPinching = false;
          cursor.classList.remove("pinched");
      }

      const hX = window.hologramX || 0;
      const hY = window.hologramY || 0;
      canvas.style.transition = isPinching ? "none" : "transform 0.1s ease-out";
      canvas.style.transform = `perspective(1000px) translate3d(${hX}px, ${hY}px, 0) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(${window.hologramScale}) scaleX(-1)`;
      
      if (shapeBackup) shapeBackup = null;
      startShapeX = null; startShapeY = null;
      return; 
  } else {
      // RESET HOLOGRAM MODE
      cursor.style.background = "rgba(255, 64, 129, 0.7)";
      cursor.style.boxShadow = "0 0 15px rgba(255, 64, 129, 0.8)";
      canvas.style.transition = "transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)";
      canvas.style.transform = `scaleX(-1)`;
      window.hologramX = 0;
      window.hologramY = 0;
      window.hologramRotX = 0;
      window.hologramRotY = 0;
      window.hologramScale = 1;
  }

  let elems = document.elementsFromPoint(screenX, screenY);
  let uiElem = elems ? elems.find(e => e.classList && (e.classList.contains("color-btn") || e.classList.contains("action-btn") || e.id === "colorPicker" || e.id === "sizeSlider")) : null;
  
  if (!uiElem && lastHoveredElement && distPixels < pinchThreshold + 20) {
      uiElem = lastHoveredElement;
  }

  if (lastHoveredElement && lastHoveredElement !== uiElem) lastHoveredElement.classList.remove("hovered");
  if (uiElem) {
    uiElem.classList.add("hovered");
    lastHoveredElement = uiElem;
  } else {
    lastHoveredElement = null;
  }

  if (distPixels < pinchThreshold) {
    if (!isPinching) {
      isPinching = true;
      cursor.classList.add("pinched");

      if (uiElem) {
        if (uiElem.id === "sizeSlider") {
            pinchDebounce = true;
        } else {
            uiElem.click();
            pinchDebounce = true;
            return;
        }
      } else {
        pinchDebounce = false;
      }

      if (currentTool === "draw" || currentTool === "eraser") {
         prevX = drawX;
         prevY = drawY;
      } else if (currentTool === "rectangle" || currentTool === "circle") {
         startShapeX = drawX;
         startShapeY = drawY;
         shapeBackup = ctx.getImageData(0, 0, canvas.width, canvas.height);
      }
    } else {
      if (pinchDebounce) {
          if (lastHoveredElement && lastHoveredElement.id === "sizeSlider") {
              const rect = lastHoveredElement.getBoundingClientRect();
              let percent = (screenX - rect.left) / rect.width;
              percent = Math.max(0, Math.min(1, percent));
              const slider = lastHoveredElement;
              const min = parseFloat(slider.min);
              const max = parseFloat(slider.max);
              slider.value = min + percent * (max - min);
              slider.dispatchEvent(new Event('input'));
          }
          return;
      }
      
      ctx.lineWidth = brushSize;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      
      if (currentTool === "draw" || currentTool === "eraser") {
          hasDrawn = true;
          ctx.beginPath();
          ctx.moveTo(prevX, prevY);
          ctx.lineTo(drawX, drawY);
          if (currentTool === "eraser") {
              ctx.globalCompositeOperation = "destination-out";
              ctx.strokeStyle = "rgba(0,0,0,1)";
          } else {
              ctx.globalCompositeOperation = "source-over";
              ctx.strokeStyle = currentColor;
          }
          ctx.stroke();
          prevX = drawX;
          prevY = drawY;
      } else if (currentTool === "rectangle" || currentTool === "circle") {
          hasDrawn = true;
          if (shapeBackup) ctx.putImageData(shapeBackup, 0, 0);
          ctx.globalCompositeOperation = "source-over";
          ctx.strokeStyle = currentColor;
          ctx.beginPath();
          if (currentTool === "rectangle") {
             ctx.rect(startShapeX, startShapeY, drawX - startShapeX, drawY - startShapeY);
          } else if (currentTool === "circle") {
             const radius = Math.hypot(drawX - startShapeX, drawY - startShapeY);
             ctx.arc(startShapeX, startShapeY, radius, 0, 2 * Math.PI);
          }
          ctx.stroke();
      }
    }
  } else {
    if (isPinching) {
      isPinching = false;
      cursor.classList.remove("pinched");
      shapeBackup = null;
      startShapeX = null; startShapeY = null; prevX = null; prevY = null;
      pinchDebounce = false;
    }
  }
}

function saveCanvasAsPdf() {
  if (!canvas) return;
  if (!jsPDFConstructor) {
    logDiagnostic("PDF export unavailable: jsPDF failed to load.");
    return;
  }
  
  const tempCanvas = document.createElement("canvas");
  tempCanvas.width = canvas.width;
  tempCanvas.height = canvas.height;
  const tCtx = tempCanvas.getContext("2d");
  
  tCtx.translate(tempCanvas.width, 0);
  tCtx.scale(-1, 1);
  tCtx.drawImage(canvas, 0, 0);
  
  const imgData = tempCanvas.toDataURL('image/png');
  const pdfWidth = tempCanvas.width;
  const pdfHeight = tempCanvas.height;
  
  const pdf = new jsPDFConstructor({ orientation: pdfWidth >= pdfHeight ? 'landscape' : 'portrait', unit: 'px', format: [pdfWidth, pdfHeight] });
  pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
  pdf.save('air-drawing.pdf');
}
