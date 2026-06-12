const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const canvasArea = document.getElementById('canvasArea');
const textInput = document.getElementById('textInput');

let tool = 'pen';
let drawing = false;
let color = '#000000';
let size = 5;
let opacity = 1;
let startX, startY;
let snapshot;
let history = [];
let redoStack = [];
let textX, textY;

// ── INIT ──────────────────────────────────────────────
function initCanvas() {
  canvas.width = Math.max(canvasArea.clientWidth - 40, 800);
  canvas.height = Math.max(canvasArea.clientHeight - 40, 600);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  document.getElementById('statusSize').textContent = `Canvas: ${canvas.width} × ${canvas.height}`;
  saveHistory();
}

window.addEventListener('load', initCanvas);
window.addEventListener('resize', () => {
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  initCanvas();
  ctx.putImageData(imgData, 0, 0);
});

// ── HISTORY ───────────────────────────────────────────
function saveHistory() {
  history.push(canvas.toDataURL());
  if (history.length > 40) history.shift();
  redoStack = [];
}

function undo() {
  if (history.length <= 1) return;
  redoStack.push(history.pop());
  loadState(history[history.length - 1]);
}

function redo() {
  if (!redoStack.length) return;
  const state = redoStack.pop();
  history.push(state);
  loadState(state);
}

function loadState(dataURL) {
  const img = new Image();
  img.src = dataURL;
  img.onload = () => ctx.drawImage(img, 0, 0);
}

// ── TOOL / SIZE / COLOR ───────────────────────────────
function setTool(t) {
  tool = t;
  document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('tool-' + t).classList.add('active');
  document.getElementById('statusTool').textContent = 'Tool: ' + t.charAt(0).toUpperCase() + t.slice(1);
  canvas.style.cursor = t === 'eraser' ? 'cell' : t === 'fill' ? 'copy' : t === 'text' ? 'text' : 'crosshair';
  textInput.style.display = 'none';
}

function updateSize(v) {
  size = v;
  document.getElementById('sizeVal').textContent = v;
}

function updateOpacity(v) {
  opacity = v / 100;
  document.getElementById('opacityVal').textContent = v;
}

function updateColor(v) {
  color = v;
  document.getElementById('colorPicker').value = v;
}

function pickColor(v) {
  color = v;
  document.getElementById('colorPicker').value = v;
}

// ── DRAW HELPERS ──────────────────────────────────────
function getPos(e) {
  const r = canvas.getBoundingClientRect();
  const src = e.touches ? e.touches[0] : e;
  return { x: src.clientX - r.left, y: src.clientY - r.top };
}

function applyStyle(erase = false) {
  ctx.globalAlpha = erase ? 1 : opacity;
  ctx.strokeStyle = erase ? '#ffffff' : color;
  ctx.fillStyle = color;
  ctx.lineWidth = size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

// ── MOUSE EVENTS ──────────────────────────────────────
canvas.addEventListener('mousedown', startDraw);
canvas.addEventListener('mousemove', draw);
canvas.addEventListener('mouseup', stopDraw);
canvas.addEventListener('mouseleave', stopDraw);
canvas.addEventListener('touchstart', e => { e.preventDefault(); startDraw(e); }, { passive: false });
canvas.addEventListener('touchmove', e => { e.preventDefault(); draw(e); }, { passive: false });
canvas.addEventListener('touchend', stopDraw);

canvas.addEventListener('mousemove', e => {
  const { x, y } = getPos(e);
  document.getElementById('statusCoords').textContent = `X: ${Math.round(x)}   Y: ${Math.round(y)}`;
});

function startDraw(e) {
  const { x, y } = getPos(e);

  if (tool === 'fill') { floodFill(Math.round(x), Math.round(y)); return; }

  if (tool === 'text') {
    textX = x; textY = y;
    textInput.style.left = (canvas.getBoundingClientRect().left - canvasArea.getBoundingClientRect().left + x) + 'px';
    textInput.style.top = (canvas.getBoundingClientRect().top - canvasArea.getBoundingClientRect().top + y) + 'px';
    textInput.style.display = 'block';
    textInput.style.color = color;
    textInput.style.fontSize = Math.max(size * 3, 14) + 'px';
    textInput.value = '';
    textInput.focus();
    return;
  }

  drawing = true;
  startX = x; startY = y;
  snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);

  if (tool === 'pen' || tool === 'brush' || tool === 'eraser') {
    applyStyle(tool === 'eraser');
    ctx.beginPath();
    ctx.moveTo(x, y);
  }
}

