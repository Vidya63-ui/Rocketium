## Canvas Builder with PDF Export

Interactive full‑stack assignment implementation for a virtual canvas editor with PDF export, built with **Node.js + Express + canvas + PDFKit** on the backend and **React (Create React App)** on the frontend.

### Project Structure

- `backend`: Express API that manages server‑side canvases and exports them as PDFs.
- `frontend`: React SPA that lets you configure a canvas, add shapes/text/images, preview them in HTML5 Canvas, and trigger PDF export.

### Backend

- **Tech**: Node.js, Express, `canvas`, `pdfkit`, `cors`, `body-parser`, `uuid`
- **Default port**: `4000`

**Install & run**

```bash
cd backend
npm install        # already run once, safe to re-run
npm start
```

**Key endpoints**

- `POST /api/canvas/init` – Initialize a canvas  
  - Body: `{ "width": number, "height": number }` (max 5000×5000)  
  - Response: `{ id, width, height }`
- `POST /api/canvas/:id/add/rectangle` – Add rectangle  
  - Body: `{ x, y, width, height, color?, isFilled? }`
- `POST /api/canvas/:id/add/circle` – Add circle  
  - Body: `{ x, y, radius, color?, isFilled? }`
- `POST /api/canvas/:id/add/text` – Add text  
  - Body: `{ text, x, y, fontSize?, fontFamily?, color?, align? }`
- `POST /api/canvas/:id/add/image` – Add image from URL  
  - Body: `{ url, x, y, width?, height? }`
- `GET /api/canvas/:id/export/pdf` – Export current canvas as a PDF download
- `GET /health` – Health check

All state is kept in memory (`canvases` map) for simplicity.

### Frontend

- **Tech**: React (Create React App)
- **Default port**: `3000`
- **Backend URL**: `http://localhost:4000` (override with `REACT_APP_API_BASE`)

**Install & run**

```bash
cd frontend
npm install        # already run once, safe to re-run
npm start
```

Then open `http://localhost:3000` in your browser.

### Frontend Features

- **Canvas setup**: Set width/height and initialize a server‑side canvas.
- **Add elements** (all mirrored both on the backend and in the HTML5 canvas preview):
  - Rectangles (position, size, color, filled/stroked)
  - Circles (center, radius, color, filled/stroked)
  - Text (content, position, font size/family, color, alignment)
  - Images by URL (position with optional width/height)
- **Live preview**:
  - Uses an HTML5 `<canvas>` to redraw all elements in the order they were added.
- **PDF export**:
  - Button calls the backend `/export/pdf` route and downloads the rendered canvas as a PDF.

### Typical Workflow

1. Start the backend (`npm start` in `backend`) and frontend (`npm start` in `frontend`).
2. In the UI:
   - Enter canvas width/height and click **Initialize Canvas**.
   - Add rectangles, circles, text, and images via the control cards.
   - See the live preview update on the right.
3. Click **Export as PDF** to download a PDF snapshot of the current server‑side canvas.


