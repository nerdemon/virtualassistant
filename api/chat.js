import { getClient, MODEL_ID, THINKING_LEVELS, FUNCTION_DECLARATIONS } from './_gemini.js';
import { sendApiError } from './_errors.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { message, history, thinkingLevel, fileUri, fileMimeType } = req.body;
    
    // Set headers for SSE streaming
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    
    const client = getClient();
    
    let parts = [];
    if (fileUri && fileMimeType) {
      parts.push({
        fileData: { fileUri: fileUri, mimeType: fileMimeType }
      });
    }
    if (message) {
      parts.push({ text: message });
    }

    const contents = [...(history || []), { role: 'user', parts }];
    console.log("SENDING CONTENTS:", JSON.stringify(contents, null, 2));

    const config = {
      tools: [{ functionDeclarations: FUNCTION_DECLARATIONS }],
      systemInstruction: 'You are an advanced, helpful virtual assistant named Eldho. Be clear, concise, and professional.',
    };

    if (thinkingLevel && THINKING_LEVELS[thinkingLevel]) {
      config.thinkingConfig = { thinkingLevel: THINKING_LEVELS[thinkingLevel] };
    }

    const stream = await client.models.generateContentStream({
      model: MODEL_ID,
      contents: contents,
      config
    });

    for await (const chunk of stream) {
      if (chunk.text) {
         res.write(`data: ${JSON.stringify({ type: 'text', content: chunk.text })}\n\n`);
      }
      
      if (chunk.functionCalls) {
        for (const call of chunk.functionCalls) {
          res.write(`data: ${JSON.stringify({ type: 'functionCall', content: { name: call.name, args: call.args } })}\n\n`);
        }
      }
      
      if (chunk.executableCode) {
         res.write(`data: ${JSON.stringify({ type: 'codeExecution', content: chunk.executableCode.code })}\n\n`);
      }
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error) {
    console.error('Chat error:', error);
    sendApiError(res, error, res.headersSent);
  }
}
