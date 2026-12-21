const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const CHROMIUM_FULL_VERSION = '143.0.3650.75';
const SEC_MS_GEC_VERSION = `1-${CHROMIUM_FULL_VERSION}`;
const WIN_EPOCH = 11644473600;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

async function generateSecMsGec() {
  let ticks = Math.floor(Date.now() / 1000) + WIN_EPOCH;
  ticks -= ticks % 300;
  const str = `${ticks}0000000${TRUSTED_CLIENT_TOKEN}`;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

function escapeXml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function randomHex32() {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function synthesizeEdge(text, voice = 'ar-EG-SalmaNeural', rate = '+5%') {
  const secMsGec = await generateSecMsGec();
  const connId = randomHex32();
  const wsUrl =
    `https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1` +
    `?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}` +
    `&Sec-MS-GEC=${secMsGec}` +
    `&Sec-MS-GEC-Version=${SEC_MS_GEC_VERSION}` +
    `&ConnectionId=${connId}`;

  const muid = randomHex32().toUpperCase();
  const resp = await fetch(wsUrl, {
    headers: {
      Upgrade: 'websocket',
      Pragma: 'no-cache',
      'Cache-Control': 'no-cache',
      Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
      'Accept-Encoding': 'gzip, deflate, br, zstd',
      'Accept-Language': 'en-US,en;q=0.9',
      Cookie: `muid=${muid};`,
      'User-Agent': `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROMIUM_FULL_VERSION} Safari/537.36 Edg/${CHROMIUM_FULL_VERSION}`,
    },
  });

  const ws = resp.webSocket;
  if (!ws) {
    throw new Error(`Edge WebSocket upgrade failed: HTTP ${resp.status}`);
  }
  ws.accept();

  const voiceLang = voice.split('-').slice(0, 2).join('-') || 'ar-EG';
  const chunks = [];
  let totalLen = 0;

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      try {
        ws.close();
      } catch {}
      reject(new Error('TTS timeout'));
    }, 12000);

    ws.addEventListener('message', (ev) => {
      if (typeof ev.data === 'string') {
        if (ev.data.includes('Path:turn.end')) {
          clearTimeout(timer);
          try {
            ws.close();
          } catch {}
          resolve();
        }
      } else if (ev.data instanceof ArrayBuffer) {
        const bytes = new Uint8Array(ev.data);
        if (bytes.length > 2) {
          const headerLen = (bytes[0] << 8) | bytes[1];
          const start = 2 + headerLen;
          if (start < bytes.length) {
            const audio = bytes.subarray(start);
            chunks.push(audio);
            totalLen += audio.length;
          }
        }
      }
    });

    ws.addEventListener('error', () => {
      clearTimeout(timer);
      reject(new Error('Edge WS error'));
    });

    ws.addEventListener('close', () => {
      clearTimeout(timer);
      resolve();
    });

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
      `<voice name='${voice}'><prosody rate='${rate}'>${escapeXml(text)}</prosody></voice></speak>`;
    ws.send(
      `X-RequestId:${reqId}\r\n` +
        `Content-Type:application/ssml+xml\r\n` +
        `X-Timestamp:${ts}\r\n` +
        `Path:ssml\r\n\r\n` +
        ssml
    );
  });

  if (totalLen === 0) throw new Error('Empty audio returned');
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }
  return merged;
}

const SILMA_BASE = 'https://silma-ai-silma-tts-v1-demo.hf.space';
let cachedSilmaDefaults = null;
let cachedSilmaAt = 0;

async function getSilmaDefaults() {
  if (cachedSilmaDefaults && Date.now() - cachedSilmaAt < 30 * 60 * 1000) {
    return cachedSilmaDefaults;
  }
  const res = await fetch(`${SILMA_BASE}/gradio_api/info`);
  if (!res.ok) throw new Error(`SILMA info HTTP ${res.status}`);
  const info = await res.json();
  const params = info?.named_endpoints?.['/do_inference']?.parameters;
  if (!params || params.length < 2) throw new Error('SILMA params missing');
  cachedSilmaDefaults = {
    refAudio: params[0].parameter_default,
    refText: params[1].parameter_default,
  };
  cachedSilmaAt = Date.now();
  return cachedSilmaDefaults;
}

