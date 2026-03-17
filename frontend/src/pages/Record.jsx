import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useRecorder } from '../hooks/useRecorder.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { Waveform } from '../components/Waveform.jsx';
import { Spinner, Toast, MODELS } from '../components/UI.jsx';
import { api } from '../lib/api.js';

export default function RecordPage() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const modelId = params.get('model') || 'claude';
  const model = MODELS[modelId];

  const { isRecording, isPaused, duration, durationFmt, transcript, isFlipped, analyser, audioBlob, error, start, pause, stop } = useRecorder();
  const { refreshProfile } = useAuth();

  const [txType, setTxType]   = useState('instant'); // instant | scheduled
  const [uploading, setUploading] = useState(false);
  const [toast, setToast]     = useState(null);
  const hasStarted = useRef(false);

  // Auto-start on mount
  useEffect(() => {
    if (!hasStarted.current) {
      hasStarted.current = true;
      start().catch(err => {
        setToast({ msg: '需要麥克風權限：' + err.message, type: 'error' });
        setTimeout(() => nav('/'), 2000);
      });
    }
  }, []);

  // When blob is ready after stop(), auto-upload
  useEffect(() => {
    if (audioBlob && !uploading) handleSave(audioBlob);
  }, [audioBlob]);

  async function handleStop() {
    stop();
    // blob will arrive via useEffect above
  }

  async function handleSave(blob) {
    setUploading(true);
    try {
      const title = `會議 · ${new Date().toLocaleString('zh-HK', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
      const { recording } = await api.uploadRecording(blob, { title, duration, transcription_type: txType });

      // Trigger transcription
      const txResult = await api.transcribe(recording.id, txType);
      await refreshProfile();

      if (txType === 'scheduled') {
        setToast({ msg: '已排程！8小時後完成轉錄', type: 'success' });
        setTimeout(() => nav('/library'), 1200);
      } else {
        nav(`/detail/${recording.id}`);
      }
    } catch (e) {
      setToast({ msg: e.message, type: 'error' });
      setUploading(false);
    }
  }

  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  // ── Ambient mode (phone flipped) ────────────────────────────────────────
  if (isFlipped && isRecording) {
    return (
      <div style={{ background: '#000', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#EF4444', animation: 'blink 1.4s ease-in-out infinite' }} />
        <span style={{ fontFamily: 'var(--mono)', fontSize: 14, color: '#181818', letterSpacing: 6 }}>{durationFmt}</span>
      </div>
    );
  }

  // ── Upload overlay ───────────────────────────────────────────────────────
  if (uploading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, background: 'var(--bg)' }}>
        <Spinner size={32} color="var(--teal)" />
        <p style={{ fontFamily: 'var(--mono)', color: 'rgba(255,255,255,.4)', fontSize: 13 }}>
          {txType === 'instant' ? '上傳並轉錄中…' : '上傳中…'}
        </p>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'calc(var(--safe-top) + 8px) 22px 12px' }}>
        <button onClick={() => { stop(); nav('/'); }} style={{ background: 'none', color: 'rgba(255,255,255,.4)', fontSize: 13, fontFamily: 'var(--mono)' }}>
          取消
        </button>
        <span style={{
          fontSize: 13, fontWeight: 700, letterSpacing: .5,
          color: isPaused ? 'rgba(255,255,255,.3)' : '#F0F0F0',
          transition: 'color .3s'
        }}>
          {uploading ? '儲存中…' : isPaused ? '已暫停' : '錄音中'}
        </span>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'rgba(255,255,255,.3)' }}>
          {durationFmt}
        </span>
      </div>

      <div style={{ flex: 1, padding: '8px 22px 100px', display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Ripple indicator */}
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 12 }}>
          <div style={{ position: 'relative', width: 90, height: 90, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {!isPaused && isRecording && (
              <>
                <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '1px solid rgba(239,68,68,.22)', animation: 'ripple 2.2s ease-out infinite' }} />
                <div style={{ position: 'absolute', inset: 10, borderRadius: '50%', border: '1px solid rgba(239,68,68,.12)', animation: 'ripple 2.2s ease-out infinite .6s' }} />
              </>
            )}
            <div style={{
              width: 14, height: 14, borderRadius: '50%',
              background: isPaused ? '#333' : '#EF4444',
              animation: isPaused ? 'none' : 'pulse 2s ease-in-out infinite',
              transition: 'background .3s'
            }} />
          </div>
        </div>

        {/* Waveform */}
        <Waveform analyser={analyser} active={isRecording && !isPaused} color={model.color} height={68} />

        {/* Big timer */}
        <div style={{ textAlign: 'center' }}>
          <span style={{
            fontFamily: 'var(--mono)', fontSize: 56, fontWeight: 300, letterSpacing: 6,
            color: isPaused ? 'rgba(255,255,255,.15)' : 'rgba(255,255,255,.85)',
            transition: 'color .3s'
          }}>{durationFmt}</span>
        </div>

        {/* Live transcript */}
        <div className="card" style={{ padding: 16, flex: 1, minHeight: 80, maxHeight: 180, overflowY: 'auto' }}>
          <p className="hint" style={{ marginBottom: 8, letterSpacing: 1 }}>即時字幕</p>
          <p style={{ fontSize: 14, lineHeight: 1.75, color: 'rgba(255,255,255,.45)', fontFamily: 'var(--mono)', fontWeight: 300 }}>
            {transcript || <span style={{ animation: 'blink 2s infinite', opacity: .3 }}>聆聽中…</span>}
          </p>
        </div>

        {/* Transcription type selector */}
        <div style={{ display: 'flex', gap: 8 }}>
          {[
            { id: 'instant',   label: '⚡ 即時轉錄', cost: '10 pts' },
            { id: 'scheduled', label: '🕐 8小時後',  cost: '3 pts'  },
          ].map(opt => (
            <button key={opt.id} onClick={() => setTxType(opt.id)} style={{
              flex: 1, padding: '10px 8px', borderRadius: 12,
              border: `1px solid ${txType === opt.id ? model.color + '88' : 'rgba(255,255,255,.08)'}`,
              background: txType === opt.id ? model.color + '14' : '#0f0f0f',
              color: txType === opt.id ? model.color : 'rgba(255,255,255,.4)',
              fontSize: 12, fontFamily: 'var(--font)', fontWeight: txType === opt.id ? 600 : 400,
              transition: 'all .18s'
            }}>
              <div>{opt.label}</div>
              <div style={{ fontSize: 11, fontFamily: 'var(--mono)', marginTop: 2, opacity: .7 }}>{opt.cost}</div>
            </button>
          ))}
        </div>

        {/* Controls */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={pause} style={{
            flex: 1, padding: 15, borderRadius: 13,
            background: '#111', border: '1px solid rgba(255,255,255,.09)',
            color: 'rgba(255,255,255,.65)', fontSize: 14, fontWeight: 600
          }}>
            {isPaused ? '▶ 繼續' : '⏸ 暫停'}
          </button>
          <button onClick={handleStop} style={{
            flex: 1, padding: 15, borderRadius: 13,
            background: '#EF4444', border: 'none',
            color: '#fff', fontSize: 14, fontWeight: 700
          }}>
            ⏹ 停止並儲存
          </button>
        </div>

        <p className="hint" style={{ textAlign: 'center' }}>翻轉手機 → 環境模式</p>
      </div>

      {error && <Toast message={error} type="error" onDone={() => {}} />}
      {toast && <Toast message={toast.msg} type={toast.type} onDone={() => setToast(null)} />}
    </div>
  );
}
