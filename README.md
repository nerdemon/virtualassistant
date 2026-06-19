# Eldho Field Notebook (Gemini Virtual Assistant)

This is a full-stack, voice-and-text interactive virtual assistant powered by Gemini. It features a "field notebook" theme, voice-to-text, text-to-voice, streaming responses, file uploads, tool-calling, and conversation exporting.

## Requirements Met:
1. **Dual Input Support:** Type on the keyboard or speak into your microphone.
2. **Speech-to-Text Conversion:** Voice input is transcribed via the browser's Web Speech API.
3. **Dual Output:** Responses stream visually into the console and are read aloud using Text-to-Speech.
4. **Conversation Logging:** Export the entire chat history with timestamps to a `.txt` file with one click.
5. **Bonus Features:** Drag-and-drop file/image upload integration, sleek aesthetic UI, serverless backend.

## Local Setup

1. Clone this repository.
2. Ensure you have Node.js installed.
3. Run `npm install` to install dependencies.
4. Copy `.env.example` to `.env` and add your Gemini API Key (`GEMINI_API_KEY=your_key_here`).
5. Run the local development server:
   ```bash
   npm start
   ```
6. Open your browser to `http://localhost:3001`

## GitHub Submission / Vercel Deployment

Since this project uses Vercel Serverless Functions to securely hide your API key, you should deploy it using Vercel.

1. Push your code to a public GitHub repository.
2. Go to [Vercel](https://vercel.com/) and create a new project.
3. Import your GitHub repository.
4. In the Environment Variables section, add `GEMINI_API_KEY` and paste your key.
5. Click **Deploy**.
6. Submit your GitHub Repository URL (and your live Vercel link) for your project submission!
