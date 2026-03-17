import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import { Spinner } from '../components/UI.jsx';

export default function AuthPage() {
  const [mode, setMode]   = useState('signin'); // signin | signup
  const [email, setEmail] = useState('');
  const [pass, setPass]   = useState('');
  const [name, setName]   = useState('');
  const [err, setErr]     = useState('');
  const [loading, setLoading] = useState(false);
  const { signin, signup } = useAuth();
  const nav = useNavigate();

  async function submit(e) {
    e.preventDefault();
    setErr(''); setLoading(true);
    try {
      if (mode === 'signup') await signup(email, pass, name);
      else await signin(email, pass);
      nav('/');
    } catch (e) { setErr(e.message); }
    finally { setLoading(false); }
  }

  const inp = {
    background: '#111', border: '1px solid rgba(255,255,255,.1)',
    borderRadius: 11, padding: '13px 16px',
    color: '#F0F0F0', fontSize: 15, fontFamily: 'var(--font)',
    width: '100%', transition: 'border-color .2s'
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 24px', background: 'var(--bg)' }}>
      {/* Glow */}
      <div style={{ position: 'fixed', top: -120, left: '50%', transform: 'translateX(-50%)', width: 360, height: 360, borderRadius: '50%', background: 'radial-gradient(circle, rgba(29,158,117,.12) 0%, transparent 68%)', pointerEvents: 'none' }} />

      {/* Logo */}
      <div style={{ marginBottom: 40, textAlign: 'center' }}>
        <h1 style={{ fontSize: 36, fontWeight: 800, letterSpacing: -1 }}>
          voice<span style={{ color: 'var(--teal)' }}>AI</span>
        </h1>
        <p style={{ fontSize: 13, color: 'rgba(255,255,255,.3)', fontFamily: 'var(--mono)', marginTop: 6 }}>
          華人商務會議助理
        </p>
      </div>

      {/* Card */}
      <div style={{ width: '100%', maxWidth: 360, background: '#0f0f0f', border: '1px solid rgba(255,255,255,.08)', borderRadius: 18, padding: '28px 24px' }}>
        {/* Tabs */}
        <div style={{ display: 'flex', gap: 0, marginBottom: 24, background: '#1a1a1a', borderRadius: 10, padding: 3 }}>
          {['signin', 'signup'].map(m => (
            <button key={m} onClick={() => { setMode(m); setErr(''); }} style={{
              flex: 1, padding: '8px', borderRadius: 8,
              background: mode === m ? '#2a2a2a' : 'transparent',
              color: mode === m ? '#F0F0F0' : 'rgba(255,255,255,.35)',
              fontSize: 13, fontWeight: mode === m ? 600 : 400,
              transition: 'all .15s'
            }}>
              {m === 'signin' ? '登入' : '註冊'}
            </button>
          ))}
        </div>

        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {mode === 'signup' && (
            <input style={inp} placeholder="姓名" value={name} onChange={e => setName(e.target.value)}
              onFocus={e => e.target.style.borderColor = 'var(--teal)'}
              onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,.1)'} />
          )}
          <input style={inp} type="email" placeholder="電郵" value={email} onChange={e => setEmail(e.target.value)} required
            onFocus={e => e.target.style.borderColor = 'var(--teal)'}
            onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,.1)'} />
          <input style={inp} type="password" placeholder="密碼" value={pass} onChange={e => setPass(e.target.value)} required
            onFocus={e => e.target.style.borderColor = 'var(--teal)'}
            onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,.1)'} />

          {err && <p style={{ fontSize: 12, color: '#EF4444', fontFamily: 'var(--mono)' }}>{err}</p>}

          <button type="submit" disabled={loading} style={{
            marginTop: 4, padding: '14px', borderRadius: 12,
            background: loading ? '#1a1a1a' : 'var(--teal)',
            color: loading ? 'rgba(255,255,255,.3)' : '#000',
            fontSize: 15, fontWeight: 700,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            transition: 'all .15s'
          }}>
            {loading && <Spinner size={16} color="#000" />}
            {mode === 'signin' ? '登入' : '建立帳號'}
          </button>
        </form>

        {mode === 'signup' && (
          <p style={{ marginTop: 14, fontSize: 11, color: 'rgba(255,255,255,.2)', textAlign: 'center', fontFamily: 'var(--mono)', lineHeight: 1.6 }}>
            註冊即獲得 50 積分 · 約10次即時轉錄
          </p>
        )}
      </div>
    </div>
  );
}
