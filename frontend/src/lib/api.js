const BASE = import.meta.env.VITE_API_URL || '/api';

function getToken() {
  return localStorage.getItem('voiceai_token');
}

async function request(path, opts = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...opts.headers };
  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

export const api = {
  // Auth
  signup: (email, password, display_name) => request('/auth/signup', { method: 'POST', body: JSON.stringify({ email, password, display_name }) }),
  signin: (email, password) => request('/auth/signin', { method: 'POST', body: JSON.stringify({ email, password }) }),
  signout: () => request('/auth/signout', { method: 'POST' }),
  me: () => request('/auth/me'),

  // Recordings
  listRecordings: () => request('/recordings'),
  getRecording: (id) => request(`/recordings/${id}`),
  deleteRecording: (id) => request(`/recordings/${id}`, { method: 'DELETE' }),
  updateRecording: (id, data) => request(`/recordings/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  uploadRecording: async (audioBlob, metadata) => {
    const form = new FormData();
    form.append('audio', audioBlob, 'recording.webm');
    form.append('title', metadata.title || '');
    form.append('duration', String(metadata.duration || 0));
    form.append('transcription_type', metadata.transcription_type || 'instant');
    const token = getToken();
    const res = await fetch(`${BASE}/recordings/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form
    });
    if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error || 'Upload failed'); }
    return res.json();
  },

  // Transcription
  transcribe: (recordingId, type = 'instant') =>
    request(`/transcribe/${recordingId}`, { method: 'POST', body: JSON.stringify({ transcription_type: type }) }),
  analyze: (recordingId, task, model, userApiKey) =>
    request(`/transcribe/${recordingId}/analyze`, { method: 'POST', body: JSON.stringify({ task, model, userApiKey }) }),

  // Memory
  listMemory: () => request('/memory'),
  memoryStats: () => request('/memory/stats'),
  recallMemory: (context) => request(`/memory/recall?context=${encodeURIComponent(context)}`),
  updateMemory: (id, data) => request(`/memory/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteMemory: (id) => request(`/memory/${id}`, { method: 'DELETE' }),
  addMemory: (data) => request('/memory', { method: 'POST', body: JSON.stringify(data) }),
  wipeMemory: () => request('/memory/all/wipe', { method: 'DELETE', body: JSON.stringify({ confirm: 'WIPE_ALL' }) }),
  exportMemory: () => { window.open(`${BASE}/memory/export/json?token=${getToken()}`, '_blank'); },

  // Credits
  getCredits: () => request('/credits'),
  redeemCode: (code) => request('/credits/redeem', { method: 'POST', body: JSON.stringify({ code }) }),
};
