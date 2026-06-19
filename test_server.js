import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load env vars
dotenv.config();

// Fix __dirname in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '5mb' }));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Mock Vercel req/res slightly for our local node server
const wrapHandler = (handler) => async (req, res) => {
  try {
    await handler(req, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.status(500).json({ error: err.message });
  }
};

// Import API routes
import modelsHandler from './api/models.js';
import chatHandler from './api/chat.js';
import extractHandler from './api/extract.js';
import uploadHandler from './api/upload.js';

app.get('/api/models', wrapHandler(modelsHandler));
app.post('/api/chat', wrapHandler(chatHandler));
app.post('/api/extract', wrapHandler(extractHandler));
app.post('/api/upload', wrapHandler(uploadHandler));

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Eldho server running at http://localhost:${PORT}`);
});
