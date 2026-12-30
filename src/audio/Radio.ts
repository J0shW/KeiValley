import { Stream } from './Stream';
import { NowPlaying, type Song } from './NowPlaying';

/** Real radio, from real places, over the internet. */
export interface Station { id: string; name: string; url: string; /** Where it is and what it plays. */ about: string; /** In the public directory, which likes to be told when somebody tunes in. */ listed?: boolean }
export type Reception = 'off' | 'tuning' | 'on' | 'tap' | 'lost';

/** The public directory of internet stations. Any of its servers will do: https://www.radio-browser.info */
const DIRECTORY = ['https://de1.api.radio-browser.info', 'https://all.api.radio-browser.info', 'https://fi1.api.radio-browser.info'];
/** Ways into it for anybody who doesn't know what they're after. */
export const KINDS: { label: string; ask: Record<string, string> }[] = [
  { label: 'Japan', ask: { countrycode: 'JP' } }, { label: 'City pop', ask: { tag: 'city pop' } }, { label: 'Lo-fi', ask: { tag: 'lofi' } }, { label: 'Jazz', ask: { tag: 'jazz' } }, { label: 'Soul', ask: { tag: 'soul' } },
  { label: 'Rock', ask: { tag: 'rock' } }, { label: 'Country', ask: { tag: 'country' } }, { label: 'Ambient', ask: { tag: 'ambient' } }, { label: 'Classical', ask: { tag: 'classical' } }, { label: 'Dance', ask: { tag: 'dance' } },
];
/** Stations that have asked not to be linked to, for what it costs them; and names not wanted in a cozy game. */
const SPARE = /(^|\.)somafm\.com$/, UNSUITABLE = /erotic|porn|xxx|\bsex/i;
/** Anything that says it plays more kinds than this is only saying so to be found. */
const TAGS = 9;
/** Your own music app plays, and the game keeps quiet for it. */
export const OWN = 'own';
/** Seconds to stay connected with the sound down, for when you hop out to drop off a box. And how long a station gets to answer. */
const HOLD = 40, PATIENCE = 14;
/** Seconds to wait for the name of a song before giving the station's name by itself. */
const NAMELESS = 4;
/** Seconds before each further try once a station has gone. */
const AGAIN = [1.5, 5, 12];
const KEY = 'kei-truck-island-radio', MOST = 12;

interface Kept { mine: Station[]; /** Being tried out from the search, and not kept yet. */ guest: Station | null; at: string; volume: number; keep: boolean }
interface Listing { stationuuid?: unknown; name?: unknown; url_resolved?: unknown; codec?: unknown; bitrate?: unknown; hls?: unknown; country?: unknown; tags?: unknown }
const text = (v: unknown, most: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, most) : '');
const host = (url: string) => { try { return new URL(url).hostname; } catch { return ''; } };
const usable = (s: unknown): s is Station => { const q = s as Station | null; return !!q && [q.id, q.name, q.url, q.about].every((v) => typeof v === 'string') && q.url.startsWith('https://'); };

/** Passes on stations that won't let the game handle their sound (see relay/), and how often to ring it again. */
const RELAY: string = import.meta.env.VITE_RELAY ?? '', TURN = Number(import.meta.env.VITE_RELAY_TURN ?? 240);

/**
 * The radio, when it's tuned to the outside world. It goes straight from the station to the speaker
 * rather than through the game's own mixer: most stations don't allow the other way, and it would be silent.
 * Except on iPhones, which won't turn that down for a page. There the game plays what it's allowed to itself (Stream).
 */
export class Radio {
  /** `at` is the station's id, or OWN, or empty for one of the island's own. */
  readonly kept: Kept = { mine: [], guest: null, at: '', volume: 1, keep: false };
  reception: Reception = 'off';
  /** What the last search turned up. */
  found: Station[] = [];
  search: 'idle' | 'busy' | 'none' | 'failed' = 'idle';
  onChange: () => void = () => {};
  /** Something worth saying aloud. */
  onNews: (text: string) => void = () => {};
  /** Something new is on, or a station that doesn't say what it's playing. */
  onAir: (station: Station, song: Song | null) => void = () => {};
  private playing = new NowPlaying((song) => { const s = this.station; if (!s) return; this.label(s); if (song) { this.told = s.id; this.onAir(s, song); } this.onChange(); });
  /** What's on now, if the station says. */
  get song() { return this.playing.song; }
  private el: HTMLAudioElement | null = null;
  private stream: Stream | null = null;
  /** Stations that won't be read directly, so they go by way of the relay. */
  private relayed = new Set<string>();
  /** Addresses that can only be played the ordinary way. */
  private barred = new Set<string>();
  /** The game's own mixer, once there is one. */
  mixer: () => AudioContext | null = () => null;
  private url = '';
  private idle = 0; private waited = 0; private retry = 0; private tries = 0;
  private asked = 0;
  private told = '';
  private sung = 0;

