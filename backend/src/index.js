import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { recordingsRouter } from './routes/recordings.js';
import { transcribeRouter } from './routes/transcribe.js';
import { memoryRouter } from './routes/memory.js';
import { creditsRouter } from './routes/credits.js';
import { authRouter } from './routes/auth.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 200 });
const transcribeLimiter = rateLimit({ windowMs: 60 * 1000, max: 10 });
app.use(limiter);

// Health check
app.get('/health', (_, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// Routes
app.use('/api/auth', authRouter);
app.use('/api/recordings', recordingsRouter);
app.use('/api/transcribe', transcribeLimiter, transcribeRouter);
app.use('/api/memory', memoryRouter);
app.use('/api/credits', creditsRouter);

// Error handler
app.use((err, req, res, next) => {
  console.error('[Error]', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => console.log(`✅ VoiceAI backend running on port ${PORT}`));
