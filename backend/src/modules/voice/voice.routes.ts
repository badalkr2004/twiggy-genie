import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { requireUser } from '../../shared/auth.middleware.js';
import { AppError } from '../../shared/errors.js';
import { rateLimit } from '../../shared/rate-limit.js';

const sttLimiter = rateLimit({ name: 'voice-stt', max: 15, windowMs: 60_000 });
const ttsLimiter = rateLimit({ name: 'voice-tts', max: 20, windowMs: 60_000 });

const sttInput = z.object({
  audioBase64: z.string().min(10).max(5_500_000),
  mimeType: z.string().default('audio/webm'),
  languageCode: z.string().default('unknown'),
});

const ttsInput = z.object({
  text: z.string().min(1).max(500),
  languageCode: z.string().default('en-IN'),
});

function requireSarvamKey(): string {
  if (!env.SARVAM_API_KEY) {
    throw new AppError(503, 'Sarvam voice is not configured on this server');
  }
  return env.SARVAM_API_KEY;
}

export const voiceRoutes = Router()
  .get('/voice/config', requireUser, (_req, res) => {
    const enabled = Boolean(env.SARVAM_API_KEY);
    res.json({ enabled, provider: enabled ? 'sarvam' : 'browser' });
  })
  .post('/voice/stt', requireUser, sttLimiter, async (req, res) => {
    const apiKey = requireSarvamKey();
    const input = sttInput.parse(req.body);
    const buffer = Buffer.from(input.audioBase64, 'base64');
    const cleanMime = input.mimeType.split(';')[0] || 'audio/webm';
    const ext = cleanMime.includes('mp4')
      ? 'mp4'
      : cleanMime.includes('ogg')
        ? 'ogg'
        : cleanMime.includes('wav')
          ? 'wav'
          : 'webm';

    const form = new FormData();
    form.append('file', new Blob([buffer], { type: cleanMime }), `speech.${ext}`);
    form.append('model', env.SARVAM_STT_MODEL);
    if (input.languageCode && input.languageCode !== 'unknown') {
      form.append('language_code', input.languageCode);
    }

    const response = await fetch('https://api.sarvam.ai/speech-to-text', {
      method: 'POST',
      headers: { 'api-subscription-key': apiKey },
      body: form,
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.error('Sarvam STT error:', response.status, errText.slice(0, 200));
      throw new AppError(502, `Voice transcription failed (${response.status})`);
    }

    const data = (await response.json()) as {
      transcript?: string;
      language_code?: string;
    };
    res.json({
      transcript: (data.transcript ?? '').trim(),
      languageCode: data.language_code ?? null,
    });
  })
  .post('/voice/tts', requireUser, ttsLimiter, async (req, res) => {
    const apiKey = requireSarvamKey();
    const input = ttsInput.parse(req.body);

    const response = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify({
        inputs: [input.text],
        target_language_code: input.languageCode,
        speaker: env.SARVAM_TTS_SPEAKER,
        model: env.SARVAM_TTS_MODEL,
        pace: 1.05,
        enable_preprocessing: true,
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      console.error('Sarvam TTS error:', response.status, errText.slice(0, 200));
      throw new AppError(502, `Voice synthesis failed (${response.status})`);
    }

    const data = (await response.json()) as { audios?: string[] };
    const audioBase64 = data.audios?.[0];
    if (!audioBase64) throw new AppError(502, 'Empty audio returned from Sarvam');
    res.json({ audioBase64, contentType: 'audio/wav' });
  });