  constructor() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Kept>;
      if (Array.isArray(raw.mine)) this.kept.mine = raw.mine.filter(usable);
      if (typeof raw.volume === 'number') this.kept.volume = Math.max(0.1, Math.min(1, raw.volume));
      this.kept.keep = raw.keep === true;
      if (usable(raw.guest)) this.kept.guest = raw.guest;
      if (raw.at === OWN || this.kept.guest?.id === raw.at || this.kept.mine.some((s) => s.id === raw.at)) this.kept.at = raw.at!;
    } catch { /* starts with an empty dial */ }
    // Browsers only let sound start on a touch or a key. If one was refused, the next will do.
    for (const type of ['pointerup', 'keydown'] as const) addEventListener(type, () => { if (this.reception === 'tap') this.connect(); }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.drop(); });
    this.share();
  }
  private save() { try { localStorage.setItem(KEY, JSON.stringify(this.kept)); } catch { /* lasts until the page closes */ } }

  /** Tuned to somewhere outside the island. */
  get station() { const { mine, guest, at } = this.kept; return mine.find((s) => s.id === at) ?? (at && guest?.id === at ? guest : null); }
  get own() { return this.kept.at === OWN; }
  get outside() { return this.own || !!this.station; }
  has(s: Station) { return this.kept.mine.some((m) => m.id === s.id); }

  tune(to: Station | typeof OWN | null) {
    const s = to && to !== OWN ? to : null; this.hopes = null;
    this.kept.guest = s && !this.has(s) ? s : null;
    this.kept.at = to === OWN ? OWN : s?.id ?? '';
    this.drop(); this.playing.forget(); this.told = ''; this.save(); this.share();
    if (s) {
      this.connect(); // straight away, while the tap still counts
      if (s.listed) void fetch(`${DIRECTORY[0]}/json/url/${encodeURIComponent(s.id)}`).catch(() => {});
    }
    this.onChange();
  }
  keep(s: Station) { if (!this.has(s)) this.kept.mine.push(s); if (this.kept.guest?.id === s.id) this.kept.guest = null; this.save(); this.onChange(); }
  forget(s: Station) { if (this.kept.at === s.id) this.tune(null); this.kept.mine = this.kept.mine.filter((m) => m.id !== s.id); this.save(); this.onChange(); }
  set(k: Partial<Pick<Kept, 'volume' | 'keep'>>) { Object.assign(this.kept, k); this.save(); this.onChange(); }
  /** Whether what's on can be turned up and down from here. */
  get adjustable() { return !this.fixed || !this.station || !this.barred.has(this.station.url); }
  /** iPhones leave the loudness of a stream to the buttons on the side. */
  private get fixed() { return (this.stiff ??= this.test()); }
  private stiff: boolean | null = null;
  /** Setting it and looking won't do: an iPhone says yes, and puts it back a moment later. */
  private test() {
    if (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return true;
    try { return this.element().matches(':volume-locked'); } catch { return false; } // a browser that has never heard of it
  }
  /** For finding faults on a phone that can't be looked inside. */
  report(slider: number) {
    const s = this.station, m = this.stream?.measure(), ctx = this.mixer(), session = (navigator as { audioSession?: { type: string } }).audioSession;
    return [
      `iPhone: ${this.fixed ? 'yes' : 'no'}   Slider: ${Math.round(slider * 100)}%`,
      `Station: ${s ? s.name.slice(0, 26) : 'none'} (${this.reception})`,
      `Played by: ${this.stream ? (this.relayed.has(s?.url ?? '') ? 'game, by relay' : 'game') : this.url ? 'phone' : 'nothing'}${s && this.barred.has(s.url) ? ', refused' : ''}${s && !s.listed ? ', unlisted' : ''}`,
      m ? `Radio out: ${m.db} dB, gain ${m.gain.toFixed(3)}, ${m.ahead.toFixed(1)}s ready` : `Phone volume says: ${this.el?.volume ?? '-'}`,
      `Sound: ${ctx ? `${ctx.state} ${ctx.sampleRate}` : 'not started'}   Session: ${session?.type ?? 'none'}`,
    ].join('\n');
  }
  /** Whether the game is playing what's on itself, on a phone where that matters. */
  get direct() { return this.fixed && !!this.stream; }

  /** An address typed in by hand. Says what's wrong with it, if anything is. */
  address(raw: string): string | null {
    let url: URL;
    try { url = new URL(raw.trim()); } catch { return 'That does not look like an address.'; }
    if (/(^|\.)(spotify|youtube|youtu|music\.apple|soundcloud|deezer|tidal)\.(com|be)$/.test(url.hostname)) return 'That is a page, not a station. Play it in its own app, and pick "Your own music app" above.';
    if (url.protocol !== 'https:') return 'It has to begin with https. Browsers will not play the older kind here.';
    const s: Station = { id: url.href, name: url.hostname.replace(/^www\./, ''), url: url.href, about: 'Added by you' };
    this.keep(s); this.tune(s);
    return null;
  }

  async look(ask: Record<string, string>) {
    const turn = ++this.asked;
    this.search = 'busy'; this.found = []; this.onChange();
    const list = await this.ask(ask);
    if (turn !== this.asked) return;
    this.found = list ?? [];
    this.search = !list ? 'failed' : list.length ? 'idle' : 'none';
    this.onChange();
  }
  /** Null if nobody answers. */
  private async ask(ask: Record<string, string>): Promise<Station[] | null> {
    const q = new URLSearchParams({ ...ask, hidebroken: 'true', is_https: 'true', order: 'clickcount', reverse: 'true', limit: '100' });
    for (const server of DIRECTORY) {
      try {
        const stop = new AbortController(), clock = setTimeout(() => stop.abort(), 8000), r = await fetch(`${server}/json/stations/search?${q}`, { signal: stop.signal }).finally(() => clearTimeout(clock));
        const got: unknown = r.ok ? await r.json() : null;
        if (Array.isArray(got)) return this.sift(got as Listing[], 'tag' in ask);
      } catch { /* try the next */ }
    }
    return null;
  }

  // ---- what a new game starts on ----
  /** City pop, best bets first. Asked for early, since it has to be known by the tap that starts the game. */
  private ready: Promise<Station[]> | null = null;
  /** Still to be tried, until one of them plays or something else is picked. */
  private hopes: Station[] | null = null;
  prepare() { return (this.ready ??= this.ask({ tag: 'city pop' }).then((l) => { const says = (s: Station) => /city.?pop|シティ.?ポップ/i.test(s.name); return l ? [...l.filter(says), ...l.filter((s) => !says(s))] : []; })); }
  /** A new game: somebody has left it on city pop. Anything of your own that's already playing stays. */
  async fresh() {
    if (this.outside) return;
    const mark = (this.hopes = []), list = await this.prepare();
    if (this.hopes !== mark) return;
    this.hopes = [...list]; this.hope();
    if (!list.length) this.ready = null; // offline, so ask again another time
  }
  private hope() {
    const s = this.hopes?.shift();
    if (!s) { this.hopes = null; this.kept.at = ''; this.kept.guest = null; this.share(); this.drop(); this.save(); return; }
    this.kept.guest = this.has(s) ? null : s; this.kept.at = s.id; this.save();
    this.share(); this.drop(); this.playing.forget(); if (this.begun) this.connect(); this.onChange();
  }
  /** Only what this browser can play, and each station once. `kind`: by kind, so a station has to mean it. */
  private sift(list: Listing[], kind: boolean) {
    const el = this.element(), out: Station[] = [], seen = new Set<string>(), can = (type: string) => el.canPlayType(type) !== '';
    for (const l of list) {
      const id = text(l.stationuuid, 60), name = text(l.name, 60).replace(/^[\s#_.\-*|]+/, ''), url = text(l.url_resolved, 600), codec = text(l.codec, 12).toUpperCase();
      if (!id || !name || !url.startsWith('https://') || seen.has(name.toLowerCase()) || seen.has(url)) continue;
      if (SPARE.test(host(url)) || UNSUITABLE.test(name) || (kind && text(l.tags, 2000).split(',').length > TAGS)) continue;
      if (l.hls ? !can('application/vnd.apple.mpegurl') : codec.startsWith('AAC') ? !can('audio/aac') : codec === 'OGG' ? !can('audio/ogg') : false) continue;
      if (this.fixed && codec !== 'MP3') continue; // the only kind the game can play itself, and so turn down
      seen.add(name.toLowerCase()).add(url);
      const tags = text(l.tags, 200).split(',').map((t) => t.trim()).filter((t) => t && t.length < 18).slice(0, 3).join(', ');
      out.push({ id, name, url, about: [text(l.country, 40).replace(/^The /, ''), tags, typeof l.bitrate === 'number' && l.bitrate > 0 ? `${l.bitrate}k` : ''].filter(Boolean).join(' · '), listed: true });
      if (out.length >= MOST) break;
    }
    return out;
  }

  // ---- the set itself ----
  private element() {
    if (this.el) return this.el;
    const el = (this.el = new Audio()); el.preload = 'none';
    el.addEventListener('playing', () => { if (this.url) this.heard(); });
    el.addEventListener('waiting', () => { if (this.reception === 'on') { this.waited = 0; this.say('tuning'); } });
    for (const type of ['error', 'ended'] as const) el.addEventListener(type, () => { if (this.url) this.fail(); });
    return el;
  }
  private heard() { this.tries = 0; this.waited = 0; if (this.hopes) { this.hopes = null; this.keep(this.station!); } this.say('on'); }
  private say(r: Reception) {
    if (r === this.reception) return;
    this.reception = r; const s = this.station;
    if (s && r === 'lost') { this.told = ''; this.onNews(`Nothing but static on ${s.name}`); }
    this.onChange();
  }
  private connect() {
    const s = this.station; if (!s) return;
    const el = this.element(); this.url = s.url; this.waited = 0; this.retry = 0;
    this.stream?.stop(); this.stream = null;
    const ctx = this.fixed && !this.barred.has(s.url) ? this.mixer() : null;
    if (ctx) {
      el.load(); // this may be a tap, and the ordinary way could need its blessing in a moment
      this.say('tuning');
      const relay = this.relayed.has(s.url);
      const stream: Stream = (this.stream = new Stream(ctx, relay ? `${RELAY}?id=${encodeURIComponent(s.id)}` : s.url, (w) => {
        if (this.stream !== stream) return;
        if (w === 'on') this.heard();
        else if (w === 'waiting') { this.waited = 0; this.say('tuning'); }
        else if (w === 'barred') { this.stream = null; (RELAY && s.listed && !relay ? this.relayed : this.barred).add(s.url); this.connect(); this.onChange(); }
        else this.fail();
      }, relay ? TURN : 0));
      return;
    }
    el.src = s.url; this.say('tuning');
    el.play().catch((e: unknown) => {
      if (this.url !== s.url) return;
      const why = (e as { name?: string } | null)?.name;
      if (why === 'NotAllowedError') { this.url = ''; this.say('tap'); } else if (why !== 'AbortError') this.fail();
    });
  }
  private fail() {
    if (this.retry > 0) return;
    this.release();
    if (this.hopes) { this.hope(); return; }
    if (this.tries < AGAIN.length) { this.retry = AGAIN[this.tries++]; this.say('tuning'); } else this.say('lost');
  }
  /** Hang up, so it isn't using anybody's data. */
  private release() { this.url = ''; this.stream?.stop(); this.stream = null; if (this.el?.hasAttribute('src')) { this.el.pause(); this.el.removeAttribute('src'); this.el.load(); } }
  private drop() { this.release(); this.idle = this.retry = this.tries = 0; this.say('off'); }

  /** The game has just been started, by a tap: the moment to get the browser's permission. */
  begin() { this.begun = true; if (this.station) this.connect(); }
  private begun = false;

  /** Every frame. `near`: you're where you can hear it. `level`: the game's own loudness, 0 to 1. */
  update(dt: number, near: boolean, level: number) {
    if (!this.station) { this.playing.follow(''); return; }
    const heard = (near || this.kept.keep) && level > 0, el = this.element();
    this.idle = heard ? 0 : this.idle + dt;
    const on = heard && this.reception === 'on';
    if (on || !heard || this.reception === 'off') this.playing.follow(on ? this.station.url : '');
    this.sung = on ? this.sung + dt : 0;
    if (this.idle > HOLD) { if (this.reception !== 'off') this.drop(); return; }
    if (el.muted === heard) el.muted = !heard;
    const v = level * this.kept.volume; if (this.stream) this.stream.level = heard ? v : 0; else if (Math.abs(el.volume - v) > 0.01) el.volume = v;
    if (this.retry > 0) { if ((this.retry -= dt) <= 0) { this.retry = 0; this.connect(); } return; }
    if (this.sung > NAMELESS && this.told !== this.station.id) { this.told = this.station.id; this.onAir(this.station, null); this.label(this.station); }
    if (this.reception === 'off' && heard) this.connect();
    // Paused from outside: a phone call, or the headphones came out
    else if (this.reception === 'on' && !this.stream && el.paused) { this.release(); this.say('tap'); }
    else if (this.reception === 'tuning' && (this.waited += dt) > PATIENCE) this.fail();
  }

  /**
   * Let other apps play alongside, or not. Only some phones ask. A station plays on with the phone
   * on silent, so the island has to be told it may as well, or there's nothing but radio.
   */
  private share() { const s = (navigator as { audioSession?: { type: string } }).audioSession; if (s) try { s.type = this.own ? 'ambient' : this.station ? 'playback' : 'auto'; } catch { /* as it was, then */ } }
  private label(s: Station) { if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata(this.song ? { title: this.song.title, artist: this.song.artist, album: s.name } : { title: s.name, artist: 'Kei Truck Island' }); }
}
