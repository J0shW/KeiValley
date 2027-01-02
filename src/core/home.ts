/** Whether this is running by itself from a phone's Home Screen, rather than in a browser. */
export const fromHome = () => ['standalone', 'fullscreen'].some((m) => matchMedia(`(display-mode: ${m})`).matches) || !!(navigator as { standalone?: boolean }).standalone;
/** An iPhone or an iPad, including the ones that say they're a Mac. What's on their Home Screen keeps its own storage, apart from Safari's. */
export const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** How tall the picture is. On an iPhone's Home Screen the page is told it's shorter than the screen by the height of the clock
 *  at the top, which leaves a bare strip along the bottom. The picture carries on down into it; the writing stays where it was. */
export const tall = () => { const gap = Math.max(screen.width, screen.height) - innerHeight; return fromHome() && 'standalone' in navigator && innerHeight > innerWidth && gap > 20 && gap < 80 ? innerHeight + gap : innerHeight; };
const fillDown = () => document.documentElement.style.setProperty('--under', `${tall() - innerHeight}px`);
fillDown(); addEventListener('resize', fillDown);
