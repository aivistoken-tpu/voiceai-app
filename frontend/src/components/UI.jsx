// ── Spinner ───────────────────────────────────────────────────────────────
export function Spinner({ size = 16, color = 'var(--teal)' }) {
  return (
    <div style={{
      width: size, height: size, flexShrink: 0,
      border: `1.5px solid rgba(255,255,255,0.1)`,
      borderTop: `1.5px solid ${color}`,
      borderRadius: '50%',
      animation: 'spin .65s linear infinite'
    }} />
  );
}

// ── Credit badge ──────────────────────────────────────────────────────────
export function CreditBadge({ amount, children }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '3px 10px', borderRadius: 20,
      background: 'rgba(186,117,23,0.12)',
      border: '1px solid rgba(186,117,23,0.3)',
      color: '#BA7517', fontSize: 12, fontFamily: 'var(--mono)',
      fontWeight: 500
    }}>
      {children || `${amount > 0 ? '+' : ''}${amount} pts`}
    </span>
  );
}

// ── Status dot ────────────────────────────────────────────────────────────
export function StatusDot({ status }) {
  const map = {
    done:       { color: '#1D9E75', label: '完成' },
    processing: { color: '#BA7517', label: '處理中', blink: true },
    scheduled:  { color: '#185FA5', label: '排程中' },
    pending:    { color: '#666',    label: '等待中' },
    error:      { color: '#EF4444', label: '錯誤' },
  };
  const s = map[status] || map.pending;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
      <span style={{
        width: 6, height: 6, borderRadius: '50%', background: s.color, flexShrink: 0,
        animation: s.blink ? 'blink 1.4s ease-in-out infinite' : 'none'
      }} />
      <span style={{ fontSize: 11, color: s.color, fontFamily: 'var(--mono)' }}>{s.label}</span>
    </span>
  );
}

// ── Model pill ────────────────────────────────────────────────────────────
const MODELS = {
  claude:  { name: 'Claude',  color: '#E8894A', bg: 'rgba(232,137,74,0.12)',  icon: '◈' },
  chatgpt: { name: 'ChatGPT', color: '#19C37D', bg: 'rgba(25,195,125,0.12)', icon: '◉' },
  grok:    { name: 'Grok',    color: '#3B9EFF', bg: 'rgba(59,158,255,0.12)', icon: '◎' },
};
export { MODELS };

export function ModelPill({ modelId, selected, onClick }) {
  const m = MODELS[modelId];
  if (!m) return null;
  return (
    <button onClick={onClick} style={{
      display: 'flex', alignItems: 'center', gap: 5,
      padding: '6px 14px', borderRadius: 100,
      border: `1px solid ${selected ? m.color : 'rgba(255,255,255,0.1)'}`,
      background: selected ? m.bg : 'transparent',
      color: selected ? m.color : 'rgba(255,255,255,0.35)',
      fontSize: 13, fontFamily: 'var(--font)', fontWeight: selected ? 700 : 400,
      cursor: 'pointer', transition: 'all .18s'
    }}>
      <span style={{ fontSize: 10 }}>{m.icon}</span>{m.name}
    </button>
  );
}

// ── Toast notification ────────────────────────────────────────────────────
import { useState, useEffect } from 'react';
export function Toast({ message, type = 'info', onDone }) {
  useEffect(() => { const t = setTimeout(onDone, 2800); return () => clearTimeout(t); }, [onDone]);
  const colors = { info: '#185FA5', success: '#1D9E75', error: '#EF4444', warning: '#BA7517' };
  return (
    <div style={{
      position: 'fixed', bottom: `calc(80px + var(--safe-bottom))`, left: '50%',
      transform: 'translateX(-50%)',
      background: '#1a1a1a', border: `1px solid ${colors[type]}44`,
      borderRadius: 12, padding: '10px 18px',
      color: '#F0F0F0', fontSize: 13, fontFamily: 'var(--mono)',
      zIndex: 999, whiteSpace: 'nowrap',
      animation: 'fadeUp .25s ease',
      boxShadow: `0 4px 20px rgba(0,0,0,.6)`
    }}>
      {message}
    </div>
  );
}

// ── Bottom nav bar ────────────────────────────────────────────────────────
import { useNavigate, useLocation } from 'react-router-dom';
export function NavBar() {
  const nav = useNavigate();
  const loc = useLocation();
  const tabs = [
    { path: '/',        icon: '🎙', label: '錄音' },
    { path: '/library', icon: '📂', label: '記錄' },
    { path: '/memory',  icon: '🧠', label: '記憶' },
    { path: '/settings',icon: '⚙️', label: '設定' },
  ];
  return (
    <nav style={{
      display: 'flex', position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
      width: '100%', maxWidth: 430,
      background: 'rgba(8,8,8,.92)', backdropFilter: 'blur(20px)',
      borderTop: '1px solid rgba(255,255,255,.06)',
      paddingBottom: 'var(--safe-bottom)', zIndex: 50
    }}>
      {tabs.map(t => {
        const active = loc.pathname === t.path;
        return (
          <button key={t.path} onClick={() => nav(t.path)} style={{
            flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
            gap: 2, padding: '10px 0 6px',
            background: 'none', fontSize: 18,
            color: active ? 'var(--teal)' : 'rgba(255,255,255,.3)',
            transition: 'color .15s'
          }}>
            <span>{t.icon}</span>
            <span style={{ fontSize: 10, fontFamily: 'var(--mono)', letterSpacing: .3 }}>{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
