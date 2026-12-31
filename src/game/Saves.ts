/**
 * Where games are kept, and nothing about what's in them, so it still works when the rest of the game doesn't.
 * `SPARE` is how things stood at the end of the day before. `BEFORE` is whatever the last new game or restored copy replaced.
 */
const GAME = 'kei-truck-island', TESTING = `${GAME}-testing`;
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const drop = (k: string) => { try { localStorage.removeItem(k); } catch { /* nothing was kept */ } };
/** While something is being tried out, all of it goes on under other names, and the real game isn't touched. */
const testing = get(TESTING) === '1';
const names = (key: string) => ({ KEY: key, SPARE: `${key}-spare`, BEFORE: `${key}-before`, UNREAD: `${key}-unread`, WHO: `${key}-who` });
const TEST = names(`${GAME}-test`), { KEY, SPARE, BEFORE, UNREAD, WHO } = testing ? TEST : names(GAME);
/** What else goes in a copy, so it feels like the same game on the other side. */
const ALONG = { settings: `${GAME}-settings`, radio: `${GAME}-radio` } as const;

/** Why it isn't saving: the browser won't have it, there's no room, or the same game is being played in another tab. */
export type Trouble = 'blocked' | 'full' | 'elsewhere';
export interface Glance { day: number; money: number }
export interface Copy extends Glance { text: string; /** When it was made, if it says. */ made?: Date; along: Partial<Record<keyof typeof ALONG, string>> }


/** A day and a purse, or null if it isn't one of ours. */
export function glance(text: string | null): Glance | null {
  try {
    const s = JSON.parse(text ?? 'null') as { version?: unknown; day?: unknown; money?: unknown } | null;
    return s && s.version === 1 && Number.isFinite(s.day) && Number.isFinite(s.money) ? { day: s.day as number, money: s.money as number } : null;
  } catch { return null; }
}

/** This page, as opposed to another one with the same game in it. */
const me = Math.random().toString(36).slice(2);
let mine = false, day = 0, closed = false;

export const saves = {
  get now() { return get(KEY); },
  get spare() { return get(SPARE); },
  get before() { return get(BEFORE); },
  /** Whether this browser keeps anything at all. Private windows and some embedded pages don't. */
  works: () => { const ok = set(`${KEY}-test`, '1'); drop(`${KEY}-test`); return ok; },

  /** Playing here from now on. Any other page with the game open stops saving over this one. */
  claim() {
    set(WHO, me); mine = true;
    // Ask the browser not to clear it out when it wants the room. Firefox puts a question on screen for this, so leave it be
    if (!/firefox/i.test(navigator.userAgent)) void navigator.storage?.persist?.().catch(() => false);
  },
  write(text: string, today: number): Trouble | null {
    if (closed) return null;
    if (mine) { const who = get(WHO); if (who && who !== me) return 'elsewhere'; }
    const last = get(KEY);
    if (last && today !== day) { const was = glance(last); if (was && was.day !== today) set(SPARE, last); }
    day = today;
    if (set(KEY, text)) return null;
    drop(UNREAD);
    return set(KEY, text) ? null : saves.works() ? 'full' : 'blocked';
  },
  /** Something was there and it couldn't be read. Put it aside, rather than save over it. */
  setAside() { const bad = get(KEY); if (bad) set(UNREAD, bad); },
  /** A new game. The one it replaces can still be gone back to. */
  clear() { const last = get(KEY); if (glance(last)) set(BEFORE, last!); drop(KEY); drop(SPARE); },
  /** Put another game in this one's place, and save nothing more until the page has been loaded again. */
  swap(text: string, along: Copy['along'] = {}) {
    const last = get(KEY);
    if (!set(KEY, text)) return false;
    if (glance(last)) set(BEFORE, last!);
    drop(SPARE); set(WHO, '');
    if (!testing) for (const k of Object.keys(ALONG) as (keyof typeof ALONG)[]) if (along[k]) set(ALONG[k], along[k]!);
    closed = true;
    return true;
  },

  /** This is only a test game. */
  testing,
  /** Try things out from here, or from a new game. Takes hold when the page is loaded again. */
  startTest(text: string | null) {
    for (const k of Object.values(TEST)) drop(k);
    if ((text && !set(TEST.KEY, text)) || !set(TESTING, '1')) { drop(TEST.KEY); return false; }
    return closed = true;
  },
  /** Throw it away, and go back to the real one, which has been where it was all along. */
  endTest() { drop(TESTING); for (const k of Object.values(TEST)) drop(k); closed = true; },

  /** Everything, as text that can be kept anywhere. */
  pack(text: string) {
    const along = Object.fromEntries(Object.entries(ALONG).map(([k, key]) => [k, get(key) ?? undefined]));
    return JSON.stringify({ game: GAME, made: new Date().toISOString(), save: JSON.parse(text) as unknown, ...along });
  },
  /** The other way. A string is what's wrong with it. */
  unpack(text: string, rev: number): Copy | string {
    try {
      const raw = JSON.parse(text.trim()) as Record<string, unknown> | null, save = raw?.game === GAME ? raw.save : raw;
      const kept = JSON.stringify(save), g = glance(kept);
      if (!g) return 'That isn\'t a copy of this game.';
      if (Number((save as { rev?: unknown }).rev ?? 1) > rev) return 'That copy is from a newer version. Reload this page, then try again.';
      const made = new Date(String(raw!.made)), along: Copy['along'] = {};
      for (const k of Object.keys(ALONG) as (keyof typeof ALONG)[]) if (typeof raw![k] === 'string') along[k] = raw![k];
      return { ...g, text: kept, made: Number.isNaN(+made) ? undefined : made, along };
    } catch { return 'That isn\'t a copy of this game, or some of it is missing.'; }
  },
};

/** Hand over a file, or on a phone, whatever it does with files. False if it was changed one's mind about. */
export async function giveFile(name: string, text: string, touch: boolean) {
  const file = new File([text], name, { type: 'application/json' });
  if (touch && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if ((e as Error).name === 'AbortError') return false; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20e3);
  return true;
}
export const pickFile = () => new Promise<string | null>((done) => {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,.txt,application/json,text/plain';
  i.onchange = () => { const f = i.files?.[0]; if (!f || f.size > 4e6) done(f ? '' : null); else f.text().then(done, () => done('')); };
  i.oncancel = () => done(null); i.click();
});
