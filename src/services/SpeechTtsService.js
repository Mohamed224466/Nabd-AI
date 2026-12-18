import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { synthesizeGeminiSpeech } from './AiAssistantService';

const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const CHROMIUM_FULL_VERSION = '130.0.2849.68';
const SEC_MS_GEC_VERSION = `1-${CHROMIUM_FULL_VERSION}`;
const WIN_EPOCH = 11644473600;

const EDGE_VOICES_BY_DIALECT = {
  egyptian: 'ar-EG-SalmaNeural',
  gulf: 'ar-SA-ZariyahNeural',
  levantine: 'ar-SY-AmanyNeural',
  msa: 'ar-EG-ShakirNeural',
};

const EDGE_VOICES_BY_LANG = {
  en: 'en-US-AvaNeural',
  fr: 'fr-FR-DeniseNeural',
  de: 'de-DE-KatjaNeural',
  tr: 'tr-TR-EmelNeural',
  zh: 'zh-CN-XiaoxiaoNeural',
  ru: 'ru-RU-SvetlanaNeural',
  es: 'es-ES-ElviraNeural',
  it: 'it-IT-ElsaNeural',
  hi: 'hi-IN-SwaraNeural',
};

/** Minimal pure-JS SHA-256 (ASCII input -> uppercase hex) for Sec-MS-GEC token. */
function sha256AsciiHex(ascii) {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];

  const msgLen = ascii.length;
  const bitLen = msgLen * 8;
  const totalBytes = Math.ceil((msgLen + 9) / 64) * 64;
  const bytes = new Uint8Array(totalBytes);
  for (let i = 0; i < msgLen; i++) bytes[i] = ascii.charCodeAt(i) & 0xff;
  bytes[msgLen] = 0x80;
  const view = new DataView(bytes.buffer);
  view.setUint32(totalBytes - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(totalBytes - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < totalBytes; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return H.map((v) => v.toString(16).padStart(8, '0')).join('').toUpperCase();
}

function generateSecMsGec() {
  let ticks = Math.floor(Date.now() / 1000) + WIN_EPOCH;
  ticks -= ticks % 300;
  // 100-nanosecond intervals = ticks * 10,000,000 (safe string concat avoids float drift)
  const ticks100ns = `${ticks}0000000`;
  return sha256AsciiHex(`${ticks100ns}${TRUSTED_CLIENT_TOKEN}`);
}

function randomHex32() {
  let out = '';
  for (let i = 0; i < 32; i++) {
    out += Math.floor(Math.random() * 16).toString(16);
  }
  return out;
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function resolveEdgeVoice(dialect = 'egyptian', lang = 'ar') {
  if (lang && lang !== 'ar' && EDGE_VOICES_BY_LANG[lang]) {
    return EDGE_VOICES_BY_LANG[lang];
  }
  return EDGE_VOICES_BY_DIALECT[dialect] || 'ar-EG-SalmaNeural';
}

/**
 * Split a long assistant reply into natural speech chunks:
 * - First chunk is short (~115 chars) so audio starts speaking immediately.
 * - Subsequent chunks (~240 chars) are prefetched while previous audio plays.
 */
export function splitIntoSpeechChunks(text) {
  const clean = String(text || '')
    .replace(/[*_`#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return [];

  const rawSentences = clean
    .split(/(?<=[.!؟?\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks = [];
  let current = '';

  const pushCurrent = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      current = '';
    }
  };

  for (const sentence of rawSentences) {
    const limit = chunks.length === 0 ? 115 : 240;
    if (!current) {
      if (sentence.length <= limit) {
        current = sentence;
      } else {
        // Split very long sentence gently on Arabic/English commas or spaces
        const parts = sentence.split(/(?<=[،,])\s+/);
        for (const part of parts) {
          const lim = chunks.length === 0 ? 115 : 240;
          if ((current + ' ' + part).trim().length <= lim) {
            current = (current + ' ' + part).trim();
          } else {
            pushCurrent();
            current = part.trim();
          }
        }
      }
    } else if ((current + ' ' + sentence).length <= limit) {
      current = `${current} ${sentence}`;
    } else {
      pushCurrent();
      current = sentence;
    }
  }
  pushCurrent();
  return chunks;
}

/**
 * Fast, free Microsoft Edge Neural TTS (native React Native WebSocket with Origin/UA headers).
 * Returns local MP3 file URI in cache or null if unavailable.
 */
export async function synthesizeEdgeNeuralSpeech(text, { dialect = 'egyptian', lang = 'ar' } = {}) {
  if (Platform.OS === 'web') return null; // Browser WebSocket forbids custom Origin header
  const cleaned = String(text || '').trim();
  if (!cleaned) return null;

  const voice = resolveEdgeVoice(dialect, lang);
  const voiceLang = voice.split('-').slice(0, 2).join('-');
  const secMsGec = generateSecMsGec();
  const connId = randomHex32();
  const url =
    `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1` +
    `?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}` +
    `&Sec-MS-GEC=${secMsGec}` +
    `&Sec-MS-GEC-Version=${SEC_MS_GEC_VERSION}` +
    `&ConnectionId=${connId}`;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        ws?.close();
      } catch {
        // ignore
      }
      resolve(val);
    };

    const timer = setTimeout(() => finish(null), 6500);
    const parts = [];
    let totalLen = 0;

    let ws;
    try {
      ws = new WebSocket(url, null, {
        headers: {
          Pragma: 'no-cache',
          'Cache-Control': 'no-cache',
          Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
          'User-Agent': `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROMIUM_FULL_VERSION} Safari/537.36 Edg/${CHROMIUM_FULL_VERSION}`,
        },
      });
      ws.binaryType = 'arraybuffer';
    } catch {
      finish(null);
      return;
    }

    ws.onopen = () => {
      try {
        const ts = new Date().toString();
        ws.send(
          `X-Timestamp:${ts}\r\n` +
            `Content-Type:application/json; charset=utf-8\r\n` +
            `Path:speech.config\r\n\r\n` +
            JSON.stringify({
              context: {
                synthesis: {
                  audio: {
                    metadataoptions: {
                      sentenceBoundaryEnabled: 'false',
                      wordBoundaryEnabled: 'false',
                    },
                    outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
                  },
                },
              },
            })
        );

        const reqId = randomHex32();
        const ssml =
          `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${voiceLang}'>` +
          `<voice name='${voice}'><prosody rate='+6%'>${escapeXml(cleaned)}</prosody></voice></speak>`;
        ws.send(
          `X-RequestId:${reqId}\r\n` +
            `Content-Type:application/ssml+xml\r\n` +
            `X-Timestamp:${ts}\r\n` +
            `Path:ssml\r\n\r\n` +
            ssml
        );
      } catch {
        finish(null);
      }
    };

    ws.onmessage = (ev) => {
      if (typeof ev.data === 'string') {
        if (ev.data.includes('Path:turn.end')) {
          if (totalLen === 0) {
            finish(null);
            return;
          }
          try {
            const merged = new Uint8Array(totalLen);
            let offset = 0;
            for (const p of parts) {
              merged.set(p, offset);
              offset += p.length;
            }
            const outFile = new File(Paths.cache, `nabd_edge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.mp3`);
            outFile.write(merged);
            finish(outFile.uri);
          } catch {
            finish(null);
          }
        }
      } else if (ev.data instanceof ArrayBuffer) {
        const bytes = new Uint8Array(ev.data);
        if (bytes.length > 2) {
          const headerLen = (bytes[0] << 8) | bytes[1];
          const audioStart = 2 + headerLen;
          if (audioStart < bytes.length) {
            const slice = bytes.subarray(audioStart);
            parts.push(slice);
            totalLen += slice.length;
          }
        }
      }
    };

    ws.onerror = () => finish(null);
    ws.onclose = () => {
      if (!settled) finish(null);
    };
  });
}

