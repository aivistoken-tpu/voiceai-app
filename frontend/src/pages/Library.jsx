import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { NavBar, StatusDot, Spinner } from '../components/UI.jsx';

function fmt(s) { return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }

export default function LibraryPage() {
  const nav = useNavigate();
  const [recs, setRecs]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.listRecordings()
      .then(setRecs)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = recs.filter(r =>
    !search || r.title?.toLowerCase().includes(search.toLowerCase()) ||
    r.transcripts?.[0]?.raw_text?.toLowerCase().includes(search.toLowerCase())
  );

  async function deleteRec(e, id) {
    e.stopPropagation();
    if (!confirm('確定刪除？')) return;
    await api.deleteRecording(id);
    setRecs(rs => rs.filter(r => r.id !== id));
  }

  return (
    <>
      <div style={{ flex: 1, overflow: 'auto', paddingBottom: 80 }}>
        {/* Header */}
        <div style={{ padding: 'calc(var(--safe-top) + 8px) 22px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 style={{ fontSize: 20, fontWeight: 700 }}>會議記錄</h2>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'rgba(255,255,255,.25)' }}>
            {recs.length} 筆
          </span>
        </div>

        {/* Search */}
        <div style={{ padding: '0 22px 12px' }}>
          <input
            placeholder="搜尋錄音或文字內容…"
            value={search} onChange={e => setSearch(e.target.value)}
            style={{
              width: '100%', padding: '11px 16px', borderRadius: 12,
              background: '#111', border: '1px solid rgba(255,255,255,.08)',
              color: '#F0F0F0', fontSize: 14, fontFamily: 'var(--font)'
            }}
          />
        </div>

        {/* List */}
        <div style={{ padding: '0 22px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {loading && (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
              <Spinner size={24} />
            </div>
          )}

          {!loading && filtered.length === 0 && (
            <div style={{ textAlign: 'center', padding: '60px 0', opacity: .25 }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>◷</div>
              <p style={{ fontFamily: 'var(--mono)', fontSize: 13 }}>
                {search ? '找不到相關錄音' : '尚無錄音記錄'}
              </p>
            </div>
          )}

          {filtered.map((r, i) => {
            const tx = r.transcripts?.[0];
            const preview = tx?.structured?.summary || tx?.raw_text?.slice(0, 80);
            return (
              <div key={r.id} className="card card-press" style={{ padding: '16px 18px', cursor: 'pointer', animation: `fadeUp ${.1 + i * .04}s ease` }}
                onClick={() => nav(`/detail/${r.id}`)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.title}
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                      <StatusDot status={r.status} />
                      <span className="hint">{new Date(r.created_at).toLocaleString('zh-HK')}</span>
                    </div>
                    {preview && (
                      <p style={{ marginTop: 6, fontSize: 12, color: 'rgba(255,255,255,.35)', lineHeight: 1.5, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                        {preview}
                      </p>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'rgba(255,255,255,.4)' }}>
                      {fmt(r.duration_seconds || 0)}
                    </span>
                    <button onClick={e => deleteRec(e, r.id)} style={{
                      background: 'none', color: 'rgba(255,255,255,.2)', fontSize: 14,
                      padding: '2px 4px', borderRadius: 6
                    }}>🗑</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <NavBar />
    </>
  );
}
