const consoleArea = document.getElementById('chat-console');
const textInput = document.getElementById('text-input');
const sendBtn = document.getElementById('send-btn');
const micBtn = document.getElementById('mic-btn');
const exportBtn = document.getElementById('export-btn');
const statusBadge = document.getElementById('api-status');
const fileInput = document.getElementById('file-input');
const attachmentPreview = document.getElementById('attachment-preview');

let history = [];
let pendingAttachment = null;

// Audio APIs
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const recognition = SpeechRecognition ? new SpeechRecognition() : null;
const synth = window.speechSynthesis;

// Health check
async function checkApi() {
  try {
    const res = await fetch('/api/models');
    const data = await res.json();
    if (data.ok) {
      statusBadge.textContent = 'Connected (' + data.model + ')';
      statusBadge.className = 'status-badge online';
      statusBadge.title = 'API key is valid. Chat uses separate request quota.';
    } else {
      statusBadge.textContent = data.code === 429 ? 'Quota Limit' : 'API Error';
      statusBadge.className = 'status-badge error';
      statusBadge.title = data.error || 'API error';
      console.error(data.error);
    }
  } catch (err) {
    statusBadge.textContent = 'Disconnected';
    statusBadge.className = 'status-badge error';
    statusBadge.title = 'Cannot reach the server. Run npm start.';
  }
}

function showError(bubble, message, code) {
  bubble.classList.add('error-bubble');
  bubble.innerHTML = message.replace(/\n/g, '<br>');
  if (code === 429) {
    statusBadge.textContent = 'Quota Limit Reached';
  } else {
    statusBadge.textContent = 'API Error';
  }
  statusBadge.className = 'status-badge error';
  statusBadge.title = message;
}

