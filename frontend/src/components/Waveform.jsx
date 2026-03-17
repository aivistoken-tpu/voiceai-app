import { useEffect, useRef } from 'react';

export function Waveform({ analyser, active, color = '#1D9E75', height = 64 }) {
  const cvs = useRef(null);
  const raf = useRef(null);

  useEffect(() => {
    const canvas = cvs.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.offsetWidth;
    const H = canvas.offsetHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    if (!analyser || !active) {
      ctx.clearRect(0, 0, W, H);
      ctx.beginPath();
      ctx.moveTo(0, H / 2);
      ctx.lineTo(W, H / 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.stroke();
      return;
    }

    const buf = new Uint8Array(analyser.frequencyBinCount);
    const draw = () => {
      raf.current = requestAnimationFrame(draw);
      analyser.getByteTimeDomainData(buf);
      ctx.clearRect(0, 0, W, H);
      ctx.shadowBlur = 8;
      ctx.shadowColor = color;
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = color;
      ctx.beginPath();
      const sw = W / buf.length;
      let x = 0;
      for (let i = 0; i < buf.length; i++) {
        const y = ((buf[i] / 128) * H) / 2;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        x += sw;
      }
      ctx.stroke();
    };
    draw();
    return () => cancelAnimationFrame(raf.current);
  }, [analyser, active, color]);

  return (
    <canvas
      ref={cvs}
      style={{ width: '100%', height, display: 'block', borderRadius: 10, background: '#0c0c0c' }}
    />
  );
}
