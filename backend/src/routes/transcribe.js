import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { supabase } from '../services/supabase.js';
import FormData from 'form-data';
import fetch from 'node-fetch';

export const transcribeRouter = Router();

// ── Whisper transcription ─────────────────────────────────────────────────
async function transcribeWithWhisper(audioBuffer, filename, language = null) {
  const form = new FormData();
  form.append('file', audioBuffer, { filename: filename || 'audio.webm', contentType: 'audio/webm' });
  form.append('model', 'whisper-1');
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'segment');
  if (language && language !== 'auto') form.append('language', language);

  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, ...form.getHeaders() },
    body: form
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Whisper error: ${err}`);
  }
  return res.json();
}

// ── Claude analysis ────────────────────────────────────────────────────────
async function analyzeWithClaude(transcript, task) {
  const prompts = {
    structured: `You are an expert meeting secretary for Chinese business professionals. Analyze this transcript and return ONLY valid JSON with this exact structure:
{
  "summary": "2-3 sentence meeting overview in Traditional Chinese",
  "agenda_items": ["item1", "item2"],
  "decisions": ["decision1", "decision2"],
  "action_items": [{"task": "...", "owner": "...", "deadline": "..."}],
  "keywords": ["keyword1", "keyword2"],
  "participants": ["name1", "name2"],
  "next_meeting": "date/time if mentioned or null",
  "language_mix": "cantonese|mandarin|english|mixed"
}
Return ONLY the JSON object, no markdown, no explanation.`,
    summary: `Summarize this meeting transcript concisely in Traditional Chinese. Use bullet points. Be direct and information-dense.`,
    actions: `Extract every action item, task, and commitment from this transcript. Format as a numbered list in Traditional Chinese with owner if mentioned.`,
    sentiment: `Analyze the emotional tone and sentiment of this business conversation. Note mood shifts, key themes, and overall dynamic. Write in Traditional Chinese.`,
    questions: `Generate 5 sharp, insightful follow-up questions based on this meeting transcript. Write in Traditional Chinese.`,
    tldr: `One sentence only (max 25 words) in Traditional Chinese: the absolute core takeaway from this transcript.`
  };

  const prompt = task === 'structured'
    ? `${prompts.structured}\n\nTranscript:\n${transcript}`
    : `${prompts[task] || prompts.summary}\n\nTranscript:\n${transcript}`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1500,
      messages: [{ role: 'user', content: prompt }]
    })
  });

  if (!res.ok) throw new Error(`Claude error: ${await res.text()}`);
  const data = await res.json();
  const text = data.content?.map(b => b.text || '').join('') || '';

  if (task === 'structured') {
    try {
      const cleaned = text.replace(/```json\n?|\n?```/g, '').trim();
      return JSON.parse(cleaned);
    } catch {
      return { summary: text, action_items: [], decisions: [], keywords: [] };
    }
  }
  return text;
}

// ── ChatGPT analysis ──────────────────────────────────────────────────────
async function analyzeWithChatGPT(transcript, task, apiKey) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: 'gpt-4o',
      max_tokens: 1200,
      messages: [{ role: 'user', content: `Analyze this meeting transcript. Task: ${task}. Respond in Traditional Chinese.\n\n${transcript}` }]
    })
  });
  if (!res.ok) throw new Error(`ChatGPT error: ${await res.text()}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