const CLOUDFLARE_TTS_URL = 'https://nabd-tts.mo6988676.workers.dev';

/**
 * Fast, free TTS via our Cloudflare Worker (`nabd-tts.mo6988676.workers.dev`).
 * Works seamlessly on Web (with CORS) and native Android without API keys or 3-RPM limits.
 */
export async function synthesizeCloudflareTts(text, { dialect = 'egyptian', lang = 'ar' } = {}) {
  const cleaned = String(text || '').trim();
  if (!cleaned) return null;

  const voice = resolveEdgeVoice(dialect, lang);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(CLOUDFLARE_TTS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ text: cleaned, voice, lang: lang || 'ar' }),
    });
    if (!res.ok) return null;

    if (Platform.OS === 'web') {
      const blob = await res.blob();
      if (!blob || blob.size === 0) return null;
      return URL.createObjectURL(blob);
    }

    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length === 0) return null;
    const outFile = new File(
      Paths.cache,
      `nabd_cf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.mp3`
    );
    outFile.write(bytes);
    return outFile.uri;
  } catch (error) {
    console.warn('[SpeechTtsService] Cloudflare TTS failed', error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Synthesize one speech chunk using:
 * 1) Direct Microsoft Edge Neural TTS on native Android (from user's own IP)
 * 2) Our fast free Cloudflare Worker TTS (`nabd-tts.mo6988676.workers.dev`) on Web & Android
 * 3) Gemini 2.5 Flash Neural TTS as backup (NO robotic system voice!)
 * Returns `{ uri, engine, error }`.
 */
export async function synthesizeNeuralChunk(text, { dialect = 'egyptian', lang = 'ar' } = {}) {
  const edgeUri = await synthesizeEdgeNeuralSpeech(text, { dialect, lang });
  if (edgeUri) return { uri: edgeUri, engine: 'edge', error: null };

  const cfUri = await synthesizeCloudflareTts(text, { dialect, lang });
  if (cfUri) return { uri: cfUri, engine: 'cloudflare', error: null };

  const gem = await synthesizeGeminiSpeech(text);
  return { uri: gem?.uri || null, engine: 'gemini', error: gem?.error || null };
}

export default {
  splitIntoSpeechChunks,
  synthesizeEdgeNeuralSpeech,
  synthesizeNeuralChunk,
};