async function synthesizeSilmaTts(text, hfToken = '') {
  const { refAudio, refText } = await getSilmaDefaults();
  const headers = { 'Content-Type': 'application/json' };
  if (hfToken) headers.Authorization = `Bearer ${hfToken}`;

  const callRes = await fetch(`${SILMA_BASE}/gradio_api/call/do_inference`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ data: [refAudio, refText, text] }),
  });
  if (!callRes.ok) throw new Error(`SILMA call HTTP ${callRes.status}`);
  const { event_id: eventId } = await callRes.json();
  if (!eventId) throw new Error('SILMA event_id missing');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9500);
  try {
    const evHeaders = hfToken ? { Authorization: `Bearer ${hfToken}` } : {};
    const evRes = await fetch(`${SILMA_BASE}/gradio_api/call/do_inference/${eventId}`, {
      headers: evHeaders,
      signal: controller.signal,
    });
    if (!evRes.ok) throw new Error(`SILMA sse HTTP ${evRes.status}`);
    const sse = await evRes.text();
    if (sse.includes('event: error')) throw new Error('SILMA quota or inference error');
    const lines = sse.split(/\r?\n/);
    let dataLine = null;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('event: complete') && lines[i + 1]?.startsWith('data:')) {
        dataLine = lines[i + 1].slice(5).trim();
        break;
      }
      if (lines[i].startsWith('data:')) {
        dataLine = lines[i].slice(5).trim();
      }
    }
    if (!dataLine) throw new Error('SILMA no data in SSE');
    const parsed = JSON.parse(dataLine);
    const fileUrl = parsed?.[0]?.url;
    if (!fileUrl) throw new Error('SILMA no audio URL');

    const audioRes = await fetch(fileUrl, { headers: evHeaders, signal: controller.signal });
    if (!audioRes.ok) throw new Error(`SILMA file HTTP ${audioRes.status}`);
    const bytes = new Uint8Array(await audioRes.arrayBuffer());
    if (bytes.length < 100) throw new Error('SILMA empty audio');
    return bytes;
  } finally {
    clearTimeout(timer);
  }
}

function splitForGoogleTts(text, maxLen = 170) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!؟?\n،,])\s+/).filter(Boolean);
  const out = [];
  let cur = '';
  for (const s of sentences) {
    if (!cur) {
      if (s.length <= maxLen) cur = s;
      else {
        for (let i = 0; i < s.length; i += maxLen) out.push(s.slice(i, i + maxLen));
      }
    } else if ((cur + ' ' + s).length <= maxLen) {
      cur = `${cur} ${s}`;
    } else {
      out.push(cur);
      cur = s.length <= maxLen ? s : s.slice(0, maxLen);
    }
  }
  if (cur) out.push(cur);
  return out;
}

async function synthesizeGoogleTts(text, lang = 'ar') {
  const tl = String(lang || 'ar').split('-')[0].toLowerCase();
  const parts = splitForGoogleTts(text, 170);
  if (parts.length === 0) throw new Error('Empty text');

  const buffers = [];
  let totalLen = 0;
  for (const part of parts) {
    const url =
      `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(part)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
        Referer: 'https://translate.google.com/',
      },
    });
    if (!res.ok) throw new Error(`Google TTS HTTP ${res.status}`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    buffers.push(bytes);
    totalLen += bytes.length;
  }

  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const b of buffers) {
    merged.set(b, offset);
    offset += b.length;
  }
  return merged;
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    try {
      let text = '';
      let voice = 'ar-EG-SalmaNeural';
      let rate = '+5%';
      let lang = 'ar';
      if (request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        text = String(body.text || '').trim();
        if (body.voice) voice = String(body.voice).trim();
        if (body.rate) rate = String(body.rate).trim();
        if (body.lang) lang = String(body.lang).trim();
      } else {
        const u = new URL(request.url);
        text = String(u.searchParams.get('text') || '').trim();
        if (u.searchParams.get('voice')) voice = String(u.searchParams.get('voice')).trim();
        if (u.searchParams.get('rate')) rate = String(u.searchParams.get('rate')).trim();
        if (u.searchParams.get('lang')) lang = String(u.searchParams.get('lang')).trim();
      }
      if (!text) {
        return new Response(JSON.stringify({ ok: true, service: 'nabd-tts' }), {
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }
      if (text.length > 2000) text = text.slice(0, 2000);

      let audioBytes = null;
      let contentType = 'audio/mpeg';
      let engine = 'google-tts';
      const uObj = new URL(request.url);
      const forceEngine = uObj.searchParams.get('engine');

      if (forceEngine === 'silma') {
        try {
          audioBytes = await synthesizeSilmaTts(text, env?.HF_TOKEN || '');
          contentType = 'audio/wav';
          engine = 'silma-tts-v1';
        } catch {
          audioBytes = await synthesizeGoogleTts(text, lang || voice.split('-')[0] || 'ar');
          contentType = 'audio/mpeg';
          engine = 'google-tts-fallback';
        }
      } else {
        // Default: ultra-fast sub-second speech delivery
        audioBytes = await synthesizeGoogleTts(text, lang || voice.split('-')[0] || 'ar');
        contentType = 'audio/mpeg';
        engine = 'google-tts-fast';
      }

      return new Response(audioBytes, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': contentType,
          'X-TTS-Engine': engine,
          'Cache-Control': 'public, max-age=3600',
        },
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: String(err?.message || err) }), {
        status: 502,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }
  },
};
