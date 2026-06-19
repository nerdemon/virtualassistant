import { GoogleGenAI, Type } from '@google/genai';

const getClient = () => {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not set');
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
};

const MODEL_ID = 'gemini-3.5-flash';

const THINKING_LEVELS = {
  minimal: 'MINIMAL',
  low: 'LOW',
  medium: 'MEDIUM',
  high: 'HIGH'
};

const FUNCTION_DECLARATIONS = [
  {
    name: 'getCurrentWeather',
    description: 'Get the current weather in a given location.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        location: {
          type: Type.STRING,
          description: 'The city and state, e.g., San Francisco, CA'
        },
        unit: {
          type: Type.STRING,
          enum: ['celsius', 'fahrenheit']
        }
      },
      required: ['location']
    }
  }
];

export { getClient, MODEL_ID, THINKING_LEVELS, FUNCTION_DECLARATIONS };
