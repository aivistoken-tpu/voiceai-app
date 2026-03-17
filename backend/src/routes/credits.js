import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { supabase } from '../services/supabase.js';

export const creditsRouter = Router();

// GET /api/credits — get current balance and history
creditsRouter.get('/', requireAuth, async (req, res) => {
  const { data: profile } = await supabase
    .from('profiles').select('credits, plan').eq('id', req.user.id).single();

  const { data: history } = await supabase
    .from('credit_transactions')
    .select('*')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false })
    .limit(50);

  res.json({ credits: profile?.credits || 0, plan: profile?.plan || 'free', history });
});

// POST /api/credits/redeem — redeem a coupon code (dev/demo helper)
creditsRouter.post('/redeem', requireAuth, async (req, res) => {
  const { code } = req.body;

  const DEMO_CODES = {
    'VOICEAI50': 50,
    'BETA100': 100,
    'WELCOME20': 20
  };

  const amount = DEMO_CODES[code?.toUpperCase()];
  if (!amount) return res.status(400).json({ error: 'Invalid code' });

  const { data: profile } = await supabase
    .from('profiles').select('credits').eq('id', req.user.id).single();

  await supabase.from('profiles')
    .update({ credits: (profile?.credits || 0) + amount }).eq('id', req.user.id);

  await supabase.from('credit_transactions').insert({
    user_id: req.user.id,
    amount,
    reason: `coupon_${code}`
  });

  res.json({ ok: true, added: amount, new_balance: (profile?.credits || 0) + amount });
});
