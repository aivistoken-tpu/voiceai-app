import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import { ModelPill, NavBar, Toast, CreditBadge, MODELS } from '../components/UI.jsx';

export default function HomePage() {
  const { profile, refreshProfile } = useAuth();
  const nav = useNavigate();
  const [model, setModel]     = useState('claude');
  const [toast, setToast]     = useState(null);
  const [recentCount, setRecentCount] = useState(0);

  useEffect(() => {
    refreshProfile();
    // Load recent count from localStorage cache
    const cached = localStorage.getItem('voiceai_rec_count');
    if (cached) setRecentCount(parseInt(cached) || 0);
  }, []);

  const showToast = (msg, type = 'info') => { setToast({ msg, type }); };
  const m = MODELS[model];

  return (
    <>
      <div style={{ flex: 1, overflow: 'auto', paddingBottom: 80 }}>
        {/* Ambient glow */}
        <div style={{
          position: 'fixed', top: -80, left: '50%', transform: 'translateX(-50%)',
          width: 380, height: 380, borderRadius: '50%',
          background: `radial-gradient(circle, ${m.color}14 0%, transparent 65%)`,
          pointerEvents: 'none', transition: 'background .5s', zIndex: 0
        }} />

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 'calc(var(--safe-top) + 8px) 22px 12px', position: 'relative', zIndex: 1 }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, letterSpacing: -.5 }}>
            voice<span style={{ color: m.color, transition: 'color .4s' }}>AI</span>
          </h1>
          <CreditBadge amount={profile?.credits || 0}>
            {profile?.credits ?? '—'} pts
          </CreditBadge>
        </div>

        {/* Main content */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '12px 22px 0', gap: 28, position: 'relative', zIndex: 1 }}>

          {/* Big record button */}
          <div style={{ position: 'relative', marginTop: 12 }}>
            {/* Rings */}
            <div style={{ position: 'absolute', inset: -28, borderRadius: '50%', border: `1px solid ${m.color}18`, pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', inset: -14, borderRadius: '50%', border: `1px solid ${m.color}10`, pointerEvents: 'none' }} />
            <button
              onClick={() => nav(`/record?model=${model}`)}
              style={{
                width: 148, height: 148, borderRadius: '50%',
                background: 'radial-gradient(circle at 35% 32%, #1e1e1e, #090909)',
                border: `1.5px solid ${m.color}38`,
                boxShadow: `0 0 60px ${m.color}12, 0 22px 44px rgba(0,0,0,.7)`,
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8,
                transition: 'transform .1s, box-shadow .25s, border-color .4s',
              }}
              onMouseDown={e => e.currentTarget.style.transform = 'scale(.93)'}
              onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}
              onTouchStart={e => e.currentTarget.style.transform = 'scale(.93)'}
              onTouchEnd={e => e.currentTarget.style.transform = 'scale(1)'}
            >
              <span style={{ fontSize: 32 }}>🎙</span>
              <span style={{ fontSize: 10, fontFamily: 'var(--mono)', color: m.color, letterSpacing: 1.5, transition: 'color .4s' }}>
                開始錄音
              </span>
            </button>
          </div>

          {/* Model selector */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, width: '100%' }}>
            <p className="hint" style={{ letterSpacing: 1 }}>AI 分析模型</p>
            <div style={{ display: 'flex', gap: 8 }}>
              {Object.keys(MODELS).map(id => (
                <ModelPill key={id} modelId={id} selected={model === id} onClick={() => setModel(id)} />
              ))}
            </div>
          </div>

          {/* Quick info cards */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, width: '100%' }}>
            {[
              { label: '即時轉錄', cost: '10 pts', color: '#BA7517', desc: '< 2 分鐘完成' },
              { label: '8小時轉錄', cost: '3 pts', color: '#185FA5', desc: '省積分選項' },
            ].map(item => (
              <div key={item.label} className="card" style={{ padding: '14px 16px' }}>
                <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{item.label}</p>
                <p style={{ fontSize: 11, fontFamily: 'var(--mono)', color: item.color }}>{item.cost}</p>
                <p className="hint" style={{ marginTop: 4 }}>{item.desc}</p>
              </div>
            ))}
          </div>

          {/* Library shortcut */}
          <button
            onClick={() => nav('/library')}
            style={{
              width: '100%', padding: '17px 20px', borderRadius: 15,
              background: '#0f0f0f', border: '1px solid rgba(255,255,255,.07)',
              color: '#F0F0F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              transition: 'all .15s'
            }}
            onMouseDown={e => e.currentTarget.style.opacity = '.7'}
            onMouseUp={e => e.currentTarget.style.opacity = '1'}
          >
            <div style={{ textAlign: 'left' }}>
              <p style={{ fontSize: 15, fontWeight: 600 }}>會議記錄</p>
              <p className="hint" style={{ marginTop: 2 }}>查看所有錄音與紀要</p>
            </div>
            <span style={{ fontSize: 18, opacity: .25 }}>→</span>
          </button>

          {/* Gesture hints */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, width: '100%' }}>
            {[
              ['📱', '錄音時翻轉手機', '→ 環境模式'],
              ['🧠', '點擊記憶標籤', '→ 查看 AI 記住的事'],
            ].map(([ic, label, sub]) => (
              <div key={label} style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '10px 14px', borderRadius: 11,
                background: 'rgba(255,255,255,.02)', border: '1px solid rgba(255,255,255,.05)'
              }}>
                <span style={{ fontSize: 15 }}>{ic}</span>
                <span className="hint" style={{ flex: 1 }}>{label}</span>
                <span className="hint">{sub}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <NavBar />
      {toast && <Toast message={toast.msg} type={toast.type} onDone={() => setToast(null)} />}
    </>
  );
}
