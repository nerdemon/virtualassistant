import { getClient, MODEL_ID } from './_gemini.js';
import { parseGeminiError } from './_errors.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method Not Allowed' });

  try {
    const client = getClient();
    
    // Perform a lightweight metadata fetch instead of generating content
    // This saves your 15 Requests Per Minute free tier quota!
    await client.models.get({
      model: MODEL_ID
    });

    res.status(200).json({ ok: true, model: MODEL_ID });
  } catch (error) {
    console.error('Models health check error:', error);
    const { code, userMessage } = parseGeminiError(error);
    res.status(code === 401 || code === 403 ? 401 : 500).json({ ok: false, error: userMessage, code });
  }
}
