import { useState, useEffect, useRef, useCallback } from 'react';

export function useRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused]       = useState(false);
  const [duration, setDuration]       = useState(0);
  const [transcript, setTranscript]   = useState('');
  const [isFlipped, setIsFlipped]     = useState(false);
  const [analyser, setAnalyser]       = useState(null);
  const [audioBlob, setAudioBlob]     = useState(null);
  const [error, setError]             = useState(null);

  const mrRef     = useRef(null);
  const actxRef   = useRef(null);
  const srRef     = useRef(null);
  const chunksRef = useRef([]);
  const timerRef  = useRef(null);
  const tapRef    = useRef({ n: 0, timer: null });
  const resolveRef = useRef(null);

  // Timer
  useEffect(() => {
    if (isRecording && !isPaused) {
      timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);
    } else clearInterval(timerRef.current);
    return () => clearInterval(timerRef.current);
  }, [isRecording, isPaused]);

  // Device orientation (flip detection)
  useEffect(() => {
    const handler = (e) => {
      const faceDown = Math.abs(e.beta) > 150 || (Math.abs(e.gamma) > 75 && Math.abs(e.beta) > 60);
      setIsFlipped(faceDown);
    };
    window.addEventListener('deviceorientation', handler, true);
    return () => window.removeEventListener('deviceorientation', handler, true);
  }, []);

  const start = useCallback(() => {
    return new Promise((resolve, reject) => {
      resolveRef.current = { resolve, reject };

      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 44100 } })
        .then(stream => {
          const actx = new (window.AudioContext || window.webkitAudioContext)();
          const an = actx.createAnalyser(); an.fftSize = 1024;
          actx.createMediaStreamSource(stream).connect(an);
          actxRef.current = actx; chunksRef.current = [];
          setAnalyser(an);

          const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
          const mr = new MediaRecorder(stream, { mimeType: mime });
          mr.ondataavailable = e => e.data.size > 0 && chunksRef.current.push(e.data);
          mr.onstop = () => {
            const blob = new Blob(chunksRef.current, { type: mime });
            setAudioBlob(blob);
            stream.getTracks().forEach(t => t.stop());
            actx.close();
            setAnalyser(null);
            if (resolveRef.current) { resolveRef.current.resolve(blob); resolveRef.current = null; }
          };
          mr.start(200); mrRef.current = mr;

          // Speech recognition
          const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
          if (SR) {
            const sr = new SR();
            sr.continuous = true; sr.interimResults = true; sr.lang = 'zh-HK';
            sr.onresult = e => {
              let t = '';
              for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript + ' ';
              setTranscript(t.trim());
            };
            sr.onerror = () => {};
            sr.start(); srRef.current = sr;
          }

          setIsRecording(true); setIsPaused(false); setDuration(0); setTranscript(''); setAudioBlob(null); setError(null);
        })
        .catch(err => { setError(err.message); reject(err); });
    });
  }, []);

  const pause = useCallback(() => {
    if (!mrRef.current) return;
    if (mrRef.current.state === 'recording') {
      mrRef.current.pause(); srRef.current?.stop(); setPaused(true);
    } else if (mrRef.current.state === 'paused') {
      mrRef.current.resume(); try { srRef.current?.start(); } catch {}; setIsPaused(false);
    }
  }, []);

  const stop = useCallback(() => {
    if (mrRef.current && mrRef.current.state !== 'inactive') mrRef.current.stop();
    srRef.current?.stop();
    setIsRecording(false); setIsPaused(false);
  }, []);

  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return { isRecording, isPaused, duration, durationFmt: fmt(duration), transcript, isFlipped, analyser, audioBlob, error, start, pause, stop };
}
