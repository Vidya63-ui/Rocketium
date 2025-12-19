const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { createCanvas, loadImage } = require('canvas');
const PDFDocument = require('pdfkit');
const { v4: uuidv4 } = require('uuid');

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(bodyParser.json());

// In-memory canvas store: { [id]: { canvas, elements } }
const canvases = {};

// Initialize a new canvas
app.post('/api/canvas/init', (req, res) => {
  const { width, height } = req.body || {};

  const w = Number(width);
  const h = Number(height);

  if (!w || !h || w <= 0 || h <= 0 || !Number.isFinite(w) || !Number.isFinite(h)) {
    return res.status(400).json({ error: 'Invalid dimensions' });
  }

  // Simple guardrails to avoid huge canvases
  if (w > 5000 || h > 5000) {
    return res.status(400).json({ error: 'Dimensions too large (max 5000x5000)' });
  }

  const id = uuidv4();
  const canvas = createCanvas(w, h);

  canvases[id] = {
    canvas,
    elements: [],
  };

  res.json({ id, width: w, height: h, message: 'Canvas initialized' });
});

// Helper: get canvas by id
function getCanvasOr404(id, res) {
  const entry = canvases[id];
  if (!entry) {
    res.status(404).json({ error: 'Canvas not found' });
    return null;
  }
  return entry;
}

// Add rectangle
app.post('/api/canvas/:id/add/rectangle', (req, res) => {
  const { id } = req.params;
  const { x, y, width, height, color = '#000000', isFilled = true } = req.body || {};

  const entry = getCanvasOr404(id, res);
  if (!entry) return;

  const ctx = entry.canvas.getContext('2d');

  const nx = Number(x);
  const ny = Number(y);
  const w = Number(width);
  const h = Number(height);

  if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(w) || !Number.isFinite(h)) {
    return res.status(400).json({ error: 'Invalid rectangle parameters' });
  }

  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  if (isFilled) {
    ctx.fillRect(nx, ny, w, h);
  } else {
    ctx.strokeRect(nx, ny, w, h);
  }

  entry.elements.push({ type: 'rectangle', x: nx, y: ny, width: w, height: h, color, isFilled: !!isFilled });

  res.json({ message: 'Rectangle added' });
});

// Add circle
app.post('/api/canvas/:id/add/circle', (req, res) => {
  const { id } = req.params;
  const { x, y, radius, color = '#000000', isFilled = true } = req.body || {};

  const entry = getCanvasOr404(id, res);
  if (!entry) return;

  const ctx = entry.canvas.getContext('2d');

  const nx = Number(x);
  const ny = Number(y);
  const r = Number(radius);

  if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(r) || r <= 0) {
    return res.status(400).json({ error: 'Invalid circle parameters' });
  }

  ctx.beginPath();
  ctx.arc(nx, ny, r, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  if (isFilled) {
    ctx.fill();
  } else {
    ctx.stroke();
  }

  entry.elements.push({ type: 'circle', x: nx, y: ny, radius: r, color, isFilled: !!isFilled });

  res.json({ message: 'Circle added' });
});

// Add text
app.post('/api/canvas/:id/add/text', (req, res) => {
  const { id } = req.params;
  const {
    text,
    x,
    y,
    fontSize = 12,
    fontFamily = 'Arial',
    color = '#000000',
    align = 'left',
  } = req.body || {};

  if (typeof text !== 'string' || !text.length) {
    return res.status(400).json({ error: 'Text is required' });
  }

  const entry = getCanvasOr404(id, res);
  if (!entry) return;

  const ctx = entry.canvas.getContext('2d');

  const nx = Number(x);
  const ny = Number(y);
  const fs = Number(fontSize);

  if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(fs) || fs <= 0) {
    return res.status(400).json({ error: 'Invalid text parameters' });
  }

  ctx.font = `${fs}px ${fontFamily}`;
  ctx.fillStyle = color;

  if (['left', 'right', 'center', 'start', 'end'].includes(align)) {
    ctx.textAlign = align;
  } else {
    ctx.textAlign = 'left';
  }

  ctx.fillText(text, nx, ny);

  entry.elements.push({
    type: 'text',
    text,
    x: nx,
    y: ny,
    fontSize: fs,
    fontFamily,
    color,
    align: ctx.textAlign,
  });

  res.json({ message: 'Text added' });
});

// Add image via URL
app.post('/api/canvas/:id/add/image', async (req, res) => {
  const { id } = req.params;
  const { url, x, y, width, height } = req.body || {};

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'Image URL is required' });
  }

  const entry = getCanvasOr404(id, res);
  if (!entry) return;

  const ctx = entry.canvas.getContext('2d');

  const nx = Number(x);
  const ny = Number(y);
  const w = width != null ? Number(width) : undefined;
  const h = height != null ? Number(height) : undefined;

  if (!Number.isFinite(nx) || !Number.isFinite(ny)) {
    return res.status(400).json({ error: 'Invalid image position' });
  }

  try {
    const img = await loadImage(url);
    const drawWidth = w && Number.isFinite(w) ? w : img.width;
    const drawHeight = h && Number.isFinite(h) ? h : img.height;

    ctx.drawImage(img, nx, ny, drawWidth, drawHeight);

    entry.elements.push({
      type: 'image',
      url,
      x: nx,
      y: ny,
      width: drawWidth,
      height: drawHeight,
    });

    res.json({ message: 'Image added' });
  } catch (error) {
    console.error('Failed to load image:', error);
    res.status(500).json({ error: 'Failed to load image' });
  }
});

// Export canvas as PDF
app.get('/api/canvas/:id/export/pdf', (req, res) => {
  const { id } = req.params;
  const entry = getCanvasOr404(id, res);
  if (!entry) return;

  const { canvas } = entry;
  const width = canvas.width;
  const height = canvas.height;

  // Basic guard
  if (!width || !height) {
    return res.status(500).json({ error: 'Canvas has invalid dimensions' });
  }

  const doc = new PDFDocument({
    size: [width, height],
    compress: true,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="canvas-${id}.pdf"`);

  doc.pipe(res);

  try {
    const imgBuffer = canvas.toBuffer('image/png');
    doc.image(imgBuffer, 0, 0, { width, height });
    doc.end();
  } catch (error) {
    console.error('Failed to generate PDF:', error);
    // If headers already sent, just end the stream
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate PDF' });
    } else {
      res.end();
    }
  }
});

// Simple health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Global error handler
// (Note: must be after routes)
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err.stack || err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});


