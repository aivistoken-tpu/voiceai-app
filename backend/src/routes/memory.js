import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { supabase } from '../services/supabase.js';

export const memoryRouter = Router();

// GET /api/memory — get all memories grouped by type
memoryRouter.get('/', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('memories')
    .select('*')
    .eq('user_id', req.user.id)
    .order('updated_at', { ascending: false });

  if (error) return res.status(500).json({ error: error.message });

  // Group by type
  const grouped = {
    contacts:     data.filter(m => m.type === 'contact'),
    action_items: data.filter(m => m.type === 'action_item'),
    preferences:  data.filter(m => m.type === 'preference'),
    vocabulary:   data.filter(m => m.type === 'vocabulary'),
    patterns:     data.filter(m => m.type === 'pattern'),
    total:        data.length
  };

  res.json(grouped);
});

// GET /api/memory/stats — memory stats for dashboard
memoryRouter.get('/stats', requireAuth, async (req, res) => {
  const { data } = await supabase
    .from('memories').select('type, verified, pinned').eq('user_id', req.user.id);

  const stats = {
    total: data?.length || 0,
    contacts: data?.filter(m => m.type === 'contact').length || 0,
    action_items: data?.filter(m => m.type === 'action_item').length || 0,
    vocabulary: data?.filter(m => m.type === 'vocabulary').length || 0,
    verified: data?.filter(m => m.verified).length || 0,
    pinned: data?.filter(m => m.pinned).length || 0,
  };
  res.json(stats);
});

// GET /api/memory/recall?context=... — cross-session memory retrieval
memoryRouter.get('/recall', requireAuth, async (req, res) => {
  const { context, recording_id } = req.query;
  if (!context) return res.json([]);

  // Simple keyword-based recall (in production: use embeddings/vector search)
  const words = context.toLowerCase().split(/\s+/).filter(w => w.length > 2);

  const { data: contacts } = await supabase
    .from('memories')
    .select('*')
    .eq('user_id', req.user.id)
    .eq('type', 'contact')
    .order('updated_at', { ascending: false })
    .limit(20);

  const { data: actions } = await supabase
    .from('memories')
    .select('*')
    .eq('user_id', req.user.id)
    .eq('type', 'action_item')
    .eq('value->>status', 'pending')
    .limit(10);

  // Filter contacts by name appearing in context
  const relevantContacts = (contacts || []).filter(c =>
    words.some(w => c.key.toLowerCase().includes(w) || w.includes(c.key.toLowerCase()))
  );

  const recalled = [
    ...relevantContacts.map(c => ({ ...c, relevance: 'contact_mentioned' })),
    ...(actions || []).slice(0, 3).map(a => ({ ...a, relevance: 'pending_action' }))
  ].slice(0, 8);

  res.json(recalled);
});

// PATCH /api/memory/:id — update a memory (verify, pin, edit)
memoryRouter.patch('/:id', requireAuth, async (req, res) => {
  const allowed = ['verified', 'pinned', 'value', 'key'];
  const updates = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));
  updates.updated_at = new Date().toISOString();

  const { data, error } = await supabase
    .from('memories')
    .update(updates)
    .eq('id', req.params.id)
    .eq('user_id', req.user.id)
    .select().single();

  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// DELETE /api/memory/:id
memoryRouter.delete('/:id', requireAuth, async (req, res) => {
  await supabase.from('memories').delete().eq('id', req.params.id).eq('user_id', req.user.id);
  res.json({ ok: true });
});

// DELETE /api/memory/all — wipe all memories (privacy feature)
memoryRouter.delete('/all/wipe', requireAuth, async (req, res) => {
  const { confirm } = req.body;
  if (confirm !== 'WIPE_ALL') return res.status(400).json({ error: 'Confirmation required' });

  await supabase.from('memories').delete().eq('user_id', req.user.id);
  res.json({ ok: true, message: '所有記憶已清除' });
});

// POST /api/memory — manually add a memory
memoryRouter.post('/', requireAuth, async (req, res) => {
  const { type, key, value } = req.body;
  if (!type || !key || !value) return res.status(400).json({ error: 'type, key, value required' });

  const { data, error } = await supabase.from('memories').insert({
    user_id: req.user.id,
    type, key, value,
    confidence: 1.0,
    verified: true
  }).select().single();

  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// GET /api/memory/export — export all memories as JSON
memoryRouter.get('/export/json', requireAuth, async (req, res) => {
  const { data } = await supabase
    .from('memories').select('type, key, value, verified, pinned, created_at')
    .eq('user_id', req.user.id).order('type');

  res.setHeader('Content-Disposition', 'attachment; filename="voiceai-memories.json"');
  res.setHeader('Content-Type', 'application/json');
  res.json({ exported_at: new Date().toISOString(), memories: data });
});
