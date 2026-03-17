import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import { api } from '../lib/api.js';
import { NavBar, Toast, CreditBadge, Spinner, MODELS } from '../components/UI.jsx';

export default function SettingsPage() {
  const { profile, signout, refreshProfile } = useAuth();
  const nav = useNavigate();
  const [keys, setKeys] = useState({ chatgpt: '', grok: '' });
  const [credits, setCredits] = useState(null);
  const [coupon, setCoupon]   = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [toast, setToast]     = useState(null);

  const showToast = (msg, type = 'info') => setToast({ msg, type });

  useEffect(() => {
    setKeys({
      chatgpt: localStorage.getItem('voiceai_key_chatgpt') || '',
      grok:    localStorage.getItem('voiceai_key_grok') || '',
    });
    api.getCredits().then(setCredits).catch(() => {});
  }, []);

  function saveKey(model, val) {
    localStorage.setItem(`voiceai_key_${model}`, val);
    setKeys(k => ({ ...k, [model]: val }));
    showToast('API Key 已儲存', 'success');
  }

  async function redeem() {
    if (!coupon.trim()) return;
    setRedeeming(true);
    try {
      const { added, new_balance } = await api.redeemCode(coupon);
      showToast(`兌換成功！+${added} 積分`, 'success');
      setCoupon(''); await refreshProfile();
      setCredits(c => ({ ...c, credits: new_balance }));
    } catch (e) { showToast(e.message, 'error'); }
    finally { setRedeeming(false); }
  }

  async function handleSignout() {
    await signout();
    nav('/auth');
  }

  const inp = {
    width: '100%', padding: '12px 16px', borderRadius: 10,
    background: '#111', border: '1px solid rgba(255,255,255,.1)',
    color: '#F0F0F0', fontSize: 13, fontFamily: 'var(--mono)'
  };

  return (
    <>
      <div style={{ flex: 1, overflow: 'auto', paddingBottom: 80 }}>
        <div style={{ padding: 'calc(var(--safe-top) + 8px) 22px 12px' }}>
          <h2 style={{ fontSize: 20, fontWeight: 700 }}>設定</h2>
        </div>

        <div style={{ padding: '0 22px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Account */}
          <Section title="帳號">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <p style={{ fontSize: 14, fontWeight: 600 }}>{profile?.display_name || '使用者'}</p>
                <p className="hint">{profile?.email}</p>
              </div>
              <CreditBadge>{profile?.credits ?? '—'} pts</CreditBadge>
            </div>
          </Section>

          {/* Credits */}
          <Section title="積分">
            <div style={{ display: 'flex', gap: 8 }}>
              <input style={{ ...inp, flex: 1 }} placeholder="輸入兌換碼" value={coupon} onChange={e => setCoupon(e.target.value.toUpperCase())} />
              <button onClick={redeem} disabled={redeeming} style={{
                padding: '12px 16px', borderRadius: 10,
                background: 'var(--teal)', color: '#000', fontSize: 13, fontWeight: 700,
                display: 'flex', alignItems: 'center', gap: 6
              }}>
                {redeeming && <Spinner size={13} color="#000" />}
                兌換
              </button>
            </div>
            <p className="hint" style={{ marginTop: 6 }}>測試碼：VOICEAI50 · BETA100 · WELCOME20</p>

            {/* Credit history */}
            {credits?.history?.slice(0, 8).map(t => (
              <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,.04)' }}>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,.5)', fontFamily: 'var(--mono)' }}>{t.reason}</p>
                <p style={{ fontSize: 13, fontFamily: 'var(--mono)', color: t.amount > 0 ? 'var(--teal)' : 'rgba(255,255,255,.4)' }}>
                  {t.amount > 0 ? '+' : ''}{t.amount}
                </p>
              </div>
            ))}
          </Section>

          {/* API Keys */}
          <Section title="API Keys">
            <p className="hint" style={{ marginBottom: 12 }}>Claude 無需 Key。ChatGPT 和 Grok 需要你自己的 API Key，儲存在本機。</p>
            {[
              { id: 'chatgpt', label: 'ChatGPT (OpenAI)', placeholder: 'sk-…' },
              { id: 'grok',    label: 'Grok (xAI)',       placeholder: 'xai-…' },
            ].map(({ id, label, placeholder }) => (
              <div key={id} style={{ marginBottom: 12 }}>
                <p style={{ fontSize: 11, fontFamily: 'var(--mono)', color: MODELS[id]?.color, marginBottom: 6, letterSpacing: 1 }}>
                  {MODELS[id]?.icon} {label}
                </p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input style={{ ...inp, flex: 1 }} type="password" placeholder={placeholder}
                    value={keys[id]} onChange={e => setKeys(k => ({ ...k, [id]: e.target.value }))} />
                  <button onClick={() => saveKey(id, keys[id])} style={{
                    padding: '12px 14px', borderRadius: 10, background: '#1a1a1a',
                    border: '1px solid rgba(255,255,255,.1)', color: 'rgba(255,255,255,.6)', fontSize: 12
                  }}>儲存</button>
                </div>
              </div>
            ))}
          </Section>

          {/* Pricing reference */}
          <Section title="積分消耗參考">
            {[
              ['即時轉錄 (45分鐘)',  '10 pts', '~HK$2.4/次'],
              ['8小時轉錄 (45分鐘)', '3 pts',  '~HK$1.3/次'],
              ['AI 深度分析',        '5 pts',  '每次任務'],
            ].map(([label, pts, cost]) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,.04)' }}>
                <p style={{ fontSize: 13, color: 'rgba(255,255,255,.6)' }}>{label}</p>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ fontSize: 12, fontFamily: 'var(--mono)', color: 'var(--amber)' }}>{pts}</p>
                  <p className="hint">{cost}</p>
                </div>
              </div>
            ))}
          </Section>

          {/* Privacy */}
          <Section title="隱私" color="var(--purple)">
            <p className="hint" style={{ marginBottom: 12 }}>
              VoiceAI 不會將你的數據用於模型訓練。聲紋特徵僅存於本機，不上傳雲端。
            </p>
            <button onClick={() => nav('/memory')} style={{
              width: '100%', padding: '12px', borderRadius: 10,
              background: 'rgba(83,74,183,.1)', border: '1px solid rgba(83,74,183,.3)',
              color: '#7F77DD', fontSize: 13, fontWeight: 600
            }}>
              查看 AI 記住了什麼 →
            </button>
          </Section>

          {/* Sign out */}
          <button onClick={handleSignout} style={{
            width: '100%', padding: '14px', borderRadius: 12,
            background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.08)',
            color: 'rgba(255,255,255,.4)', fontSize: 14, fontFamily: 'var(--font)'
          }}>
            登出
          </button>

          <p className="hint" style={{ textAlign: 'center', paddingBottom: 8 }}>
            VoiceAI v1.0 · 數據飛輪設計
          </p>
        </div>
      </div>
      <NavBar />
      {toast && <Toast message={toast.msg} type={toast.type} onDone={() => setToast(null)} />}
    </>
  );
}

function Section({ title, children, color = 'var(--teal)' }) {
  return (
    <div>
      <p style={{ fontSize: 11, fontFamily: 'var(--mono)', color, letterSpacing: 1, marginBottom: 10 }}>
        {title.toUpperCase()}
      </p>
      <div className="card" style={{ padding: '16px' }}>
        {children}
      </div>
    </div>
  );
}
