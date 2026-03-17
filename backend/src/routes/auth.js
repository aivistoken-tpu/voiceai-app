import { Router } from 'express';
import { supabase } from '../services/supabase.js';

export const authRouter = Router();

// Sign up
authRouter.post('/signup', async (req, res) => {
  const { email, password, display_name } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return res.status(400).json({ error: error.message });

  // Create profile with starter credits
  await supabase.from('profiles').insert({
    id: data.user.id,
    email,
    display_name: display_name || email.split('@')[0],
    credits: 50
  });

  // Log initial credit grant
  await supabase.from('credit_transactions').insert({
    user_id: data.user.id,
    amount: 50,
    reason: 'welcome_bonus'
  });

  res.json({ user: data.user, session: data.session });
});

// Sign in
authRouter.post('/signin', async (req, res) => {
  const { email, password } = req.body;
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return res.status(400).json({ error: error.message });
  res.json({ user: data.user, session: data.session });
});

// Sign out
authRouter.post('/signout', async (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (token) await supabase.auth.admin.signOut(token);
  res.json({ ok: true });
});

// Get current user profile
authRouter.get('/me', async (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'No token' });

  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return res.status(401).json({ error: 'Invalid token' });

  const { data: profile } = await supabase
    .from('profiles').select('*').eq('id', user.id).single();

  res.json({ user, profile });
});
