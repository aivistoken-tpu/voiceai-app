import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.js';
import { supabase } from '../services/supabase.js';
import { v4 as uuidv4 } from 'uuid';

export const recordingsRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

// GET /api/recordings — list user recordings
recordingsRouter.get('/', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('recordings')
    .select(`*, transcripts(id, raw_text, structured, language_detected)`)
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// GET /api/recordings/:id
recordingsRouter.get('/:id', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('recordings')
    .select(`*, transcripts(*), analyses(*)`)
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .single();

  if (error || !data) return res.status(404).json({ error: 'Not found' });
  res.json(data);
});

// POST /api/recordings/upload — upload audio file
recordingsRouter.post('/upload', requireAuth, upload.single('audio'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No audio file provided' });

  const { title, duration, transcription_type = 'instant' } = req.body;
  const fileId = uuidv4();
  const ext = req.file.originalname.split('.').pop() || 'webm';
  const filePath = `${req.user.id}/${fileId}.${ext}`;

  // Upload to Supabase Storage
  const { error: uploadError } = await supabase.storage
    .from('recordings')
    .upload(filePath, req.file.buffer, {
      contentType: req.file.mimetype,
      upsert: false
    });

  if (uploadError) return res.status(500).json({ error: uploadError.message });

  const { data: { publicUrl } } = supabase.storage
    .from('recordings')
    .getPublicUrl(filePath);

  // Create recording record
  const creditsRequired = transcription_type === 'instant' ? 10 : 3;

  const { data: recording, error: dbError } = await supabase
    .from('recordings')
    .insert({
      user_id: req.user.id,
      title: title || `Meeting ${new Date().toLocaleString('zh-HK')}`,
      duration_seconds: parseInt(duration) || 0,
      file_url: publicUrl,
      status: 'pending',
      transcription_type,
      scheduled_at: transcription_type === 'scheduled'
        ? new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString()
        : null,
      credits_used: creditsRequired
    })
    .select()
    .single();

  if (dbError) return res.status(500).json({ error: dbError.message });

  res.json({ recording, filePath });
});

// DELETE /api/recordings/:id
recordingsRouter.delete('/:id', requireAuth, async (req, res) => {
  const { data: rec } = await supabase
    .from('recordings').select('file_url').eq('id', req.params.id).eq('user_id', req.user.id).single();

  if (!rec) return res.status(404).json({ error: 'Not found' });

  // Extract storage path from URL
  if (rec.file_url) {
    const pathMatch = rec.file_url.match(/recordings\/(.+)$/);
    if (pathMatch) await supabase.storage.from('recordings').remove([pathMatch[1]]);
  }

  await supabase.from('recordings').delete().eq('id', req.params.id).eq('user_id', req.user.id);
  res.json({ ok: true });
});

// PATCH /api/recordings/:id — update title/status
recordingsRouter.patch('/:id', requireAuth, async (req, res) => {
  const allowed = ['title', 'status'];
  const updates = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));

  const { data, error } = await supabase
    .from('recordings').update(updates).eq('id', req.params.id).eq('user_id', req.user.id).select().single();

  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});
