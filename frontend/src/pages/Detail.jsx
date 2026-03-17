import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { ModelPill, Spinner, Toast, StatusDot, CreditBadge, MODELS } from '../components/UI.jsx';

const TASKS = [
  { id: 'summary',   icon: '⌘', label: '摘要'   },
  { id: 'actions',   icon: '✦', label: '行動項' },
  { id: 'sentiment', icon: '◐', label: '語氣'   },
  { id: 'questions', icon: '?', label: '問題'   },
  { id: 'tldr',      icon: '→', label: 'TL;DR'  },
];

export default function DetailPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const [rec, setRec]           = useState(null);
  const [loading, setLoading]   = useState(true);
  const [model, setModel]       = useState('claude');
  const [aiResult, setAiResult] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [activeTask, setActiveTask] = useState(null);
  const [memories, setMemories] = useState([]);
  const [sharing, setSharing]   = useState(false);
  const [toast, setToast]       = useState(null);

  const showToast = (msg, type = 'info') => setToast({ msg, type });

  useEffect(() => {
    Promise.all([
      api.getRecording(id),
      api.recallMemory('').catch(() => [])
    ]).then(([r, m]) => {
      setRec(r); setMemories(m || []);
    }).finally(() => setLoading(false));
  }, [id]);

  const tx = rec?.transcripts?.[0];
  const structured = tx?.structured;

  async function runAI(task) {
    if (!tx?.raw_text) return showToast('尚無文字記錄', 'error');
    setAiLoading(true); setActiveTask(task);
    try {
      const { result } = await api.analyze(id, task, model, localStorage.getItem(`voiceai_key_${model}`));
      setAiResult({ task, model, text: typeof result === 'string' ? result : JSON.stringify(result, null, 2) });
    } catch (e) { showToast(e.message, 'error'); }
    finally { setAiLoading(false); }
  }

  async function copyMinutes() {
    if (!structured) return;
    const lines = [
      `📋 會議紀要 · ${new Date(rec.created_at).toLocaleString('zh-HK')}`,
      '',
      structured.summary ? `【摘要】\n${structured.summary}` : '',
      structured.decisions?.length ? `\n【決議】\n${structured.decisions.map((d, i) => `${i + 1}. ${d}`).join('\n')}` : '',
      structured.action_items?.length ? `\n【行動項目】\n${structured.action_items.map(a => `• ${a.task}${a.owner ? ` (${a.owner})` : ''}${a.deadline ? ` 期限：${a.deadline}` : ''}`).join('\n')}` : '',
    ].filter(Boolean).join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      showToast('已複製到剪貼簿 ✓', 'success');
    } catch { showToast('複製失敗', 'error'); }
  }

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Spinner size={28} />
    </div>
  );

  if (!rec) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <p className="muted">找不到錄音</p>
    </div>
  );

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', paddingBottom: 40 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'calc(var(--safe-top) + 8px) 22px 12px', position: 'sticky', top: 0, background: 'rgba(8,8,8,.9)', backdropFilter: 'blur(20px)', zIndex: 10 }}>
        <button onClick={() => nav(-1)} style={{ background: 'none', color: 'rgba(255,255,255,.4)', fontSize: 13, fontFamily: 'var(--mono)' }}>← 返回</button>
        <StatusDot status={rec.status} />
        <button onClick={copyMinutes} style={{ background: 'none', color: 'var(--teal)', fontSize: 12, fontFamily: 'var(--mono)' }}>複製紀要</button>
      </div>

      <div style={{ padding: '4px 22px 0', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Title */}
        <div className="animate-in">
          <h2 style={{ fontSize: 19, fontWeight: 700, marginBottom: 4 }}>{rec.title}</h2>
          <p className="hint">{new Date(rec.created_at).toLocaleString('zh-HK')} · {Math.floor((rec.duration_seconds || 0) / 60)} 分鐘</p>
        </div>

        {/* Audio player */}
        {rec.file_url && (
          <div className="card animate-in" style={{ padding: 14 }}>
            <audio controls src={rec.file_url} style={{ width: '100%', filter: 'invert(1) hue-rotate(180deg)' }} />
          </div>
        )}

        {/* Memory recall */}
        {memories.length > 0 && (
          <div className="card animate-in" style={{ padding: '14px 16px', border: '1px solid rgba(83,74,183,.3)', background: 'rgba(83,74,183,.06)' }}>
            <p style={{ fontSize: 11, fontFamily: 'var(--mono)', color: '#7F77DD', marginBottom: 10, letterSpacing: 1 }}>AI 記憶提示</p>
            {memories.slice(0, 3).map(m => (
              <div key={m.id} style={{ display: 'flex', gap: 8, marginBottom: 6, alignItems: 'flex-start' }}>
                <span style={{ color: '#7F77DD', fontSize: 12, marginTop: 1 }}>◈</span>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,.5)', lineHeight: 1.5 }}>
                  {m.type === 'contact' ? `你曾與 ${m.key} 見面 ${m.value?.interaction_count || 1} 次` :
                   m.type === 'action_item' ? `待辦：${m.key}` : m.key}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Structured summary */}
        {structured && (
          <div className="card animate-in" style={{ padding: '16px' }}>
            <p style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'rgba(255,255,255,.2)', marginBottom: 12, letterSpacing: 1 }}>AI 結構化紀要</p>

            {structured.summary && (
              <div style={{ marginBottom: 14 }}>
                <p style={{ fontSize: 11, color: 'var(--teal)', fontFamily: 'var(--mono)', marginBottom: 6 }}>摘要</p>
                <p style={{ fontSize: 13, lineHeight: 1.7, color: 'rgba(255,255,255,.7)' }}>{structured.summary}</p>
              </div>
            )}

            {structured.action_items?.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <p style={{ fontSize: 11, color: 'var(--amber)', fontFamily: 'var(--mono)', marginBottom: 6 }}>行動項目</p>
                {structured.action_items.map((a, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                    <span style={{ color: 'var(--amber)', fontSize: 12 }}>{i + 1}.</span>
                    <div>
                      <p style={{ fontSize: 13, color: 'rgba(255,255,255,.7)' }}>{a.task}</p>
                      {(a.owner || a.deadline) && (
                        <p className="hint" style={{ marginTop: 2 }}>
                          {a.owner && `負責：${a.owner}  `}{a.deadline && `截止：${a.deadline}`}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {structured.decisions?.length > 0 && (
              <div>
                <p style={{ fontSize: 11, color: '#7F77DD', fontFamily: 'var(--mono)', marginBottom: 6 }}>決議</p>
                {structured.decisions.map((d, i) => (
                  <p key={i} style={{ fontSize: 13, color: 'rgba(255,255,255,.6)', marginBottom: 4 }}>• {d}</p>
                ))}
              </div>
            )}
          </div>
        )}

        {/* AI deep analysis */}
        <div className="animate-in">
          <p style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'rgba(255,255,255,.2)', marginBottom: 10, letterSpacing: 1 }}>深度 AI 分析</p>
          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            {Object.keys(MODELS).map(id => (
              <ModelPill key={id} modelId={id} selected={model === id} onClick={() => setModel(id)} />
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            {TASKS.map(t => {
              const busy = aiLoading && activeTask === t.id;
              return (
                <button key={t.id} onClick={() => runAI(t.id)}
                  style={{
                    padding: '11px 6px', borderRadius: 12, cursor: 'pointer',
                    border: `1px solid rgba(255,255,255,.08)`,
                    background: '#0f0f0f',
                    color: 'rgba(255,255,255,.5)',
                    fontSize: 12, fontFamily: 'var(--font)', fontWeight: 600,
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                    transition: 'all .18s'
                  }}>
                  <span style={{ fontSize: 14, opacity: busy ? .3 : 1 }}>{busy ? '…' : t.icon}</span>
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* AI result */}
        {aiLoading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'rgba(255,255,255,.3)', fontSize: 12, fontFamily: 'var(--mono)' }}>
            <Spinner size={14} color={MODELS[model]?.color} />
            {MODELS[model]?.name} 分析中…
          </div>
        )}
        {aiResult && !aiLoading && (
          <div className="card animate-in" style={{ padding: '16px', border: `1px solid ${MODELS[aiResult.model]?.color}22` }}>
            <p style={{ fontSize: 10, fontFamily: 'var(--mono)', color: MODELS[aiResult.model]?.color, marginBottom: 10, letterSpacing: 1 }}>
              {MODELS[aiResult.model]?.name.toUpperCase()} · {TASKS.find(t => t.id === aiResult.task)?.label}
            </p>
            <p style={{ fontSize: 13, lineHeight: 1.8, color: 'rgba(255,255,255,.7)', whiteSpace: 'pre-wrap', fontFamily: 'var(--mono)', fontWeight: 300 }}>
              {aiResult.text}
            </p>
          </div>
        )}

        {/* Raw transcript */}
        {tx?.raw_text && (
          <div className="card" style={{ padding: 16 }}>
            <p style={{ fontSize: 10, fontFamily: 'var(--mono)', color: 'rgba(255,255,255,.18)', marginBottom: 10, letterSpacing: 1 }}>原始文字記錄</p>
            <p style={{ fontSize: 13, lineHeight: 1.75, color: 'rgba(255,255,255,.4)', fontFamily: 'var(--mono)', fontWeight: 300 }}>
              {tx.raw_text}
            </p>
          </div>
        )}
      </div>

      {toast && <Toast message={toast.msg} type={toast.type} onDone={() => setToast(null)} />}
    </div>
  );
}
