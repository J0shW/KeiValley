/**
 * Passes a radio station along with a note saying the game may handle the sound itself, which is
 * the only way an iPhone lets a page turn it down. Stations are asked for by their number in the
 * radio directory (www.radio-browser.info), never by address, so it can't be used to fetch anything else.
 */
const DIRECTORY = ['https://de1.api.radio-browser.info', 'https://all.api.radio-browser.info'];
const GAME = /^(https:\/\/j0shw\.github\.io|http:\/\/localhost(:\d+)?)$/;
const known = new Map();

async function where(id) {
  if (known.has(id)) return known.get(id);
  for (const server of DIRECTORY) {
    try {
      const r = await fetch(`${server}/json/stations/byuuid/${id}`, { headers: { 'user-agent': 'KeiTruckIsland/1.0' }, signal: AbortSignal.timeout(6000) });
      const url = r.ok && (await r.json())[0]?.url_resolved;
      if (url) { known.set(id, url); return url; }
    } catch { /* try the next */ }
  }
  return null;
}

export async function GET(request) {
  const origin = request.headers.get('origin') ?? '', id = new URL(request.url).searchParams.get('id') ?? '';
  if (!GAME.test(origin)) return new Response('For the game only', { status: 403 });
  const headers = { 'access-control-allow-origin': origin, vary: 'origin', 'cache-control': 'no-store' }, no = (status, text) => new Response(text, { status, headers });
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return no(400, 'Which station?');
  const url = await where(id);
  if (!url || !/^https?:/.test(url)) return no(404, 'No such station');
  // Hang up on the station as soon as the listener does, or it would carry on for nobody
  const stop = new AbortController(); request.signal?.addEventListener('abort', () => stop.abort());
  const slow = setTimeout(() => stop.abort(), 10000);
  let got;
  try { got = await fetch(url, { headers: { 'user-agent': 'KeiTruckIsland/1.0' }, signal: stop.signal }); } catch { return no(502, 'The station did not answer'); } finally { clearTimeout(slow); }
  const type = got.headers.get('content-type') ?? '';
  if (!got.ok || !got.body || !/^audio\/(mpeg|mp3)/i.test(type)) { stop.abort(); return no(got.ok ? 415 : 502, 'Not something it can pass on'); }
  const reader = got.body.getReader();
  return new Response(new ReadableStream({
    async pull(c) { try { const { value, done } = await reader.read(); if (done) c.close(); else c.enqueue(value); } catch { try { c.close(); } catch { /* already is */ } } },
    cancel() { stop.abort(); },
  }), { headers: { ...headers, 'content-type': 'audio/mpeg' } });
}
