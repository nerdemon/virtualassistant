function unwrapMessage(raw) {
  let message = raw || 'Unknown API error';
  let code = 500;

  try {
    const outer = JSON.parse(message);
    if (outer?.error) {
      code = outer.error.code || code;
      message = outer.error.message || message;
    }
  } catch {
    // not JSON — use raw message
  }

  try {
    const inner = JSON.parse(message);
    if (inner?.error) {
      code = inner.error.code || code;
      message = inner.error.message || message;
    }
  } catch {
    // message is plain text
  }

  return { message, code };
}

export function parseGeminiError(error) {
  const raw = error?.message || String(error);
  const status = error?.status || error?.code;
  let { message, code } = unwrapMessage(raw);

  if (typeof status === 'number') {
    code = status;
  }

  const lower = message.toLowerCase();

  if (code === 429 || lower.includes('quota') || lower.includes('rate limit') || lower.includes('resource_exhausted')) {
    return {
      code: 429,
      message,
      userMessage:
        'API quota limit reached. The free tier allows limited requests per day for this model. ' +
        'Wait and try again later, or paste a new GEMINI_API_KEY into your .env file and restart the server (npm start).',
    };
  }

  if (code === 401 || code === 403 || lower.includes('api key') || lower.includes('permission denied') || lower.includes('unauthorized')) {
    return {
      code: 401,
      message,
      userMessage:
        'Invalid or unauthorized API key. Please check GEMINI_API_KEY in your .env file and restart the server (npm start).',
    };
  }

  if (!process.env.GEMINI_API_KEY) {
    return {
      code: 500,
      message: 'GEMINI_API_KEY is not set',
      userMessage: 'GEMINI_API_KEY is missing. Add it to your .env file and restart the server (npm start).',
    };
  }

  return {
    code: code || 500,
    message,
    userMessage: message,
  };
}

export function sendApiError(res, error, headersSent = false) {
  const { code, userMessage } = parseGeminiError(error);
  const status = code === 429 ? 429 : code === 401 || code === 403 ? 401 : 500;

  if (!headersSent) {
    return res.status(status).json({ error: userMessage, code });
  }

  res.write(`data: ${JSON.stringify({ type: 'error', content: userMessage, code })}\n\n`);
  res.end();
}