// ── Grok analysis ─────────────────────────────────────────────────────────
async function analyzeWithGrok(transcript, task, apiKey) {
  const res = await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: 'grok-2-1212',
      max_tokens: 1200,
      messages: [{ role: 'user', content: `Analyze this meeting transcript. Task: ${task}. Respond in Traditional Chinese.\n\n${transcript}` }]
    })
  });
  if (!res.ok) throw new Error(`Grok error: ${await res.text()}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

// ── Credits check helper ──────────────────────────────────────────────────
async function checkAndDeductCredits(userId, amount, reason, refId) {
  const { data: profile } = await supabase.from('profiles').select('credits').eq('id', userId).single();
  if (!profile || profile.credits < amount) throw Object.assign(new Error('Insufficient credits'), { status: 402 });

  await supabase.from('profiles').update({ credits: profile.credits - amount }).eq('id', userId);
  await supabase.from('credit_transactions').insert({ user_id: userId, amount: -amount, reason, reference_id: refId });
  return profile.credits - amount;
}

// ── POST /api/transcribe/:recordingId — run transcription ─────────────────
transcribeRouter.post('/:recordingId', requireAuth, async (req, res) => {
  const { recordingId } = req.params;
  const { transcription_type = 'instant' } = req.body;

  // Get recording
  const { data: recording } = await supabase
    .from('recordings').select('*').eq('id', recordingId).eq('user_id', req.user.id).single();
  if (!recording) return res.status(404).json({ error: 'Recording not found' });

  const creditsNeeded = transcription_type === 'instant' ? 10 : 3;

  try {
    await checkAndDeductCredits(req.user.id, creditsNeeded, `transcribe_${transcription_type}`, recordingId);
  } catch (e) {
    return res.status(e.status || 500).json({ error: e.message });
  }

  // Update status
  await supabase.from('recordings').update({ status: 'processing' }).eq('id', recordingId);

  // For scheduled transcription, set it up and return
  if (transcription_type === 'scheduled') {
    await supabase.from('recordings').update({
      status: 'scheduled',
      scheduled_at: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString()
    }).eq('id', recordingId);
    return res.json({ status: 'scheduled', message: '將在8小時內完成轉錄' });
  }

  // Instant: fetch audio and transcribe
  try {
    const audioRes = await fetch(recording.file_url);
    if (!audioRes.ok) throw new Error('Failed to fetch audio file');
    const audioBuffer = Buffer.from(await audioRes.arrayBuffer());

    // Whisper transcription
    const whisperResult = await transcribeWithWhisper(audioBuffer, 'audio.webm');
    const rawText = whisperResult.text || '';

    // Claude structured analysis
    const structured = rawText.length > 50 ? await analyzeWithClaude(rawText, 'structured') : null;

    // Save transcript
    const { data: transcript } = await supabase.from('transcripts').insert({
      recording_id: recordingId,
      user_id: req.user.id,
      raw_text: rawText,
      structured,
      language_detected: whisperResult.language || 'unknown'
    }).select().single();

    // Update recording status
    await supabase.from('recordings').update({ status: 'done' }).eq('id', recordingId);

    // Trigger memory extraction in background
    extractAndSaveMemories(req.user.id, recordingId, rawText, structured).catch(console.error);

    res.json({ transcript, status: 'done' });
  } catch (err) {
    await supabase.from('recordings').update({ status: 'error' }).eq('id', recordingId);
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/transcribe/:recordingId/analyze — run AI task ──────────────
transcribeRouter.post('/:recordingId/analyze', requireAuth, async (req, res) => {
  const { task = 'summary', model = 'claude', userApiKey } = req.body;

  const { data: transcript } = await supabase
    .from('transcripts')
    .select('raw_text')
    .eq('recording_id', req.params.recordingId)
    .eq('user_id', req.user.id)
    .single();

  if (!transcript?.raw_text) return res.status(404).json({ error: 'No transcript found' });

  const creditsNeeded = 5;
  try {
    await checkAndDeductCredits(req.user.id, creditsNeeded, `analyze_${task}_${model}`, req.params.recordingId);
  } catch (e) {
    return res.status(e.status || 500).json({ error: e.message });
  }

  try {
    let result;
    if (model === 'claude') {
      result = await analyzeWithClaude(transcript.raw_text, task);
    } else if (model === 'chatgpt' && userApiKey) {
      result = await analyzeWithChatGPT(transcript.raw_text, task, userApiKey);
    } else if (model === 'grok' && userApiKey) {
      result = await analyzeWithGrok(transcript.raw_text, task, userApiKey);
    } else {
      return res.status(400).json({ error: 'Model not available or API key missing' });
    }

    const { data: analysis } = await supabase.from('analyses').insert({
      recording_id: req.params.recordingId,
      user_id: req.user.id,
      model, task, result: typeof result === 'object' ? JSON.stringify(result) : result,
      credits_used: creditsNeeded
    }).select().single();

    res.json({ analysis, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Background: extract memories from transcript ──────────────────────────
async function extractAndSaveMemories(userId, recordingId, rawText, structured) {
  if (!rawText || rawText.length < 30) return;

  const memories = [];

  // Extract action items as memories
  if (structured?.action_items?.length) {
    for (const item of structured.action_items) {
      memories.push({
        user_id: userId,
        type: 'action_item',
        key: item.task?.substring(0, 80) || 'task',
        value: { task: item.task, owner: item.owner, deadline: item.deadline, status: 'pending' },
        source_recording_id: recordingId,
        confidence: 0.9
      });
    }
  }

  // Extract participant names as contact memories
  if (structured?.participants?.length) {
    for (const name of structured.participants) {
      if (name && name.length > 1) {
        // Check if contact already exists
        const { data: existing } = await supabase.from('memories')
          .select('id, value').eq('user_id', userId).eq('type', 'contact').eq('key', name).single();

        if (existing) {
          // Update interaction count
          const val = existing.value;
          val.interaction_count = (val.interaction_count || 0) + 1;
          val.last_meeting = new Date().toISOString();
          await supabase.from('memories').update({ value: val, updated_at: new Date().toISOString() }).eq('id', existing.id);
        } else {
          memories.push({
            user_id: userId,
            type: 'contact',
            key: name,
            value: { name, interaction_count: 1, last_meeting: new Date().toISOString(), topics: structured.keywords || [] },
            source_recording_id: recordingId,
            confidence: 0.85
          });
        }
      }
    }
  }

  // Extract keywords as vocabulary memories
  if (structured?.keywords?.length) {
    for (const kw of structured.keywords.slice(0, 5)) {
      const { data: existing } = await supabase.from('memories')
        .select('id, value').eq('user_id', userId).eq('type', 'vocabulary').eq('key', kw).single();
      if (!existing) {
        memories.push({
          user_id: userId,
          type: 'vocabulary',
          key: kw,
          value: { term: kw, frequency: 1, first_seen: new Date().toISOString() },
          source_recording_id: recordingId,
          confidence: 0.7
        });
      }
    }
  }

  if (memories.length > 0) {
    await supabase.from('memories').insert(memories);
  }
}
