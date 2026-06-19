import { getClient, MODEL_ID } from './_gemini.js';
import { Type } from '@google/genai';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  try {
    const { text, schemaType } = req.body;
    
    if (!text) {
      return res.status(400).json({ error: 'Missing text in request body.' });
    }

    const client = getClient();
    
    // Define a few preset schemas for extraction
    let responseSchema;
    if (schemaType === 'receipt') {
      responseSchema = {
        type: Type.OBJECT,
        properties: {
          storeName: { type: Type.STRING },
          totalAmount: { type: Type.NUMBER },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                price: { type: Type.NUMBER }
              }
            }
          }
        }
      };
    } else {
      // Default generic extraction schema
      responseSchema = {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } }
        }
      };
    }

    const response = await client.models.generateContent({
      model: MODEL_ID,
      contents: text,
      config: {
        responseMimeType: 'application/json',
        responseSchema: responseSchema
      }
    });

    res.status(200).json(JSON.parse(response.text));
  } catch (error) {
    console.error('Extract error:', error);
    res.status(500).json({ error: error.message });
  }
}