// Conversation Logging
function exportConversation() {
  let logContent = "Eldho Chat Log\n=====================\n\n";
  
  document.querySelectorAll('.message').forEach(msg => {
    const isUser = msg.classList.contains('user');
    const sender = isUser ? 'You' : 'Eldho';
    
    const timestampEl = msg.querySelector('.message-timestamp');
    const bubbleEl = msg.querySelector('.message-bubble');
    const funcCallEl = msg.querySelector('.function-call');
    
    const timestamp = timestampEl ? timestampEl.textContent : '';
    let text = '';
    
    if (bubbleEl) {
      text = bubbleEl.textContent;
    } else if (funcCallEl) {
      text = funcCallEl.textContent;
    }
    
    logContent += `[${timestamp}] ${sender}:\n${text}\n\n`;
  });

  const blob = new Blob([logContent], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `chat_log_${new Date().getTime()}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

// UI Helpers
function formatTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function appendMessage(role, content, timestamp = formatTime()) {
  const msgDiv = document.createElement('div');
  msgDiv.className = `message ${role}`;
  msgDiv.innerHTML = `
    <div class="message-bubble">${content.replace(/\n/g, '<br>')}</div>
    <div class="message-timestamp">${timestamp}</div>
  `;
  consoleArea.appendChild(msgDiv);
  consoleArea.scrollTop = consoleArea.scrollHeight;
  return msgDiv;
}

function appendFunctionCall(name, args) {
  const msgDiv = document.createElement('div');
  msgDiv.className = 'message ai';
  const argsStr = typeof args === 'string' ? args : JSON.stringify(args);
  msgDiv.innerHTML = `
    <div class="message-bubble function-call">⚙️ Executing: ${name}(${argsStr})</div>
    <div class="message-timestamp">${formatTime()}</div>
  `;
  consoleArea.appendChild(msgDiv);
  consoleArea.scrollTop = consoleArea.scrollHeight;
}

// File Upload Handling
fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  if (file.size > 3 * 1024 * 1024) {
    alert('File too large. Max 3MB.');
    return;
  }

  const reader = new FileReader();
  reader.onload = (event) => {
    const base64 = event.target.result.split(',')[1];
    pendingAttachment = {
      dataBase64: base64,
      mimeType: file.type,
      displayName: file.name
    };
    attachmentPreview.innerHTML = `
      <div class="attachment-chip">
        📎 ${file.name}
        <button onclick="clearAttachment()">✖</button>
      </div>
    `;
  };
  reader.readAsDataURL(file);
});

window.clearAttachment = function() {
  pendingAttachment = null;
  attachmentPreview.innerHTML = '';
  fileInput.value = '';
};

// Messaging logic
async function sendMessage() {
  const text = textInput.value.trim();
  if (!text && !pendingAttachment) return;

  textInput.value = '';
  textInput.style.height = 'auto';
  sendBtn.disabled = true;

  appendMessage('user', text + (pendingAttachment ? ` [Attached: ${pendingAttachment.displayName}]` : ''));

  let fileUri = null;
  let fileMimeType = null;

  // Upload file if exists
  if (pendingAttachment) {
    appendFunctionCall('uploadingFile', pendingAttachment.displayName);
    try {
      const uploadRes = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pendingAttachment)
      });
      const uploadData = await uploadRes.json();
      if (uploadData.error) throw new Error(uploadData.error);
      fileUri = uploadData.uri;
      fileMimeType = pendingAttachment.mimeType;
      clearAttachment();
    } catch (err) {
      appendMessage('ai', `Upload Failed: ${err.message}`);
      sendBtn.disabled = false;
      return;
    }
  }

  const aiMessageElement = appendMessage('ai', '');
  const bubble = aiMessageElement.querySelector('.message-bubble');
  let fullResponse = '';

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: text,
        history,
        fileUri,
        fileMimeType
      })
    });

    const contentType = res.headers.get('content-type') || '';

    if (!res.ok || !contentType.includes('text/event-stream')) {
      const errData = await res.json().catch(() => ({}));
      showError(bubble, errData.error || `Request failed (${res.status})`, errData.code || res.status);
      sendBtn.disabled = false;
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      
      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n\n');
      
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const dataStr = line.slice(6);
          if (dataStr === '[DONE]') break;
          
          try {
            const data = JSON.parse(dataStr);
            if (data.type === 'text') {
              fullResponse += data.content;
              bubble.innerHTML = fullResponse.replace(/\n/g, '<br>');
              consoleArea.scrollTop = consoleArea.scrollHeight;
            } else if (data.type === 'functionCall') {
              appendFunctionCall(data.content.name, data.content.args);
            } else if (data.type === 'error') {
              showError(bubble, data.content, data.code);
              sendBtn.disabled = false;
              return;
            }
          } catch (e) {
            console.error('SSE parse error:', e);
          }
        }
      }
    }

    if (!fullResponse) {
      showError(bubble, 'No response received from the API. Your key may have hit its quota limit — update GEMINI_API_KEY in .env and restart (npm start).', 429);
      sendBtn.disabled = false;
      return;
    }

    history.push({ role: 'user', parts: [{ text: text }] });
    history.push({ role: 'model', parts: [{ text: fullResponse }] });

    // Text to Speech
    if (fullResponse && synth) {
      const utterance = new SpeechSynthesisUtterance(fullResponse);
      synth.speak(utterance);
    }

  } catch (err) {
    showError(bubble, `Connection error: ${err.message}`, 500);
  }

  sendBtn.disabled = false;
}

// Voice Input Logic
if (recognition) {
  recognition.continuous = true;
  recognition.interimResults = true;

  let finalTranscript = '';

  recognition.onstart = () => {
    micBtn.classList.add('listening');
    textInput.placeholder = "Listening...";
    finalTranscript = textInput.value;
  };

  recognition.onresult = (event) => {
    let interimTranscript = '';
    
    for (let i = event.resultIndex; i < event.results.length; ++i) {
      if (event.results[i].isFinal) {
        finalTranscript += event.results[i][0].transcript;
      } else {
        interimTranscript += event.results[i][0].transcript;
      }
    }
    textInput.value = finalTranscript + interimTranscript;
    textInput.style.height = 'auto';
    textInput.style.height = (textInput.scrollHeight) + 'px';
  };

  recognition.onerror = (event) => {
    console.error('Speech recognition error', event.error);
    micBtn.classList.remove('listening');
    textInput.placeholder = "Type a message or use the microphone...";
  };

  recognition.onend = () => {
    micBtn.classList.remove('listening');
    textInput.placeholder = "Type a message or use the microphone...";
  };

  micBtn.addEventListener('click', () => {
    if (micBtn.classList.contains('listening')) {
      recognition.stop();
    } else {
      // Stop TTS if it's currently speaking
      if(synth.speaking) synth.cancel();
      finalTranscript = textInput.value;
      recognition.start();
    }
  });
} else {
  micBtn.style.display = 'none';
  console.warn("Speech Recognition not supported in this browser.");
}

// Event Listeners
sendBtn.addEventListener('click', sendMessage);
exportBtn.addEventListener('click', exportConversation);

textInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// Auto-resize textarea
textInput.addEventListener('input', function() {
  this.style.height = 'auto';
  this.style.height = (this.scrollHeight) + 'px';
});

// Init
checkApi();
