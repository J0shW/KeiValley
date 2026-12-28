/** Line drawings for the notebook's tabs, on a 24-unit square. */
const draw = (body: string) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
  quests: draw('<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.2"/>'),
  map: draw('<path d="M3.5 6.5 9 4l6 2.500L20.5 4v13.500L15 20l-6-2.500L3.5 20zM9 4v13.500M15 6.500V20"/>'),
  bag: draw('<path d="M5 9.500h14l-1 10.500H6zM8.5 9.500V8a3.5 3.5 0 0 1 7 0v1.500M9 13.500h6"/>'),
  people: draw('<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.500c0-3.5 2.4-5.5 5.5-5.500s5.5 2 5.5 5.500M15.5 5.800a3 3 0 0 1 0 5.500M17 14.300c2.2.6 3.5 2.4 3.5 5.2"/>'),
  ledger: draw('<path d="M6 3.500h11.500v17H6a1.8 1.8 0 0 1-1.8-1.800V5.300A1.8 1.8 0 0 1 6 3.500zM8 3.500v17M11 8.500h3.800M11 12h3.8"/>'),
  radio: draw('<rect x="3" y="8.5" width="18" height="11.5" rx="2"/><path d="M7 8.5 17 3.5M13.5 12.5h4M13.5 16h4"/><circle cx="8.3" cy="14.3" r="2.6"/>'),
  options: draw('<path d="M4 7h8M17 7h3M4 17h3M12 17h8"/><circle cx="14.5" cy="7" r="2.3"/><circle cx="9.5" cy="17" r="2.3"/>'),
};
/** For the buttons on a phone. */
export const BUTTON_ICONS = {
  menu: draw('<path d="M5 7.500h14M5 12h14M5 16.500h14"/>'),
  bag: draw('<path d="M6 8.500h12l1 11H5zM9 8.500V7a3 3 0 0 1 6 0v1.500"/>'),
  jump: draw('<path d="M12 19V6M6.500 11.500 12 6l5.500 5.500"/>'),
  view: draw('<rect x="3" y="7" width="18" height="12" rx="3"/><circle cx="12" cy="13" r="3.400"/><path d="M8.500 7l1.400-2.500h4.200L15.500 7"/>'),
  horn: draw('<path d="M4 10v4h3l7 4V6l-7 4z"/><path d="M17.500 9a4 4 0 0 1 0 6M20 6.500a8 8 0 0 1 0 11"/>'),
  park: draw('<circle cx="12" cy="12" r="6.500"/><path d="M12 8.600v4M12 15.200v.2M3.600 6.500a10 10 0 0 0 0 11M20.400 6.500a10 10 0 0 1 0 11"/>'),
  cruise: draw('<path d="M5 17a8.500 8.500 0 1 1 14 0M12 13l4-4.500"/><circle cx="12" cy="13" r="1.200"/>'),
  song: draw('<path d="M9 17.500V6l9-2v11.500"/><circle cx="6.600" cy="17.500" r="2.400"/><circle cx="15.600" cy="15.500" r="2.400"/>'),
  tip: draw('<path d="M3 18.500h18M6 15 19 6.500l1.500 3.500L8.500 18"/><circle cx="6" cy="17" r="1.200"/><path d="M4 11.500V5.500M1.800 7.700 4 5.500l2.200 2.200"/>'),
  turn: draw('<path d="M19 12a7 7 0 1 1-2.200-5.100M19 3.500v4h-4"/>'),
};
export type Icon = keyof typeof ICONS;
