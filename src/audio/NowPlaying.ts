export interface Song { artist: string; title: string }
type Look = (stop: AbortSignal) => Promise<{ song: Song | null; /** Seconds until it's worth asking again. */ next?: number }>;

/** BOX Radio puts its titles on its own site, under a number for each station: https://boxradio.net */
const BOX: Record<string, string> = {
  japancitypop: '54443fd4-1d60-48c1-970f-7b40c145113d', jpopradio: '8df5c921-b572-4e76-a9b0-49512582e3d4', lofiradio: '70a198a4-c4eb-4f17-82c9-db07cd0361af', chillwave: '1ae42584-729c-4f36-9f8f-f0be92a95bff',
  dreamscapes: '1adcf738-31dd-4210-8607-1de53c26d57d', radiojazz: '8bd4301d-4b07-4337-ad5c-fd47bebd2013', classicalradio: '936a25c8-a12f-4f6b-a53f-6131ab8036a9', gameradio: '51a50466-49b7-444c-9a4a-4caf0a1aff64',
  weebanimeradio: '564db8c5-5143-4d73-8112-b1fe6bea14cc', kpopradio: '052adfd8-b02b-404f-98c9-4cbf4775f231', popmusicradio: '70301b30-a7cc-4e4a-8f89-b35c8ad1bcfe', oldtimeradio: '1c89d7fa-14c2-4aea-8949-6632de6695bb',
  hitscountry: '4ea3cf1a-3d30-4eba-9ce0-294598fa9c0d', spiritrnb: 'd9f04811-577e-4c80-8004-f73bc8ff5659', reggaerepublic: 'b4345204-b955-46b2-ae7d-7af077a81d83', radio6hiphop: 'cf8999a0-b919-440c-95df-bab46db6b19c',
};
/** Seconds between looks, when the station doesn't say how long the song has left. And how many blanks before leaving it alone. */
const EVERY = 20, SOONEST = 8, LATEST = 45, GIVE_UP = 3;

const text = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 120) : '');
const song = (artist: unknown, title: unknown): Song | null => {
  const a = text(artist), t = text(title);
  // Some stations send a file's number, or a shrug
  return !t || /^[\da-f-]{30,}$/i.test(t) || /^(unknown|untitled|-)$/i.test(t) ? null : { artist: /^unknown/i.test(a) ? '' : a, title: t };
};
/** "Artist - Title", all in one. */
const split = (line: unknown) => { const s = text(line), i = s.indexOf(' - '); return i > 0 ? song(s.slice(0, i), s.slice(i + 3)) : song('', s); };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const read = async (url: string, stop: AbortSignal): Promise<any> => { const r = await fetch(url, { signal: stop }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };

/** Where a station says what it's playing. There's no one place: each kind of host has its own. */
function source(address: string): Look {
  const { hostname, origin, pathname } = new URL(address), [first = '', second = ''] = pathname.split('/').filter(Boolean);
  if (hostname === 'play.streamafrica.net' && BOX[first]) return async (stop) => { const d = await read(`https://boxradio.net/api/metadata/${BOX[first]}`, stop); return { song: song(d.artist, d.song), next: Number(d.remaining) + 3 }; };
  if (hostname.endsWith('stream.laut.fm')) return async (stop) => { const d = await read(`https://api.laut.fm/station/${encodeURIComponent(first)}/current_song`, stop); return { song: song(d.artist?.name, d.title) }; };
  if (first === 'listen' && second) return async (stop) => { const d = (await read(`${origin}/api/nowplaying/${encodeURIComponent(second)}`, stop)).now_playing; return { song: song(d.song.artist, d.song.title), next: Number(d.remaining) + 3 }; };
  return async (stop) => {
    const all = [(await read(`${origin}/status-json.xsl`, stop)).icestats.source].flat() as { listenurl?: string; title?: string; artist?: string }[];
    const mine = all.find((s) => { try { return new URL(s.listenurl ?? '').pathname === pathname; } catch { return false; } });
    if (!mine) throw new Error('not listed');
    return { song: mine.artist ? song(mine.artist, mine.title) : split(mine.title) };
  };
}

/** Keeps an eye on what a station is playing, for as long as somebody is listening. */
export class NowPlaying {
  song: Song | null = null;
  private url = '';
  private stop: AbortController | null = null;
  private feed: EventSource | null = null;
  private timer = 0;
  private blanks = 0;
  constructor(private onSong: (s: Song | null) => void) {}

  /** Call as often as you like. Empty when nobody is listening. */
  follow(url: string) {
    if (url === this.url) return;
    this.url = url; this.blanks = 0;
    this.stop?.abort(); this.feed?.close(); this.feed = null; clearTimeout(this.timer);
    if (!url) return;
    const { hostname, pathname } = new URL(url);
    // Zeno tells you, rather than having to be asked
    if (hostname === 'stream.zeno.fm') {
      this.feed = new EventSource(`https://api.zeno.fm/mounts/metadata/subscribe/${encodeURIComponent(pathname.slice(1))}`);
      this.feed.onmessage = (e) => { try { this.tell(split(JSON.parse(e.data as string).streamTitle)); } catch { /* the next will do */ } };
      return;
    }
    void this.look(source(url), (this.stop = new AbortController()).signal);
  }
  /** A different station: what the last one was playing no longer matters. */
  forget() { this.follow(''); this.song = null; }

  private async look(ask: Look, stop: AbortSignal) {
    let next: number | undefined;
    try { const got = await ask(stop); if (stop.aborted) return; this.tell(got.song); next = got.next; this.blanks = 0; } catch { if (stop.aborted || ++this.blanks >= GIVE_UP) return; }
    this.timer = window.setTimeout(() => void this.look(ask, stop), Math.max(SOONEST, Math.min(LATEST, next || EVERY)) * 1000);
  }
  private tell(s: Song | null) {
    if (s?.title === this.song?.title && s?.artist === this.song?.artist) return;
    this.song = s; this.onSong(s);
  }
}
