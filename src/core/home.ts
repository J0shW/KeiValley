/** Whether this is running by itself from a phone's Home Screen, rather than in a browser. */
export const fromHome = () => ['standalone', 'fullscreen'].some((m) => matchMedia(`(display-mode: ${m})`).matches) || !!(navigator as { standalone?: boolean }).standalone;
/** An iPhone or an iPad, including the ones that say they're a Mac. What's on their Home Screen keeps its own storage, apart from Safari's. */
export const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
