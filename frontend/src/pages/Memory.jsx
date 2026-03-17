import { useState, useEffect } from 'react';
import { api } from '../lib/api.js';
import { NavBar, Spinner, Toast } from '../components/UI.jsx';

const TYPE_CONFIG = {
  contacts:     { label: '聯絡人',   icon: '👤', color: 'var(--teal)'   },
  action_items: { label: '待辦事項', icon: '✦',  color: 'var(--amber)'  },
  vocabulary:   { label: '詞庫',     icon: '📖', color: 'var(--blue)'   },
  preferences:  { label: '偏好設定', icon: '⚙️',  color: 'var(--purple)' },
  patterns:     { label: '行為模式', icon: '◎',  color: '#7F77DD'       },
};

export default function MemoryPage() {
  const [data, setData]      = useState(null);
  const [stats, setStats]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeType, setActiveType] = useState('contacts');
  const [toast, setToast]    = useState(null);
  const [wiping, setWiping]  = useState(false);
  const [editingId, setEditingId] = useState(null);

  const showToast = (msg, type = 'info') => setToast({ msg, type });

  useEffect(() => {
    Promise.all([api.listMemory(), api.memoryStats()])
      .then(([m, s]) => { setData(m); setStats(s); })
      .finally(() => setLoading(false));
  }, []);

  async function toggleVerify(mem) {
    const updated = await api.updateMemory(mem.id, { verified: !mem.verified });
    setData(d => {
      const type = activeType;
      return { ...d, [type]: d[type].map(m => m.id === mem.id ? { ...m, verified: !m.verified } : m) };
    });
  }

  async function togglePin(mem) {
    await api.updateMemory(mem.id, { pinned: !mem.pinned });
    setData(d => ({ ...d, [activeType]: d[activeType].map(m => m.id === mem.id ? { ...m, pinned: !m.pinned } : m) }));
  }

  async function deleteMem(id) {
    await api.deleteMemory(id);
    setData(d => ({ ...d, [activeType]: d[activeType].filter(m => m.id !== id) }));
    setStats(s => ({ ...s, total: s.total - 1 }));
    showToast('已刪除', 'success');
  }

  async function wipeAll() {
    if (!confirm('確定清除所有 AI 記憶？此操作無法撤銷。')) return;
    setWiping(true);
    try {
      await api.wipeMemory();
      setData({ contacts: [], action_items: [], vocabulary: [], preferences: [], patterns: [] });
      setStats({ total: 0, contacts: 0, action_items: 0, vocabulary: 0, verified: 0, pinned: 0 });
      showToast('所有記憶已清除', 'success');
    } catch (e) { showToast(e.message, 'error'); }
    finally { setWiping(false); }
  }

  const items = data?.[activeType] || [];
  const cfg = TYPE_CONFIG[activeType];

  return (
    <>
      <div style={{ flex: 1, overflow: 'auto', paddingBottom: 80 }}>
        {/* Header */}
        <div style={{ padding: 'calc(var(--safe-top) + 8px) 22px 12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>AI 知道我什麼</h2>
            <button onClick={() => api.exportMemory()} style={{ background: 'none', color: 'var(--teal)', fontSize: 12, fontFamily: 'var(--mono)' }}>
              匯出 ↗
            </button>
          </div>
          <p className="hint" style={{ marginTop: 4 }}>透明查看、編輯或刪除所有 AI 記憶</p>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><Spinner size={24} /></div>
        ) : (
          <>
            {/* Stats row */}
            <div style={{ padding: '0 22px 12px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {[
                { label: '總記憶', val: stats?.total || 0 },
                { label: '已驗證', val: stats?.verified || 0, color: 'var(--teal)' },
                { label: '已固定', val: stats?.pinned || 0, color: 'var(--amber)' },
              ].map(s => (
                <div key={s.label} className="card" style={{ padding: '12px 14px' }}>
                  <p style={{ fontSize: 22, fontWeight: 500, color: s.color || '#F0F0F0' }}>{s.val}</p>
                  <p className="hint" style={{ marginTop: 2 }}>{s.label}</p>
                </div>
              ))}
            </div>

            {/* Type tabs */}
            <div style={{ padding: '0 22px 12px', display: 'flex', gap: 8, overflowX: 'auto' }}>
              {Object.entries(TYPE_CONFIG).map(([type, c]) => {
                const count = data?.[type]?.length || 0;
                const active = activeType === type;
                return (
                  <button key={type} onClick={() => setActiveType(type)} style={{
                    flexShrink: 0, display: 'flex', alignItems: 'center', gap: 5,
                    padding: '7px 14px', borderRadius: 100,
                    border: `1px solid ${active ? c.color : 'rgba(255,255,255,.1)'}`,
                    background: active ? c.color + '18' : 'transparent',
                    color: active ? c.color : 'rgba(255,255,255,.35)',
                    fontSize: 12, fontFamily: 'var(--font)', fontWeight: active ? 600 : 400,
                    transition: 'all .18s'
                  }}>
                    {c.icon} {c.label}
                    {count > 0 && <span style={{ fontSize: 11, fontFamily: 'var(--mono)', opacity: .7 }}>{count}</span>}
                  </button>
                );
              })}
            </div>

            {/* Memory items */}
            <div style={{ padding: '0 22px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {items.length === 0 && (
                <div style={{ textAlign: 'center', padding: '40px 0', opacity: .25 }}>
                  <p style={{ fontFamily: 'var(--mono)', fontSize: 13 }}>此類別尚無記憶</p>
                  <p className="hint" style={{ marginTop: 6 }}>完成錄音轉錄後自動建立</p>
                </div>
              )}
              {items.map(mem => (
                <div key={mem.id} className="card" style={{ padding: '14px 16px', border: mem.pinned ? `1px solid ${cfg.color}44` : undefined }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                        {mem.pinned && <span style={{ fontSize: 10, color: 'var(--amber)' }}>📌</span>}
                        {mem.verified && <span style={{ fontSize: 10, color: 'var(--teal)' }}>✓</span>}
                        <p style={{ fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {mem.key}
                        </p>
                      </div>
                      <MemoryValue value={mem.value} type={mem.type} />
                      <p className="hint" style={{ marginTop: 6 }}>
                        {new Date(mem.created_at).toLocaleDateString('zh-HK')} · 置信度 {Math.round(mem.confidence * 100)}%
                      </p>
                    </div>
                    {/* Actions */}
                    <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                      <button onClick={() => toggleVerify(mem)} title="驗證" style={{ background: 'none', fontSize: 14, color: mem.verified ? 'var(--teal)' : 'rgba(255,255,255,.2)', padding: '2px 4px' }}>✓</button>
                      <button onClick={() => togglePin(mem)} title="固定" style={{ background: 'none', fontSize: 14, color: mem.pinned ? 'var(--amber)' : 'rgba(255,255,255,.2)', padding: '2px 4px' }}>📌</button>
                      <button onClick={() => deleteMem(mem.id)} title="刪除" style={{ background: 'none', fontSize: 14, color: 'rgba(255,255,255,.2)', padding: '2px 4px' }}>🗑</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Danger zone */}
            <div style={{ padding: '24px 22px 0' }}>
              <div className="card" style={{ padding: '16px', border: '1px solid rgba(239,68,68,.2)' }}>
                <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>清除所有記憶</p>
                <p className="hint" style={{ marginBottom: 12 }}>刪除所有 AI 記憶並恢復初始狀態。此操作無法撤銷。</p>
                <button onClick={wipeAll} disabled={wiping} style={{
                  padding: '10px 20px', borderRadius: 10,
                  background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.3)',
                  color: '#EF4444', fontSize: 13, fontWeight: 600,
                  display: 'flex', alignItems: 'center', gap: 8
                }}>
                  {wiping && <Spinner size={14} color="#EF4444" />}
                  清除所有記憶
                </button>
              </div>
            </div>
          </>
        )}
      </div>
      <NavBar />
      {toast && <Toast message={toast.msg} type={toast.type} onDone={() => setToast(null)} />}
    </>
  );
}

function MemoryValue({ value, type }) {
  if (!value) return null;
  if (type === 'contact') return (
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
      {value.interaction_count && <span className="hint">互動 {value.interaction_count} 次</span>}
      {value.last_meeting && <span className="hint">最近：{new Date(value.last_meeting).toLocaleDateString('zh-HK')}</span>}
    </div>
  );
  if (type === 'action_item') return (
    <div>
      <p style={{ fontSize: 12, color: 'rgba(255,255,255,.5)' }}>{value.task}</p>
      <span className="hint" style={{ color: value.status === 'pending' ? 'var(--amber)' : 'var(--teal)' }}>
        {value.status === 'pending' ? '待完成' : '已完成'}
      </span>
    </div>
  );
  return <p className="hint">{typeof value === 'string' ? value : JSON.stringify(value).slice(0, 80)}</p>;
}
