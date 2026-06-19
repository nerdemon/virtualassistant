import fs from 'fs';
import os from 'os';
import path from 'path';
import { getClient } from './_gemini.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  // Vercel serverless has a hard 4.5MB request body limit.
  // Base64 encoding inflates size by ~33%. If content length exceeds ~4.3MB, reject early.
  const contentLength = req.headers['content-length'];
  if (contentLength && parseInt(contentLength, 10) > 4300000) {
     return res.status(413).json({ error: 'Payload too large. Vercel enforces a hard 4.5MB limit.' });
  }

  try {
    const { dataBase64, mimeType, displayName } = req.body;
    
    if (!dataBase64) {
      return res.status(400).json({ error: 'Missing dataBase64 in request body.' });
    }

    const client = getClient();
    
    // We create a temporary buffer from base64
    const buffer = Buffer.from(dataBase64, 'base64');
    
    // Since @google/genai upload prefers a file path, in serverless environments,
    // we could write to /tmp or try sending the buffer.
    // We'll write to /tmp for reliability in Vercel.
    const tempFilePath = path.join(os.tmpdir(), displayName || 'upload.tmp');
    fs.writeFileSync(tempFilePath, buffer);

    const uploadResponse = await client.files.upload({
      file: tempFilePath,
      config: { mimeType, displayName }
    });

    // Clean up
    fs.unlinkSync(tempFilePath);

    res.status(200).json({ uri: uploadResponse.uri, name: uploadResponse.name });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: error.message });
  }
}