function draw(e) {
  if (!drawing) return;
  const { x, y } = getPos(e);

  if (tool === 'pen' || tool === 'brush' || tool === 'eraser') {
    applyStyle(tool === 'eraser');
    if (tool === 'brush') {
      ctx.lineWidth = size * 3;
      ctx.globalAlpha = opacity * 0.4;
    }
    ctx.lineTo(x, y);
    ctx.stroke();
    return;
  }

  ctx.putImageData(snapshot, 0, 0);
  applyStyle();

  if (tool === 'line') {
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(x, y);
    ctx.stroke();
  } else if (tool === 'rect') {
    ctx.beginPath();
    ctx.strokeRect(startX, startY, x - startX, y - startY);
  } else if (tool === 'circle') {
    const rx = Math.abs(x - startX) / 2;
    const ry = Math.abs(y - startY) / 2;
    const cx = startX + (x - startX) / 2;
    const cy = startY + (y - startY) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function stopDraw() {
  if (!drawing) return;
  drawing = false;
  saveHistory();
}

// ── TEXT ──────────────────────────────────────────────
function placeText(e) {
  if (e.key !== 'Enter') return;
  const text = textInput.value.trim();
  if (!text) { textInput.style.display = 'none'; return; }
  ctx.globalAlpha = opacity;
  ctx.fillStyle = color;
  ctx.font = `${Math.max(size * 3, 14)}px Segoe UI`;
  ctx.fillText(text, textX, textY);
  textInput.style.display = 'none';
  saveHistory();
}

// ── FLOOD FILL ────────────────────────────────────────
function floodFill(sx, sy) {
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;
  const idx = (sy * canvas.width + sx) * 4;
  const target = [data[idx], data[idx+1], data[idx+2], data[idx+3]];
  const fill = hexToRgba(color, opacity);

  if (target.every((v, i) => v === fill[i])) return;

  const stack = [[sx, sy]];
  while (stack.length) {
    const [cx, cy] = stack.pop();
    const i = (cy * canvas.width + cx) * 4;
    if (cx < 0 || cy < 0 || cx >= canvas.width || cy >= canvas.height) continue;
    if (!matchColor(data, i, target)) continue;
    data[i] = fill[0]; data[i+1] = fill[1]; data[i+2] = fill[2]; data[i+3] = fill[3];
    stack.push([cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]);
  }
  ctx.putImageData(imgData, 0, 0);
  saveHistory();
}

function matchColor(data, i, t) {
  return data[i]===t[0] && data[i+1]===t[1] && data[i+2]===t[2] && data[i+3]===t[3];
}

function hexToRgba(hex, a) {
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  return [r, g, b, Math.round(a*255)];
}

// ── CLEAR / SAVE / BACKGROUND ─────────────────────────
function clearCanvas() {
  ctx.globalAlpha = 1;
  ctx.fillStyle = canvas.dataset.bg || '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  saveHistory();
}

function saveCanvas() {
  const link = document.createElement('a');
  link.download = 'my-drawing.png';
  link.href = canvas.toDataURL();
  link.click();
}

function setBg(bg, btn) {
  canvas.dataset.bg = bg;
  ctx.globalAlpha = 1;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  document.querySelectorAll('.bg-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  saveHistory();
}
