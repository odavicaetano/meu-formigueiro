'use strict';
// ============================================================
//  INTERFACE: renderização, câmera, entrada, HUD, intro, save
// ============================================================
const canvas = $('world');
const ctx = canvas.getContext('2d');
let SW = innerWidth, SH = innerHeight, DPR = 1;
const cam = { x: WW / 2, y: SURF * CS, z: 1, tx: null, ty: null, tz: null };
const S = { // estado da interface
  mode: 'menu', paused: false, speed: 1, tool: 'hand', roomType: ROOM_GARDEN, brush: 1,
  follow: null, inspectT: 0, hudT: 0, saveT: 0, showTrail: false, lowFx: false, volume: 0.5, audioMix:{ambient:.7,care:1,reward:1},
  pointer: null, hover: null, introDone: false, lastPaint: null, t: 0,
};
const SAVE_KEY = 'meu-formigueiro-v4';
const PREF_KEY = 'meu-formigueiro-prefs';

// ---------- ícones ----------
const ICON = {
  recover:'<path class="f2" d="M3 20.5c1.2-2.4 3.4-3.6 6-3.6s4.8 1.2 6 3.6z"/><path d="M3 20.5c1.2-2.4 3.4-3.6 6-3.6s4.8 1.2 6 3.6"/><path class="f" d="M13.2 9.6l3.4 3.4-2.2 1.4a1.8 1.8 0 0 1-2.2-.3l-.1-.1a1.8 1.8 0 0 1-.3-2.2z"/><path d="M13.2 9.6l3.4 3.4-2.2 1.4a1.8 1.8 0 0 1-2.2-.3l-.1-.1a1.8 1.8 0 0 1-.3-2.2zM15 11.3l5-5M18.6 4.9l1.6 1.6"/><path d="M4.6 13a5.2 5.2 0 0 1 5.6-5.6M8.4 5.6l1.9 1.8-1.7 1.9"/>',
  pastimes:'<path d="M4 18 6 9a4 4 0 0 1 4-3h4a4 4 0 0 1 4 3l2 9c.5 2-1.5 3-3 1l-3-3h-4l-3 3c-1.5 2-3.5 1-3-1Z"/><path d="M8 9v6M5 12h6M16 10h.01M18 13h.01"/>' ,
  inspect:'<circle class="f" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9"/><path d="M9.2 9.3a2.9 2.9 0 1 1 4 2.7c-.8.4-1.2 1-1.2 1.8v.6"/><circle cx="12" cy="17.2" r=".5" fill="currentColor"/>',
  hand: '<path class="f" d="M8 13V5.5a1.5 1.5 0 0 1 3 0V4a1.5 1.5 0 0 1 3 0v1.5a1.5 1.5 0 0 1 3 0V8.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.2a6 6 0 0 1-4.7-2.3L4.6 15.4a1.6 1.6 0 0 1 2.4-2.1L8 14.5z"/><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-6.5V4a1.5 1.5 0 0 1 3 0v8m0-6.5a1.5 1.5 0 0 1 3 0V13m0-4.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.2a6 6 0 0 1-4.7-2.3L4.6 15.4a1.6 1.6 0 0 1 2.4-2.1L8 14.5"/>',
  dig: '<g transform="translate(1.3 1.2) scale(.9)" stroke-width="2.111"><path class="f" d="M5.1 12.8l6.1 6.1-3.4 2.1a2.4 2.4 0 0 1-2.9-.4l-1.5-1.5a2.4 2.4 0 0 1-.4-2.9z"/><path d="M5.1 12.8l6.1 6.1-3.4 2.1a2.4 2.4 0 0 1-2.9-.4l-1.5-1.5a2.4 2.4 0 0 1-.4-2.9zM8.15 15.85 18.6 5.4M16.1 2.9l5 5"/></g>',
  room: '<g transform="translate(2.5 2.5) scale(.04948)" stroke-width="34" stroke-linejoin="round" stroke-linecap="round" fill="currentColor" fill-opacity=".14"><path d="M264.45,151.93l-7.98-7.77-28.3-27.83L4.82,339.92l-2.61,5.15c-.9,1.77-1.14,3.63-2.21,5.25v11.97c3.02,10.67,11.03,18.74,21.75,21.71h12c3.11-1.69,8.44-2.84,11.91-6.3l222.34-221.66L264.45,151.93Z"/><path d="M330.36,117.21l-14.69,14.43-24.86,24.71c1.94-.05,2.15,1.27,3.24,2.44,21.95,23.55,43.1,47.51,62.62,72.72l23.27,30.03c1.04,1.36,3.56-.33,4.06-1.05v-8.23C378.16,203.16,359.73,157.72,330.36,117.21Z"/><path d="M123,1.74c-.74.65-.64,1.02-.17,1.99.57,1.19.61,1.69,2.08,2.79,36.12,27.03,70.47,55.85,103.59,86.63l28.35-28.06,10.42-10.44C225.77,24.05,177.9,5.06,126.09.52,124.82.41,123.78,1.06,123,1.74Z"/><path d="M336.54,99.01l-10.03-10-41.71-41.48c-3.47-3.45-8.71-1.68-11.59,1.2l-5.94,5.92-10.42,10.44-28.35,28.06c-1.31,1.3-2.39,3.16-4.08,4.36-4.4,3.14-5.44,8.54-2.07,13.04l5.82,5.78,28.3,27.83,7.98,7.77,3.55,4.11c2.2,2.55,4.4,5.09,7.32,7.13,1.88,1.31,6.44,1.53,8.1,0l7.39-6.82,24.86-24.71,14.69-14.43c1.4-1.38,2.77-3.64,4.65-5.1C339.38,108.68,340.51,102.97,336.54,99.01Z"/></g>',
  fill: '<g transform="translate(4 1.2) scale(.9)" stroke-width="2.111"><path class="f" d="M5.1 12.8l6.1 6.1-3.4 2.1a2.4 2.4 0 0 1-2.9-.4l-1.5-1.5a2.4 2.4 0 0 1-.4-2.9z"/><path d="M5.1 12.8l6.1 6.1-3.4 2.1a2.4 2.4 0 0 1-2.9-.4l-1.5-1.5a2.4 2.4 0 0 1-.4-2.9zM8.15 15.85 18.6 5.4M16.1 2.9l5 5"/></g><path class="f2" d="M1.4 20.1c.35-1.05.95-1.85 1.75-2.1.45-.95 1.2-1.05 1.9-.2.6.55.95 1.3 1.15 2.3Z"/><path d="M1.4 20.1c.35-1.05.95-1.85 1.75-2.1.45-.95 1.2-1.05 1.9-.2.6.55.95 1.3 1.15 2.3Z" stroke-width="1.5"/>',
  leaf: '<path class="f" d="M20 4C9 3 3 8 5 15c2 7 14 5 15-11Z"/><path d="M20 4C9 3 3 8 5 15c2 7 14 5 15-11ZM4 21l4.5-4.5M8.5 16.5C12 13 15.5 9 18 6.5M11 14l-.5-3.2M13.6 11.3l3 .4M12.3 12.7l-.3-.1"/>',
  water: '<path class="f" d="M7 14.5h10a3.8 3.8 0 0 0 .5-7.6A5.4 5.4 0 0 0 7 8.2a3.2 3.2 0 0 0 0 6.3z"/><path d="M7 14.5h10a3.8 3.8 0 0 0 .5-7.6A5.4 5.4 0 0 0 7 8.2a3.2 3.2 0 0 0 0 6.3z"/><path class="drop" d="M8.6 17.5l-1 2.4M12.6 17.5l-1 2.4M16.6 17.5l-1 2.4"/>',
  plant: '<path class="f2" d="M3.5 21.5c1.6-2.7 4.7-4 8.5-4s6.9 1.3 8.5 4z"/><ellipse class="seed" cx="12" cy="18.4" rx="2.6" ry="1.7"/><path class="f" d="M12 12.6c-3.8 0-5.4-2.1-5.4-5.4 3.6 0 5.4 2 5.4 5.4z"/><path class="f" d="M12 11.2c0-3.3 1.7-5.4 5.4-5.4 0 3.3-1.8 5.4-5.4 5.4z"/><path d="M3.5 21.5c1.6-2.7 4.7-4 8.5-4s6.9 1.3 8.5 4zM12 17V9.5M12 12.6c-3.8 0-5.4-2.1-5.4-5.4 3.6 0 5.4 2 5.4 5.4zM12 11.2c0-3.3 1.7-5.4 5.4-5.4 0 3.3-1.8 5.4-5.4 5.4z"/>',
  brush1: '<circle class="f" cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="8" stroke-dasharray="2 3" opacity=".45"/>',
  spadeStar: '<g transform="translate(-.6 3.6) scale(.86)" stroke-width="2.2"><path class="f" d="M5.1 12.8l6.1 6.1-3.4 2.1a2.4 2.4 0 0 1-2.9-.4l-1.5-1.5a2.4 2.4 0 0 1-.4-2.9z"/><path d="M5.1 12.8l6.1 6.1-3.4 2.1a2.4 2.4 0 0 1-2.9-.4l-1.5-1.5a2.4 2.4 0 0 1-.4-2.9zM8.15 15.85 18.6 5.4M16.1 2.9l5 5"/></g><g fill="currentColor" stroke="none"><path d="M6.2 2.2 7.2 5l2.8 1-2.8 1-1 2.8-1-2.8-2.8-1 2.8-1z"/><path d="m18.6 13.4.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/><path d="m12.2 1.2.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z"/></g>',
  brush2: '<circle class="f" cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3" opacity=".5"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  play: '<path d="m8 5 11 7-11 7z"/>',
  tasks: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  howto: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .9-1 1.6v.6M12 17.2h.01"/>',
  chart: '<path d="M4 4v16h16"/><path class="f" d="M7.5 16.5V12h3v4.5zM12.5 16.5V8h3v8.5z"/><path d="M7.5 16.5V12h3v4.5M12.5 16.5V8h3v8.5M17.5 16.5v-3"/>',
  achievement: '<path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  objectives: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  share: '<circle cx="17.5" cy="5.5" r="2.6"/><circle cx="6.5" cy="12" r="2.6"/><circle cx="17.5" cy="18.5" r="2.6"/><path d="m8.8 10.7 6.4-3.8M8.8 13.3l6.4 3.8"/>',
  gear: '<path d="M9.6 3h4.8l.5 2.5 1.5.9 2.4-.8 2.4 4.2-1.9 1.7v1.8l1.9 1.7-2.4 4.2-2.4-.8-1.5.9-.5 2.5H9.6l-.5-2.5-1.5-.9-2.4.8-2.4-4.2 1.9-1.7v-1.8L2.8 9.8l2.4-4.2 2.4.8 1.5-.9z" transform="translate(0 -.4)"/><circle cx="12" cy="12" r="3.1"/>',
  home: '<path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5"/>',
  saves: '<rect x="3.5" y="4" width="17" height="5" rx="1.4"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M9.5 13h5"/>',
  album: '<rect x="3.5" y="4" width="17" height="16" rx="2.6"/><rect x="6.5" y="7" width="11" height="8" rx="1"/><path d="m6.5 13.5 3-2.6 2.4 2 2-1.6 3.6 3"/>',
  games: '<rect x="3" y="7" width="18" height="11" rx="5"/><path d="M8 10.5v4M6 12.5h4"/><circle cx="15.5" cy="11.5" r="1" fill="currentColor"/><circle cx="17.5" cy="13.8" r="1" fill="currentColor"/>',
  star: '<path d="m12 3.6 2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>',
  camera: '<path d="M8.4 6.4 9.5 4.8c.3-.5.8-.8 1.4-.8h2.2c.6 0 1.1.3 1.4.8l1.1 1.6"/><rect x="3" y="6.4" width="18" height="13.4" rx="3.6"/><circle cx="12" cy="13.1" r="3.5"/><circle cx="17.4" cy="9.6" r=".55" fill="currentColor" stroke="none"/>',
  diary: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M8 3.5v17M12.5 3.5v7.5l2-1.5 2 1.5V3.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  antHead: '<path d="M12 8c-4 0-6.5 2.7-6.5 6.2 0 3.8 3 6.3 6.5 6.3s6.5-2.5 6.5-6.3C18.5 10.7 16 8 12 8Z"/><path d="M8.5 8.8 6 4.5 3.5 3M15.5 8.8 18 4.5 20.5 3M9 19.8l-2 2M15 19.8l2 2"/><circle cx="9.2" cy="13.3" r=".85" fill="currentColor" stroke="none"/><circle cx="14.8" cy="13.3" r=".85" fill="currentColor" stroke="none"/>',
  cloud: '<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 9.5 4.25 4.25 0 0 0 7 18z"/>',
};
const STAT_ICON = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
  ant: '<g fill="currentColor" stroke="none"><ellipse cx="5.4" cy="13.3" rx="3.7" ry="2.9" transform="rotate(-14 5.4 13.3)"/><circle cx="9.4" cy="12.7" r="1"/><path d="M10.3 12.9c0-1.7 1.3-2.6 2.9-2.4 1.3.1 1.9 1 1.7 2-.2 1-1.4 1.4-2.8 1.3-1-.1-1.8-.3-1.8-.9Z"/><path d="M14.2 11.3c.7-.4 1.4-.5 1.9-.4l.2 1.7c-.6.1-1.4.2-2.1 0Z"/><path d="M8.6 12.4c.5-.3 1.3-.4 1.9-.1v.9c-.6.2-1.4.2-1.9-.1Z"/><ellipse cx="17.5" cy="11.2" rx="2.5" ry="2.15" transform="rotate(-12 17.5 11.2)"/><path d="M19.6 12.2q1.3.1 1.8.8-1 .2-1.9-.3Z"/></g><g fill="#fff" fill-opacity=".3" stroke="none"><ellipse cx="4.4" cy="12" rx="1.6" ry=".7" transform="rotate(-14 4.4 12)"/><ellipse cx="16.9" cy="10.2" rx=".9" ry=".45"/></g><g stroke-linecap="round" stroke-linejoin="round"><path stroke-width="1.45" d="M14.1 13.2 15.9 15.3M12.8 13.6 12.9 15.9M11.4 13.4 9.7 15.4"/><path stroke-width="1" d="M15.9 15.3 17.4 18.5M12.9 15.9 14.1 18.7M9.7 15.4 8 18.4"/><path stroke-width=".7" d="M17.7 9.3 18.6 6.3 21.3 5.4"/></g>',
  fungus: '<path d="M3.5 13.5a8.5 6 0 0 1 17 0z"/><path d="M9.5 13.5v4.5q0 1 1 1h3q1 0 1-1v-4.5M8 10.5h.01M12.5 8.5h.01M16 10.5h.01"/>',
  leaf: '<path d="M19.5 4.5C9.5 3.5 4 8.5 5.8 15c1.8 6.3 13 4.5 13.7-10.5z"/><path d="M4 20l4.5-4.5M8.5 15.5c3.2-3.2 6.2-6.4 8.5-8.8"/>',
  drop: '<path d="M12 3.5c-3 4.8-6.5 8.4-6.5 12a6.5 6.5 0 0 0 13 0c0-3.6-3.5-7.2-6.5-12z"/>',
  egg: '<path d="M12 3.5c3.6 0 6.5 5.4 6.5 9.6a6.5 6.5 0 0 1-13 0C5.5 8.9 8.4 3.5 12 3.5z"/>',
};
// ícones pequenos de traço para botões e textos (sem emojis)
const MINI_ICON = {
  eye: '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/>',
  eyeOff: '<path d="m3 3 18 18M10.6 6.1A10.8 10.8 0 0 1 12 6c6.4 0 10 6 10 6a16 16 0 0 1-3 3.4M6 7.8A15.6 15.6 0 0 0 2 12s3.6 6 10 6a11.6 11.6 0 0 0 4-.7M10.1 10.1a2.7 2.7 0 0 0 3.8 3.8"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  key: '<circle cx="8" cy="9" r="4.5"/><path d="m11.5 12.5 8 8m-3-3 2.5-2.5m-5 0 2.5-2.5"/>',
  userAdd: '<g transform="translate(-1 3) scale(.78)"><path d="M6.5 13c0-4 2.1-6.5 5.5-6.5s5.5 2.5 5.5 6.5c0 4.3-2.5 7-5.5 7s-5.5-2.7-5.5-7Z"/><path d="M9 7.5 7 4 3.5 2.5M15 7.5 17 4l3.5-1.5M10 19.5l-1.5 2M14 19.5l1.5 2"/><circle cx="9.5" cy="12" r=".8" fill="currentColor" stroke="none"/><circle cx="14.5" cy="12" r=".8" fill="currentColor" stroke="none"/></g><path d="M19 8v8M15 12h8"/>',
  login: '<path d="M14 4h5v16h-5M3 12h12m-4-4 4 4-4 4"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  send: '<path d="m3 4 18 8-18 8 4-8-4-8ZM7 12h14"/>',
  code: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10h.01M12 10h.01M17 10h.01M7 14h.01M12 14h.01M17 14h.01" stroke-width="3"/>',
  user: '<path d="M6.5 13c0-4 2.1-6.5 5.5-6.5s5.5 2.5 5.5 6.5c0 4.3-2.5 7-5.5 7s-5.5-2.7-5.5-7Z"/><path d="M9 7.5 7 4 3.5 2.5M15 7.5 17 4l3.5-1.5M10 19.5l-1.5 2M14 19.5l1.5 2"/><circle cx="9.5" cy="12" r=".8" fill="currentColor" stroke="none"/><circle cx="14.5" cy="12" r=".8" fill="currentColor" stroke="none"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  logout: '<path d="M10 4H5v16h5M10 12h11m-4-4 4 4-4 4"/>',
  archive: '<rect x="3.5" y="4" width="17" height="5" rx="1.4"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M9.5 13h5"/>',
  disk: '<path d="M5 3h12l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M7 3v6h10V3M7 21v-8h10v8"/>',
  folderOpen: '<path d="M3 19V6a2 2 0 0 1 2-2h5l2 3h6a2 2 0 0 1 2 2v2M3 19l3-8h15a1 1 0 0 1 .9 1.4L19 19H3Z"/>',
  cloud: '<path d="M7 17h10a3.8 3.8 0 0 0 .5-7.6A5.4 5.4 0 0 0 7 10.7a3.2 3.2 0 0 0 0 6.3z"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  download: '<path d="M12 3v12M8 11l4 4 4-4M4 15v5h16v-5"/>',
  import: '<path d="M3 19V6a2 2 0 0 1 2-2h5l2 3h6a2 2 0 0 1 2 2v2M3 19l3-8h15a1 1 0 0 1 .9 1.4L19 19H3Z"/>',
  ant: '<g fill="currentColor" stroke="none"><ellipse cx="6" cy="13.2" rx="4.1" ry="3.3" transform="rotate(-18 6 13.2)"/><ellipse cx="11.4" cy="12" rx="2.25" ry="2.05"/><ellipse cx="17" cy="10.8" rx="3.25" ry="3" transform="rotate(-12 17 10.8)"/></g><path d="M9.8 11.2 6.8 6.1 4.7 5.4M11.4 10.6 10.5 5.9 12.2 4.3M12.7 11.1 15 6.8 15.7 4.8M9.8 13.2 7.9 17.1 5.1 18.7M11.4 13.5 11.7 18.2 10.8 20.2M13 12.8 16 16.4 19.1 17.2M18.4 8.5 19.4 4.4 21.9 3M19.8 10.3 22.1 7.6 23 7.4" stroke-width="1.45"/>',
  pencil: '<path d="M4 20l1-4.5L15.5 5a2 2 0 0 1 3 3L8 18.5zM13.5 7l3 3"/>',
  trash: '<path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l1 13h9l1-13M9 7V4.5h6V7"/>',
  crown: '<path d="M3.5 18.5h17M4.5 8.5l4 4 3.5-6.5 3.5 6.5 4-4-1.8 10H6.3z"/>',
  home: '<path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5"/>',
  nest: '<path d="M3 13.5h18M12 13.5V8"/><ellipse cx="8" cy="17.5" rx="3.5" ry="2"/><ellipse cx="16.5" cy="17" rx="3" ry="1.8"/><path d="M8.5 6.5c0-1.5 1.5-3 3.5-3s3.5 1.5 3.5 3"/>',
  book: '<path d="M4 5.5A2 2 0 0 1 6 4h13v14H6a2 2 0 0 0-2 2zM4 20V5.5M8 8h7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
};
const mi = (k, cls = 'mi') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MINI_ICON[k]}</svg>`;
const statSvg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${Object.prototype.hasOwnProperty.call(STAT_ICON,k)&&STAT_ICON[k]||STAT_ICON.ant}</svg>`;
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;

const NATURAL_ROOM={id:0,name:'Terra natural',color:[172,124,81],tip:'A câmara continua aberta. As formigas levam o conteúdo para outra sala quando há espaço.'};
const roomChoice=()=>ROOMS[S.roomType]||NATURAL_ROOM;
const TOOLS = [
  { id: 'hand', label: 'Mover', tip: 'Arraste para mover. Use dois dedos ou a roda do mouse para dar zoom. Toque em uma formiga para segui-la ou em uma folha livre para cortá-la. Para chamar operárias, toque quatro vezes seguidas no mesmo ponto livre.' },
  { id: 'dig', label: 'Cavar', tip: 'Desenhe o túnel. As formigas cavam e levam a terra para fora.' },
  { id: 'fill', label: 'Aterrar', tip: 'Feche túneis ou cancele escavações para bloquear invasores.' },
  { id: 'room', label: 'Câmara', tip: 'Pinte a área da câmara. Use Terra natural para retirar a função.' },
  { id: 'sep' },
  { id: 'water', label: 'Regar', tip: 'Toque na grama para umedecer o solo.' },
  { id: 'plant', label: 'Plantar', tip: 'Toque na superfície para plantar uma muda.' },
  { id:'inspect',label:'Que é isso?',tip:'Toque em um animal, planta ou câmara para saber mais. Toque na lupa de novo para sair.' },
];

// ---------- inicialização ----------
const QUALITY_CAP={auto:2,eco:1,balanced:1.5,high:2};
function qualityMode(){return Object.hasOwn(QUALITY_CAP,S.quality)?S.quality:'auto';}
function graphicsLOD(sc=scale()){const px=sc*Math.max(1,DPR); // resolução reduzida não tira detalhes do desenho
return px<.85?0:px<1.65?1:2;}
function spritePPU(px){const cap=qualityMode()==='eco'?8:16;const need=Math.max(1,px);return Math.min(cap,need<=1?1:need<=2?2:need<=3?3:need<=4?4:need<=6?6:need<=8?8:need<=12?12:16);}
function resize() {
  SW = canvas.clientWidth || innerWidth; SH = canvas.clientHeight || innerHeight; DPR = Math.min(devicePixelRatio || 1, QUALITY_CAP[qualityMode()], qualityMode()==='auto'||qualityMode()==='eco'?(S.renderDprCap||2):2);
  // Alguns aparelhos disparam visualViewport.resize sem mudar a área do jogo.
  const w=Math.round(SW*DPR),h=Math.round(SH*DPR);
  if(S.timelapse&&(canvas.width!==w||canvas.height!==h))S.absenceRedraw=true;
  if(canvas.width!==w)canvas.width=w;
  if(canvas.height!==h)canvas.height=h;
  ctx.imageSmoothingQuality = qualityMode()==='high'?'high':'medium';
  S.vignette = null;
}
const onResize = () => { resize(); if (typeof titleResize === 'function') titleResize(); };
addEventListener('resize', onResize);
if (window.visualViewport) visualViewport.addEventListener('resize', onResize);
const baseScale = () => clamp(Math.min(SW / (SW < 700 ? 400 : 620), SH / 520), 0.55, 2.4);
const scale = () => baseScale() * cam.z;
const toWorld = (sx, sy) => ({ x: cam.x + (sx - SW / 2) / scale(), y: cam.y + (sy - SH / 2) / scale() });
const toScreen = (wx, wy) => ({ x: (wx - cam.x) * scale() + SW / 2, y: (wy - cam.y) * scale() + SH / 2 });
const SKY_TOP = -260; // quanto de céu acima do mundo pode aparecer
// Esconde somente as células de contenção rochosas, preservando toda a área jogável.
const VIEW_LEFT=CS,VIEW_RIGHT=WW-CS,VIEW_BOTTOM=WH-2*CS;
function clampCam() {
  const zMin=camZMin();
  cam.z=clamp(cam.z,zMin,Math.max(zMin,(typeof COLONY_CARE!=='undefined'&&COLONY_CARE.isCleaning()||typeof COLONY_FIELDWORK!=='undefined'&&COLONY_FIELDWORK.isTracing())?7:4));
  const V=S.visorRect;
  if(V){ // No visor da foto, quem precisa caber no mundo é a moldura, não a tela inteira.
    const sc=scale(),hw=V.w/2/sc,hh=V.h/2/sc,ox=(V.cx-SW/2)/sc,oy=(V.cy-SH/2)/sc;
    cam.x=clamp(cam.x+ox,VIEW_LEFT+hw,Math.max(VIEW_LEFT+hw,VIEW_RIGHT-hw))-ox;
    cam.y=clamp(cam.y+oy,SKY_TOP+hh,Math.max(SKY_TOP+hh,VIEW_BOTTOM-hh))-oy;
    return;
  }
  const sc=scale(),hw=SW/2/sc,hh=SH/2/sc;
  cam.x=clamp(cam.x,VIEW_LEFT+hw,VIEW_RIGHT-hw);
  cam.y=clamp(cam.y,SKY_TOP+hh,VIEW_BOTTOM-hh);
}

terrainHooks.carve = i => carveVisual(i);
terrainHooks.fill = i => fillVisual(i);
terrainHooks.mound = i => moundVisual(i);
terrainHooks.treasure = (id, i) => {
  colony.treasures++;
  unlockFact(id, true);
  const p = { x: cx(i) * CS, y: cy(i) * CS };
  for (let k = 0; k < 8; k++) addFx('sparkle', p.x + rr(-8, 8), p.y + rr(-8, 8));
  sfx('find');
};

// ---------- cenários ----------
function carveShape(cells, mode, roomType = 0) {
  for (const i of cells) {
    if (world.cell[i] === ROCK || world.cell[i] === AIR) continue;
    if (roomType) world.room[i] = roomType;
    if (mode === 'dig') { world.cell[i] = DUG; } else world.plan[i] = 1;
  }
}
function ellipseCells(x0, y0, rx, ry) {
  const out = [];
  for (let y = Math.floor(y0 - ry); y <= y0 + ry; y++) for (let x = Math.floor(x0 - rx); x <= x0 + rx; x++) {
    if (x < 1 || x >= GW - 1 || y < 1 || y >= GH - 2) continue;
    if (((x - x0) / (rx + 0.3)) ** 2 + ((y - y0) / (ry + 0.3)) ** 2 <= 1) out.push(idx(x, y));
  }
  return out;
}
function lineCells(x0, y0, x1, y1, w = 1) {
  const out = new Set(), n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1;
  for (let k = 0; k <= n; k++) {
    const x = Math.round(lerp(x0, x1, k / n)), y = Math.round(lerp(y0, y1, k / n));
    for (let dy = 0; dy < w; dy++) for (let dx = 0; dx < w; dx++) if (x + dx > 0 && x + dx < GW - 1 && y + dy < GH - 2) out.add(idx(x + dx, y + dy));
  }
  return [...out];
}
function clearRocks(x0, y0, rx, ry) { for (const i of ellipseCells(x0, y0, rx, ry)) if (world.cell[i] === ROCK && cy(i) < GH - 2) world.cell[i] = SOIL; }
function makePlants() {
  plants = [];
  const xs = [GW * 0.5 - 30, GW * 0.5 + 24, GW * 0.5 - 62, GW * 0.5 + 58, GW * 0.5 + 92, GW * 0.5 - 96, 16, GW - 16];
  const kinds = ['arbusto', 'flor', 'capim', 'arbusto', 'capim', 'flor', 'arbusto', 'arbusto'];
  xs.forEach((x, k) => plants.push(makePlant(clamp(Math.round(x + rr(-4, 4)), 4, GW - 5), kinds[k], world.seed * 31 + k)));
}
function newGame(kind) {
  resetColony();
  // Começou agora: tesouros e dias do diário já são os reais, sem nenhum acerto retroativo.
  colony.diarioReequilibradoV1=colony.tesourosReequilibradosV1=colony.migracaoRetroativaV2=true;
  generateWorld((Math.random() * 1e9) | 0);
  const x0 = (GW / 2) | 0, t0 = world.top[x0];
  makePlants();
  if (kind === 'found') {
    clearRocks(x0, t0 + 10, 8, 10);
    carveShape(lineCells(x0, t0, x0, t0 + 5), 'plan');
    carveShape(lineCells(x0 - 1, t0 + 6, x0 + 3, t0 + 6), 'plan');
    carveShape(ellipseCells(x0 - 1, t0 + 6, 1.8, 1.25), 'plan', ROOM_ROYAL);
    carveShape(ellipseCells(x0 + 3, t0 + 6, 1.55, 1.05), 'plan', ROOM_GARDEN);
    colony.founding = true; colony.foundStep = 0; colony.reserve = 26; colony.moist = 70;colony.layT=0;
    rebuildFields();
    queen = newAnt('queen', x0 * CS - 300, -160);
    queen.state = 'landing'; queen.ci = surfCell(x0); queen.landX = x0 * CS + CS / 2; queen.landY = antFloorY(surfCell(x0));
    ants.push(queen);
    colony.nextRain = DAY * 2.2; colony.nextRaid = DAY * 5; colony.nextBird = DAY * 1.8;
    unlockFact('fundacao', false);
  } else {
    clearRocks(x0, t0 + 18, 18, 16);
    const T = (a, b, c, d, w = 2) => carveShape(lineCells(a, b, c, d, w), 'dig');
    T(x0, t0, x0, t0 + 6); T(x0, t0 + 6, x0 - 4, t0 + 12); T(x0 - 4, t0 + 12, x0 + 2, t0 + 20); T(x0 + 2, t0 + 20, x0 + 2, t0 + 26);
    T(x0 - 2, t0 + 11, x0 + 10, t0 + 14); T(x0 - 4, t0 + 15, x0 - 12, t0 + 18);
    carveShape(ellipseCells(x0 + 13, t0 + 15, 5, 2.4), 'dig', ROOM_GARDEN);
    carveShape(ellipseCells(x0 - 15, t0 + 19, 4, 2), 'dig', ROOM_NURSERY);
    carveShape(ellipseCells(x0 + 2, t0 + 28, 4, 2), 'dig', ROOM_ROYAL);
    for (let i = 0; i < NCELL; i++) world.walk[i] = computeWalk(i);invalidateNavAll();
    rebuildFields();
    for (let k = 0; k < 70; k++) depositSoil(x0 + Math.round(rr(-10, 10)));
    rebuildFields();
    const rc = world.stats.royalCells, gc = world.stats.gardenCells, nc = world.stats.nurseryCells;
    queen = spawnAntAtCell('queen', pick(rc));
    for (let k = 0; k < 24; k++) { const a = spawnAntAtCell(k < 9 ? 'min' : 'med', pick([...gc, ...nc, ...rc])); a.age = rr(0, DAY * 3); }
    spawnAntAtCell('sol', pick(rc));
    for (const i of gc) world.fungus[i] = rr(0.55, 0.9);
    for (let k = 0; k < 8; k++) { const b = newBrood(pick(['egg', 'larva', 'larva', 'pupa']), pick(nc)); b.fed = 2; brood.push(b); }
    colony.leaves = 5;
    colony.nextBird = DAY * 0.9; colony.nextRain = DAY * 1.4; colony.nextRaid = DAY * 3.2;
  }
  for (let i = 0; i < NCELL; i++) world.walk[i] = computeWalk(i);invalidateNavAll();
  for (let x = 0; x < GW; x++) recalcTop(x);
  rebuildFields();
  colony.startDug = world.stats.dug + (kind === 'found' ? world.stats.plan : 0);
  for (const g of GOALS) if (g.check()) colony.goalsDone.push(g.id);
  fullRepaint();
  cam.x = x0 * CS; cam.y = (t0 + 6) * CS; cam.z = 1.2; clampCam();
}

// ---------- salvar/carregar ----------
let visitAway=null;
function populationSnapshot(at=Date.now()){
  return [at,Math.max(0,Math.floor(Number(colony.born)||0)),Math.max(0,Math.floor(Number(colony.deaths)||0)),ants.filter(a=>!a.dead).length];
}
function visitDifference(before,after){
  if(!Array.isArray(before)||before.length!==4||!before.every(Number.isFinite)||before[0]<=0||before[0]>after[0]||before.slice(1).some(v=>v<0)||before[1]>after[1]||before[2]>after[2])return null;
  return [before[0],after[0],after[1]-before[1],after[2]-before[2],after[3]-before[3]];
}
function recentVisit(){
  const v=colony.visitSummary;
  return Array.isArray(v)&&v.length===5&&v.every(Number.isFinite)&&v[0]>0&&v[1]>=v[0]&&v[1]<=Date.now()&&v[2]>=0&&v[3]>=0?v:null;
}
function visitDate(at){return new Date(at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});}
function finishVisit(before){
  colony.visitSummary=visitDifference(before,populationSnapshot())||[];
  visitAway=null;
}
function saveGame() {
  if (S.visita) return; // Visita: só memória, nada é gravado.
  if (S.naturalizing) return; // Só o ninho original ou a obra aprovada entram no save.
  if (S.restoreBusy || !S.loaded || !ants.length || !SLOTS.current) return;
  try {
    const fq = new Uint8Array(NCELL); for (let i = 0; i < NCELL; i++) fq[i] = Math.round(clamp(world.fungus[i],0,1) * 255);
    const data = {
      v: 4, t: Date.now(), gw: GW, gh: GH, seed: world.seed, fungusScale:255,
      cell: rleEncode(world.cell), room: rleEncode(world.room), plan: rleEncode(world.plan), fungus: rleEncode(fq), junk: rleEncode(world.junk), infect: rleEncode(world.infect),
      treasure: [...world.treasure.keys()],
      colony: Object.fromEntries(Object.entries(colony).filter(([k, v]) => typeof v !== 'object' || Array.isArray(v) || k === 'weights' || k === 'stats' || k === 'cd')),
      ants: ants.map(a => [a.caste, a.job, Math.round(a.age), Math.round(a.life), a.name, a.ci, packBrain(a),a.hp,a.h,a.waterTrip?[a.waterTrip.source,a.waterTrip.target,a.waterTrip.phase,a.waterTrip.until,a.waterTrip.volume??1]:null,a.sleepAfterWork?1:0]),
      reproductives:saveReproductives(),
      brood: brood.map(b => [b.type,b.ci,+b.t.toFixed(2),b.fed,b.hunger,b.hp,b.ox,b.oy,b.manualCare||0,b.timing||0,b.careAt||0,b.careStage||null]),
      plants: plants.map(p => [p.x, p.kind, p.seed, +p.grow.toFixed(2), p.leaves.map(L => +L.hp.toFixed(2)), p.planted ? 1 : 0]),
      piles: piles.map(p => [p.x,p.n,p.kind==='semente'?2:p.kind==='fruta'?1:p.kind==='petala'?3:0,p.col||null,p.prepared?1:0,p.fragmented?1:0]),
      carc: carcasses.filter(c => c.amount > 0).map(c => [c.x, c.kind, c.amount, c.max,c.palette??0,c.drop||0,c.seed||0,c.restAge||0,c.state==='fading'?(c.fade??1):null]),
      eco: ECO.serialize(),
    };
    data.raidState=colony.raid?{...colony.raid}:null;
    data.invaders=invaders.filter(v=>!v.dead).map(v=>[v.ci,v.hp,v.state,v.carry||null]);
    data.offlineSince=Date.now();
    data.colony.visitCheckpoint=visitAway||populationSnapshot(data.offlineSince);
    const str = JSON.stringify(data);
    SLOTS.save(str,{day:Math.floor(colony.time/DAY)+1,ants:ants.length,observationMode:colony.observationMode===true});
    return str;
  } catch (e) { /* armazenamento cheio ou bloqueado */ }
}
function loadGame(str) {
  S.waterFollow=null;
  if(typeof COLONY_CARE!=='undefined')COLONY_CARE.stopClean(false);
  ensureGameArt();
  let data; try { data = JSON.parse(str); } catch (e) { return false; }
  if (!data || data.v !== 4) return false;
  clearAchievementToasts();
  if(typeof MF_AUSENCIA!=='undefined')MF_AUSENCIA.reset();
  resetColony();
  generateWorld(data.seed);
  const ow = data.gw || 220, oh = data.gh || 132, same = ow === GW && oh === GH;
  const off = same ? 0 : Math.floor((GW - ow) / 2);
  const mapI = i => same ? i : (((i / ow) | 0) * GW + (i % ow) + off);
  const fq = new Uint8Array(ow * oh), fungusScale=data.fungusScale===255?255:20;
  if (same) {
    rleDecode(data.cell, world.cell); rleDecode(data.room, world.room); rleDecode(data.plan, world.plan); rleDecode(data.fungus, fq);
    for (let i = 0; i < NCELL; i++) world.fungus[i] = fq[i] / fungusScale;
    const keep = new Set(data.treasure); for (const k of [...world.treasure.keys()]) if (!keep.has(k)) world.treasure.delete(k);
  } else { // mundo antigo, menor: encaixa no centro do mundo novo
    const oc = new Uint8Array(ow * oh), orm = new Uint8Array(ow * oh), op = new Uint8Array(ow * oh);
    rleDecode(data.cell, oc); rleDecode(data.room, orm); rleDecode(data.plan, op); rleDecode(data.fungus, fq);
    for (let y = 0; y < Math.min(oh, GH - 2); y++) for (let x = 0; x < ow; x++) {
      const i = y * ow + x, j = mapI(i);
      let c = oc[i];
      if (c === ROCK && (x === 0 || x === ow - 1 || y >= oh - 2)) c = y < SURF ? AIR : SOIL; // bordas antigas
      world.cell[j] = c; world.room[j] = orm[i]; world.plan[j] = op[i]; world.fungus[j] = fq[i] / fungusScale;
    }
    for (const k of [...world.treasure.keys()]) if (world.cell[k] !== SOIL) world.treasure.delete(k);
  }
  Object.assign(colony, data.colony); colony.raid = null;
  colony.leafCulture=(Array.isArray(colony.leafCulture)?colony.leafCulture:[]).filter(b=>Array.isArray(b)&&Number.isFinite(b[0])&&Number.isFinite(b[1])&&b[1]>0).slice(0,64).map(b=>[b[0],Math.min(2.4,b[1]),Number.isInteger(b[2])&&b[2]>=0&&b[2]<ow*oh?mapI(b[2]):null,Number.isFinite(b[3])?b[3]:0,typeof b[4]==='string'&&/^#[0-9a-f]{3,8}$/i.test(b[4])?b[4]:'#6f9a3c',Number.isFinite(b[5])?clamp(b[5],.7,2):1.15,['leaf','petal','seed','fruit','morsel'].includes(b[6])?b[6]:'leaf',Number.isFinite(b[7])?clamp(b[7],0,1):hash1(b[0]),['head','leg','wing','body'].includes(b[8])?b[8]:null,b[9]===1?1:0,b[10]===1?1:0]);
  colony.leafStockArt=(Array.isArray(colony.leafStockArt)?colony.leafStockArt:[]).filter(b=>Array.isArray(b)&&typeof b[0]==='string'&&/^#[0-9a-f]{3,8}$/i.test(b[0])).slice(0,Math.min(128,Math.max(0,colony.leaves||0)));
  colony.lifeBalanceVersion=2;
  colony.found = data.colony.found || []; colony.goalsDone = data.colony.goalsDone || [];
  if (data.junk) {
    const oj = new Uint8Array(ow * oh); rleDecode(data.junk, oj);
    for (let i = 0; i < ow * oh; i++) if (oj[i]) { const j = mapI(i); if (j >= 0 && j < NCELL) world.junk[j] = oj[i]; }
  }
  if (data.infect) {
    const oi = new Uint8Array(ow * oh); rleDecode(data.infect, oi);
    for (let i = 0; i < ow * oh; i++) if (oi[i]) { const j = mapI(i); if (j >= 0 && j < NCELL && world.cell[j] === DUG) world.infect[j] = oi[i]; }
  }
  for (let x = 0; x < GW; x++) recalcTop(x);
  if(Array.isArray(colony.journeyEntrances))colony.journeyEntrances=colony.journeyEntrances.filter(r=>Array.isArray(r)&&Number.isInteger(r[0])&&r[0]>=0&&r[0]<ow*oh&&Number.isFinite(r[1])).slice(0,2).map(r=>[mapI(r[0]),...r.slice(1)]);
  if(Array.isArray(colony.journeyEntrance)&&Number.isInteger(colony.journeyEntrance[0]))colony.journeyEntrance=[mapI(colony.journeyEntrance[0])];
  for(const k of ['journeyLastSite','journeyCandidate','journeyActiveSite'])if(Number.isInteger(colony[k]))colony[k]=mapI(colony[k]);
  ECO.load(data.eco, off, mapI);
  // monte antigo com topo reto: vira um cone arredondado (a pintura é refeita logo abaixo)
  // Repara também partidas existentes sem alterar câmaras ou conteúdo.
  {const protectedCells=new Set([...data.brood.map(b=>mapI(b[1])),...(data.reproductives||[]).map(a=>mapI(a[2]))]);surfaceTerrainDirty=true;repairSurfaceTerrain(protectedCells);if(!colony.founding){const n=limparRestosDaSuperficie({protectedCells});if(n)console.info('Restos retirados da superfície ao abrir:',n);}colony.moundRepairV1=1;rebuildStats();}
  for (let i = 0; i < NCELL; i++) world.walk[i] = computeWalk(i);invalidateNavAll();
  rebuildFields();
  if (!data.junk && colony.trash > 0) { // saves antigos: espalha o lixo nas lixeiras
    const tc = world.stats.trashCells; let left = Math.min(colony.trash, tc.length * 4);
    for (let k = 0; left > 0 && tc.length; k++) { const i = tc[k % tc.length]; if (world.junk[i] < 4) { world.junk[i]++; left--; } if (k > tc.length * 5) break; }
  }
  for (const [caste, job, age, life, name, ci, brain,hp,heading,waterTrip,sleepAfterWork] of data.ants) {
    let c = mapI(ci); if (!world.walk[c]) c = pick(world.stats.royalCells.length ? world.stats.royalCells : [surfCell(GW >> 1)]);
    const a = spawnAntAtCell(caste, c,true); a.job = job; a.age = age; a.life = caste==='queen'?life:!data.colony.lifeBalanceVersion&&life<DAY*14?life*3:life; a.name = name; a.state = 'start';
    restoreBrain(a,brain,off,mapI);if(Number.isFinite(hp)&&hp>0)a.hp=Math.min(a.hp,hp);if(Number.isFinite(heading))a.h=heading;
    if(sleepAfterWork===1&&['min','med','sol'].includes(caste)){a.sleepAfterWork=true;a.sleepRetryAt=0;}
    if(Array.isArray(waterTrip)&&['min','med'].includes(caste)&&Number.isInteger(waterTrip[0])&&Number.isInteger(waterTrip[1])){const source=mapI(waterTrip[0]),target=mapI(waterTrip[1]);if(world.cell[source]===AIR&&world.walk[source]&&world.cell[target]===DUG&&world.walk[target]&&sameWalkRegion(c,source)&&sameWalkRegion(source,target)){a.waterTrip={source,target,phase:waterTrip[2]==='carry'?'carry':'fetch',until:Number.isFinite(waterTrip[3])?waterTrip[3]:colony.time+DAY*2,volume:clamp(Number.isFinite(waterTrip[4])?waterTrip[4]:1,.38,1)};a.state=a.waterTrip.phase==='carry'?'waterCarry':'waterFetch';if(a.waterTrip.phase==='carry')a.carry='water';}}
    if (caste === 'queen') queen = a;
  }
  restoreAntNames(!Number.isSafeInteger(data.colony.nameSerial)||data.colony.nameSerial<0);
  loadReproductives(data.reproductives,mapI,off);
  for(const [type,ci,t,fed,hunger,hp,ox,oy,manualCare,timing,careAt,careStage] of data.brood){const b=newBrood(type,mapI(ci));b.timing=[1,2].includes(timing)?timing:0;b.t=t;b.fed=fed;b.manualCare=Number.isInteger(manualCare)?manualCare&7:0;b.careAt=Number.isFinite(careAt)?careAt:0;b.careStage=['egg','larva','pupa'].includes(careStage)?careStage:null;b.hunger=Number.isFinite(hunger)?clamp(hunger,0,2):type==='larva'?.6:0;b.hp=Number.isFinite(hp)?clamp(hp,.01,1):1;if(Number.isFinite(ox))b.ox=clamp(ox,-3.3,3.3);if(Number.isFinite(oy))b.oy=clamp(oy,-2.7,2.1);b.x=cx(b.ci)*CS+CS/2+b.ox;b.y=antFloorY(b.ci)+b.oy;brood.push(b);}
  if(!colony.broodOrganicV1){for(const b of brood)placeBrood(b,b.ci);colony.broodOrganicV1=1;}
  repairReproductiveLayout();
  plants = data.plants.map(([x, kind, seed, grow, hp, planted]) => {
    const p = makePlant(x + off, planted ? 'muda' : kind, seed); p.grow = grow; p.leaves.forEach((L, k) => { L.hp = hp[k] ?? 1; if (L.hp <= 0) L.regrow = rr(10, 60); }); return p;
  });
  ECO.loadPlantEcology(data.eco,off);
  repairPlantGrounds();
  piles = (data.piles || []).map(([x,n,k,col,prepared,fragmented])=>({x:x+off,n,...(k===2?{kind:'semente'}:k===1?{kind:'fruta'}:k===3?{kind:'petala'}:{}),...(/^#[0-9a-f]{6}$/i.test(col||'')?{col}:{}),...(prepared===1?{prepared:true}:{}),...(fragmented===1?{fragmented:true,prepared:true}:{})}));
  carcasses = (data.carc || []).map(([x, kind, amount, max,palette,drop,seed,restAge,fade]) => ({ x: clamp(Math.round(x + off),1,GW-2), kind, amount, max, claims: 0, col: kind === 'gafanhoto' ? '#8c9550' : kind === 'grilo' ? '#6a5640' : kind==='spider'?(max>=10?'#8b7043':'#614638'):'#c99a5c', state: Number.isFinite(drop)&&drop>0?'falling':Number.isFinite(fade)?'fading':'rest', fade:Number.isFinite(fade)?clamp(fade,0,1):1, drop:clamp(Number(drop)||0,0,220), t:0, restAge:Math.max(0,Number(restAge)||0), palette:clamp(Math.floor(Number(palette)||0),0,BUTTERFLY_COLORS.length-1),seed:Number.isFinite(seed)?seed:Math.random()*10 }));
  if (!queen) recoverColony(0); // também recupera saves antigos sem rainha
  // Saves com pilha de cria ao lado da rainha (postura exagerada de versões antigas): acomoda no berçário.
  try{const n=settleRoyalBrood();if(n)console.info('Cria acomodada no berçário ao carregar:',n);}catch(e){console.warn('Acomodar cria',e);}
  ECO.ensureStats();
  if(data.raidState&&Number.isFinite(data.raidState.total)&&Number.isFinite(data.raidState.toSpawn)&&Number.isFinite(data.raidState.side)){
    const q=data.raidState;colony.raid={total:clamp(Math.floor(q.total),0,200),toSpawn:clamp(Math.floor(q.toSpawn),0,200),side:clamp(Math.floor(q.side)+off,1,GW-2),t:.35,killed:Math.max(0,Number(q.killed)||0),stolen:Math.max(0,Number(q.stolen)||0),losses:Math.max(0,Number(q.losses)||0)};
    for(const row of (Array.isArray(data.invaders)?data.invaders:[]).slice(0,200)){if(!Array.isArray(row)||!Number.isInteger(row[0])||!Number.isFinite(row[1])||row[1]<=0)continue;const i=mapI(row[0]);if(i<0||i>=NCELL||!world.walk[i])continue;const a=newAnt('med',cx(i)*CS+CS/2,antFloorY(i));a.caste='army';a.s=1.3;a.hp=Math.min(2.2,row[1]);a.spd=30;a.ci=i;a.state=row[2]==='flee'?'flee':'in';a.job='raid';a.carry=['egg','larva','pupa'].includes(row[3])?row[3]:null;invaders.push(a);}
  }
  const checkpoint=data.colony?.visitCheckpoint,prior=populationSnapshot(Number(data.offlineSince)||0);
  // Saves anteriores usam os totais antes da avaliação de ataques offline.
  const departure=Array.isArray(checkpoint)?checkpoint:prior;
  applyOfflineCombat(data);
  // O tempo fora é calculado separadamente da observação ao vivo.
  const recuperando=!S.restoreBusy&&colony.observationMode===true&&typeof MF_AUSENCIA!=='undefined'&&MF_AUSENCIA.pedir(Number.isFinite(data.offlineSince)?(Date.now()-data.offlineSince)/1000:0,departure);
  if(S.restoreBusy){colony.visitSummary=[];visitAway=null;}
  else if(recuperando){visitAway=null;}
  else finishVisit(departure);
  ECO.syncVisualSeason();fullRepaint();
  const x0 = world.entrances[0] ?? GW / 2;
  cam.x = x0 * CS; cam.y = (SURF + 8) * CS; cam.z = 1.1; clampCam();
  return true;
}
// Apenas saves feitos após a atualização participam. Não simula o passado de saves antigos.
let offlineSummary=null;
function applyOfflineCombat(data){
  offlineSummary=null;
  if(!Number.isFinite(data.offlineSince)||colony.founding||colony.observationMode===true||S.offlineCombat===false)return;
  const hours=clamp((Date.now()-data.offlineSince)/3600000,0,24);
  if(hours<.25)return;
  const workers=ants.filter(a=>a.caste!=='queen'&&!a.dead),n=workers.length;
  if(n<18)return;
  const soldiers=workers.filter(a=>a.caste==='sol').length;
  const attacks=Math.min(4,Math.floor(hours/2)+(colony.raid?1:0));
  if(!attacks)return;
  const losses=Math.min(Math.max(0,n-4),Math.floor(n*.15),Math.round(attacks*n*.035*(1-Math.min(.88,soldiers/n*4))));
  // Determinístico por save; abrir a mesma revisão produz as mesmas baixas.
  workers.sort((a,b)=>Number(a.caste==='sol')-Number(b.caste==='sol')||b.age-a.age);
  const dead=new Set(workers.slice(0,losses));
  for(const a of dead){a.cause='correicao';ECO.onDeath(a);colony.deaths++;}
  ants=ants.filter(a=>!dead.has(a));
  colony.stats.offlineAttackLosses=(colony.stats.offlineAttackLosses||0)+losses;
  colony.stats.offlineAttacks=(colony.stats.offlineAttacks||0)+attacks;
  ECO.log(`Durante a ausência, ${attacks} ataques causaram ${losses} baixas`);
  offlineSummary={attacks,losses};
  if(colony.raid){colony.raid=null;invaders.length=0;}
}
function savePrefs() { if (S.visita) return; try { localStorage.setItem(PREF_KEY, JSON.stringify({ volume: S.volume, audioMix:S.audioMix, ambDef2:true, musicaMenu:S.musicaMenu!==false, musicaJogo:audioUnit(S.musicaJogo,0), showTrail: S.showTrail, lowFx: S.lowFx, quality:qualityMode(), offlineCombat:S.offlineCombat!==false, naoPerturbe:!!S.naoPerturbe })); } catch (e) { } }
function loadPrefs() { try { Object.assign(S, JSON.parse(localStorage.getItem(PREF_KEY)) || {}); } catch (e) { } S.volume=audioUnit(S.volume,.5);S.musicaJogo=audioUnit(S.musicaJogo,0);S.musicaMenu=S.musicaMenu!==false;S.audioMix=Object.fromEntries(['ambient','care','reward'].map(k=>[k,audioUnit(S.audioMix?.[k],k==='ambient'?.7:1)]));
  // Som ambiente: o padrão passou a 70%. Quem nunca mexeu (estava no padrão antigo, 100%) recebe o novo padrão uma vez.
  if(!S.ambDef2){if(S.audioMix.ambient===1)S.audioMix.ambient=.7;S.ambDef2=true;}audioVolume(S.volume);audioMixVolume(S.audioMix); }

// ---------- renderização ----------
const rainDrops = Array.from({ length: 220 }, () => ({ x: Math.random(), y: Math.random(), v: rr(0.8, 1.3) }));
const fireflies = Array.from({ length: 16 }, () => ({ x: rr(0, WW), y: rr(-120, 0), p: rr(0, 6) }));

function skyColors(day, rain) {
  const night = [[18, 26, 52], [44, 54, 84]], dawn = [[120, 150, 186], [246, 196, 150]], noon = [[132, 186, 214], [244, 232, 200]];
  const top = day < 0.5 ? mixRGB(night[0], dawn[0], day * 2) : mixRGB(dawn[0], noon[0], (day - 0.5) * 2);
  const bot = day < 0.5 ? mixRGB(night[1], dawn[1], day * 2) : mixRGB(dawn[1], noon[1], (day - 0.5) * 2);
  const grey = [150, 156, 160];
  return [mixRGB(top, mixRGB(grey, top, 0.4), rain * 0.7), mixRGB(bot, grey, rain * 0.6)];
}
const hillTintCache = [];
function tintedHill(image, index, dry, shade,seasonKey='') {
  if (!dry && !shade) return image;
  let cache = hillTintCache[index];
  if (!cache) {
    const canvas = makeCanvas(image.width,image.height);
    cache = {canvas,ctx:canvas.getContext('2d'),key:''};
    hillTintCache[index]=cache;
  }
  const key = index + ':' + dry + ':' + shade + ':' + seasonKey;
  if (key !== cache.key) {
    const g = cache.ctx, w = image.width, h = image.height;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0,0,w,h); g.drawImage(image,0,0);
    g.globalCompositeOperation = 'source-atop';
    if (dry) { g.fillStyle = 'rgba(176,150,82,'+dry+')'; g.fillRect(0,0,w,h); }
    if (shade) { g.fillStyle = 'rgba(20,26,50,'+shade+')'; g.fillRect(0,0,w,h); }
    g.globalCompositeOperation = 'source-over';
    cache.key = key;
  }
  return cache.canvas;
}
function drawSky(day, rain) {
  const g = ctx, sc = scale();
  const groundS = toScreen(0, SURF * CS).y;
  if (groundS < -40) { g.fillStyle = '#2e1a10'; g.fillRect(0, 0, SW, SH); return; }
  const [top, bot] = skyColors(day, rain);
  const gr = g.createLinearGradient(0, Math.min(0, groundS - 600), 0, groundS);
  gr.addColorStop(0, rgb(top)); gr.addColorStop(1, rgb(bot));
  g.fillStyle = gr; g.fillRect(0, 0, SW, SH);
  // sol / lua
  const ph = (colony.time % DAY) / DAY;
  const ang = ph * TAU - Math.PI / 2;
  const sx = SW / 2 + Math.cos(ang + Math.PI) * SW * 0.42, sy = groundS - 40 + Math.sin(ang + Math.PI) * Math.min(groundS + 200, 520) * -1;
  if (sy < groundS) {
    if (day > 0.35) {
      const sg = g.createRadialGradient(sx, sy, 4, sx, sy, 90); sg.addColorStop(0, `rgba(255,245,210,${0.9 - rain * 0.6})`); sg.addColorStop(0.25, `rgba(255,226,160,${0.4 - rain * 0.3})`); sg.addColorStop(1, 'rgba(255,220,160,0)');
      g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, 90, 0, TAU); g.fill();
    }
  }
  const mx = SW / 2 + Math.cos(ang) * SW * 0.42, my = groundS - 40 + Math.sin(ang) * Math.min(groundS + 200, 520) * -1;
  if (day < 0.45 && my < groundS) {
    g.fillStyle = `rgba(245,240,220,${0.9 - day})`; g.beginPath(); g.arc(mx, my, 16, 0, TAU); g.fill();
    g.fillStyle = rgb(top, 0.9); g.beginPath(); g.arc(mx + 6, my - 3, 14, 0, TAU); g.fill();
    for (let k = 0; k < 40; k++) { const x = (hash1(k * 11) * SW), y = hash1(k * 7) * groundS * 0.8; g.fillStyle = `rgba(255,255,240,${(0.5 - day) * hash1(k)})`; g.fillRect(x, y, 1.5, 1.5); }
  }
  // nuvens
  for (const c of ART.cloudPos) {
    c.x += c.v * 0.016 * (1 + rain * 2);
    const px = ((c.x - cam.x * 0.08) % 3000 + 3000) % 3000 - 400;
    const py = groundS - 520 + c.y - (cam.y - SURF * CS) * 0.05;
    g.globalAlpha = 0.85 - (1 - day) * 0.5;
    if (rain > 0.1) g.filter = 'none';
    g.drawImage(ART.clouds[c.k], px * (SW / 1400), py, 360 * c.s, 150 * c.s);
  }
  g.globalAlpha = 1;
  ECO.drawSky(g, groundS, day);
  // colinas com paralaxe
  const hsc = clamp(sc * 0.7 + 0.3, 0.6, 1.6);
  const season=ECO.seasonInfo();
  ART.hills.forEach((h, k) => {
    const par = k === 0 ? 0.15 : 0.35, w = h.width * hsc, hh = h.height * hsc;
    // Fase da paralaxe em unidades da imagem, ancorada no centro da tela: o zoom
    // apenas aproxima as colinas, sem fazê-las deslizar; o arrasto as move devagar.
    const phase = ((cam.x * par) % h.width + h.width) % h.width;
    let ox = SW / 2 - phase * hsc; while (ox > 0) ox -= w;
    const y = groundS - hh + (k === 0 ? 10 : 22) * hsc;
    // Aplica o clima apenas aos pixels opacos das colinas e árvores.
    // A área transparente acima das copas nunca deve produzir uma faixa no céu.
    const dry = ECO_VIS.dry > .05 ? Math.round(ECO_VIS.dry * 40)/40 * (k === 0 ? .16 : .24) : 0;
    const shade = Math.round((1 - day) * 40)/40 * .65 * .55;
    const seasonal=seasonalHill(k,season);
    const layer = tintedHill(seasonal, k, dry, shade,season.idx+':'+Math.round(season.blend*40));
    g.globalAlpha = 1;
    for (let x = ox; x < SW; x += w) g.drawImage(layer, x, y, w, hh);
    const bases=ART.hillBases[k],base=mixRGB(bases[season.idx],bases[(season.idx+1)%4],season.blend);
    g.fillStyle = rgb(mixRGB(mixRGB(base,[176,150,82],dry),[20,26,50],shade));
    g.fillRect(0, y + hh - 2, SW, SH);
  });
}

function visibleRect() {
  const a = toWorld(0, 0), b = toWorld(SW, SH);
  return { x0: a.x - 30, y0: a.y - 30, x1: b.x + 30, y1: b.y + 30 };
}
// Um sprite compartilhado de três letras: nenhuma rasterização de texto por quadro.
let restZzzSprite=null;
const restReducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function getRestZzzSprite(){
  if(restZzzSprite)return restZzzSprite;
  const c=makeCanvas(96,96),g=c.getContext('2d');
  g.scale(4,4);g.textAlign='center';g.textBaseline='middle';g.fillStyle='#f5e7c8';
  g.font='600 7px Arial, sans-serif';g.fillText('Z',4.5,19);
  g.font='600 9px Arial, sans-serif';g.fillText('Z',10.5,12.8);
  g.font='600 11px Arial, sans-serif';g.fillText('Z',18,6);
  restZzzSprite=c;return c;
}
// Durante o gesto, a escala na tela muda continuamente. Mantenha a resolução
// das texturas estável e retome os detalhes aos poucos quando a câmera parar.
let zoomDrawing=false;
// Troca suave de nitidez: a cena anterior fica por cima da nova e some aos poucos,
// acompanhando a câmera. Só há uma cópia de tela por troca, nunca por quadro.
const FOCUS_IN_MS=1000,FOCUS_OUT_MS=260;
let focusCopy=null,focusFade=null,focusFlip=false,focusAlpha=0;
function updateFocus(now,interactive){
  const want=interactive&&now<zoomUntil;
  if(!interactive){zoomDrawing=false;focusFade=null;focusFlip=false;focusAlpha=0;return;}
  // No quadro da troca a cena ainda sai como antes, para ser guardada.
  if(focusFlip){focusFlip=false;zoomDrawing=!zoomDrawing;}
  else if(want!==zoomDrawing)focusFlip=true;
  if(focusFade){
    const f=focusFade,wait=f.toSharp?160:0,u=clamp((now-f.at-wait)/((f.toSharp?FOCUS_IN_MS:FOCUS_OUT_MS)-wait),0,1);
    focusAlpha=1-u*u*(3-2*u);
    if(u>=1||focusCopy.width!==canvas.width||focusCopy.height!==canvas.height){focusFade=null;focusAlpha=0;}
  }else focusAlpha=0;
}
function drawFocusLayer(now){
  if(!focusFade&&!focusFlip)return;
  ctx.save();
  if(focusFade&&focusAlpha>.004){
    const f=focusFade,sc=scale(),k=sc/f.sc;
    ctx.setTransform(k,0,0,k,DPR*(SW/2*(1-k)+(f.x-cam.x)*sc),DPR*(SH/2*(1-k)+(f.y-cam.y)*sc));
    ctx.globalAlpha=focusAlpha;ctx.drawImage(focusCopy,0,0);
  }
  if(focusFlip){
    if(!focusCopy)focusCopy=makeCanvas(canvas.width,canvas.height);
    if(focusCopy.width!==canvas.width||focusCopy.height!==canvas.height){focusCopy.width=canvas.width;focusCopy.height=canvas.height;}
    const g=focusCopy.getContext('2d');g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='copy';g.drawImage(canvas,0,0);g.globalCompositeOperation='source-over';
    focusFade={at:now,x:cam.x,y:cam.y,sc:scale(),toSharp:zoomDrawing};
  }
  ctx.restore();
}
// A formiga anda, então não entra na cópia: o desenho anterior dela some por cima do novo.
// No meio da troca os dois desenhos ficam cheios, para a formiga nunca parecer transparente.
const antFocusOn=(a,type)=>!!focusFade&&focusAlpha>.02&&(focusFade.toSharp||ants.length<=150)&&type!=='queen'&&a.state!=='landing'&&!a.wings;
function drawAntFocus(a,type,sc){
  const mode=zoomDrawing;zoomDrawing=focusFade.toSharp;ctx.globalAlpha=Math.min(1,focusAlpha*2);
  try{drawAntFast(a,type,sc,a.leafCol);}finally{zoomDrawing=mode;ctx.globalAlpha=1;}
}
function render(dt, photoCapture = false) {
  const now=performance.now(),interactive=!photoCapture&&!S.visorRect&&!S.naturalizing;
  updateFocus(now,interactive);
  const settling=interactive&&zoomUntil>0&&now<zoomUntil+240;
  terrainUpgradeBudget=zoomDrawing||focusFlip?0:settling?1:Infinity;
  antSpriteBudget = settling?12:ANT_SPRITE_BUDGET; antQuickBudget = ANT_QUICK_BUDGET;
  terrainRebuildBudget = colony.observationMode === true ? 1 : 2;
  const t = S.t, day = dayFactor(), rain = colony.rain || 0;
  ECO.syncVisualSeason();
  if(!S.naturalizing) drawEnvironmentalMarkers(t);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = true;
  drawSky(day, rain);
  if (world.roomsDirty) paintRooms();
  if (world.planDirty) paintPlan();
  if (ART.waterNeeds) { paintWater(); ART.waterNeeds = false; }
  flushArt();
  const sc = scale(), V = visibleRect(), lod=graphicsLOD(sc);
  ctx.imageSmoothingQuality=zoomDrawing||lod===0?'low':qualityMode()==='high'?'high':'medium';
  ctx.setTransform(DPR * sc, 0, 0, DPR * sc, DPR * (SW / 2 - cam.x * sc), DPR * (SH / 2 - cam.y * sc));
  // O visor mantém o zoom livre: só a fotografia troca as bordas técnicas por solo natural.
  const photoPadding=!!(S.visorRect||photoCapture)&&!!photoSoilTiles;
  if(photoPadding)drawPhotoTerrainExtension(ctx,V);
  // Fora do visor, o comportamento original da câmera permanece intacto.
  else if(V.x0<0||V.x1>WW||V.y1>WH){ctx.fillStyle='#392419';if(V.x0<0)ctx.fillRect(V.x0,world.top[0]*CS,-V.x0,Math.max(0,V.y1-world.top[0]*CS));if(V.x1>WW)ctx.fillRect(WW,world.top[GW-1]*CS,V.x1-WW,Math.max(0,V.y1-world.top[GW-1]*CS));if(V.y1>WH)ctx.fillRect(V.x0,WH,V.x1-V.x0,V.y1-WH);}
  // solo + túneis
  const l=photoPadding?VIEW_LEFT:0,r=photoPadding?VIEW_RIGHT:WW,b=photoPadding?VIEW_BOTTOM:WH;
  const sx=clamp(V.x0,l,r),sy=clamp(V.y0,0,b),sw=clamp(V.x1,l,r)-sx,sh=clamp(V.y1,0,b)-sy;
  // Evita recriar o cache detalhado inteiro ao afastar a câmera em telas largas.
  const visibleTiles=Math.max(0,Math.ceil((sx+sw)/TERRAIN_BLOCK)-Math.floor(sx/TERRAIN_BLOCK))*Math.max(0,Math.ceil((sy+sh)/TERRAIN_BLOCK)-Math.floor(sy/TERRAIN_BLOCK));
  const lowTerrain=lod===0||visibleTiles>20;
  if(sw>0&&sh>0)drawTerrainView(ctx,sx,sy,sw,sh,lowTerrain);
  if(photoPadding)drawPhotoTerrainExtension(ctx,V,true);
  if(!photoPadding&&V.x0<0&&sh>0)drawTerrainEdge(ctx,true,V.x0,-V.x0,sy,sh,lowTerrain);
  drawSoilGrain(ctx,V,sc);
  if(!photoPadding&&V.x1>WW&&sh>0)drawTerrainEdge(ctx,false,WW,V.x1-WW,sy,sh,lowTerrain);
  // salas e plano (baixa resolução ampliada = manchas suaves)
  const lx = clamp(Math.floor(V.x0 / CS) - 2, 0, GW), ly = clamp(Math.floor(V.y0 / CS) - 2, 0, GH);
  const lw = clamp(Math.ceil(V.x1 / CS) + 2, 0, GW) - lx, lh = clamp(Math.ceil(V.y1 / CS) + 2, 0, GH) - ly;
  const low = img => { if (lw > 0 && lh > 0) ctx.drawImage(img, lx, ly, lw, lh, lx * CS, ly * CS, lw * CS, lh * CS); };
  ctx.globalAlpha = 0.6; low(ART.roomC);
  if (world.stats.plan) { ctx.globalAlpha = 0.32 + 0.16 * Math.sin(t * 3); low(ART.planC); }
  ctx.globalAlpha = 1;
  drawPlanOutline(V);
  // fungo
  drawFungus(V, t, photoCapture);
  drawRoomStuff(t,V);
  ECO.drawUnder(ctx, V, t);
  // água
  ctx.globalAlpha=.9;if(!COLONY_CARE.drawWashWater(ctx,low)&&(world.wet||colony.rain>.02))low(ART.waterC);ctx.globalAlpha=1;
  // cria
  for (const b of brood) if (!b.carried && b.x > V.x0 && b.x < V.x1 && b.y > V.y0 && b.y < V.y1) drawBroodFast(b, t, sc);
  // superfície
  drawGrass(ctx, V);
  drawTrail(V);
  const wind = 0.3 + rain * 0.8 + (colony.windPow || 0) * 2.2; S.plantWind = wind;
  for (const p of plants) { const px = p.x * CS,py=world.top[p.x]*CS;if(py+18<V.y0)continue;if(px > V.x0 - 100 && px < V.x1 + 100) drawFocusedObject(ctx,p,g=>drawPlantFast(g,p,t,wind,sc)); }
  for (const p of piles) {const x=p.x*CS+CS/2,y=world.top[p.x]*CS;if(x>V.x0-22&&x<V.x1+22&&y>V.y0-14&&y<V.y1+8)drawFocusedObject(ctx,p,(g,tint)=>drawPile(p,g,tint));}
  for(const seed of colony.sprouts||[])if(seed.x*CS>V.x0-16&&seed.x*CS<V.x1+16&&world.top[seed.x]*CS>V.y0-12&&world.top[seed.x]*CS<V.y1+12&&seedReady(seed)&&!seedHasVisual(seed))drawFocusedObject(ctx,seed,(g,tint)=>drawPile({x:seed.x,n:1,kind:'semente'},g,tint));
  for (const c of carcasses) { const px = c.x * CS,py=world.top[c.x]*CS-(c.drop||0),margin=25*carcassDrawScale(c); if (px > V.x0 - margin && px < V.x1 + margin&&py>V.y0-margin&&py<V.y1+margin) {ctx.save();ctx.globalAlpha*=c.fade??1;drawFocusedObject(ctx,c,(g,tint)=>drawCarcass(g,c,t,tint));ctx.restore();} }
  ECO.drawSurface(ctx, V, t);
  // Resíduos e corpos são leves e limitados; o mesmo desenho acompanha o transporte.
  for(const o of trailDebris){
    const carrier=o.claim?.phase==='carry'?o.claim.leader:null,x=carrier?carrier.x+Math.cos(carrier.h)*6:o.x,y=carrier?carrier.y-2:o.y;
    if(x<V.x0||x>V.x1||y<V.y0||y>V.y1)continue;
    ctx.save();ctx.strokeStyle='#805d37';ctx.lineWidth=1.2;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x-2,y+1);ctx.lineTo(x+3,y-1);ctx.stroke();ctx.restore();
  }
  for(const o of colonyBodies){
    const carrier=o.claim?.phase==='carry'?o.claim.leader:null,x=carrier?carrier.x+Math.cos(carrier.h)*7:o.x,y=carrier?carrier.y-2:o.y;
    if(x<V.x0-15||x>V.x1+15||y<V.y0-15||y>V.y1+15)continue;
    ctx.save();ctx.globalAlpha=.85;ctx.translate(x,y);ctx.rotate(carrier?carrier.h:0);ctx.scale(o.s*.84,o.s*.84);drawFocusedObject(ctx,o,(g,tint)=>paintDeadTint(g,tint,b=>drawAnt(b,0,0,.1,1,0,false,null,o.caste==='sol'?'soldier':'worker',0,{sleep:true,dead:true})));ctx.restore();
  }
  drawFocusLayer(now);
  // formigas
  // Correções de posição da simulação (terra depositada, rota refeita) aparecem como um deslize curto, não um salto.
  const nowR=performance.now(),dtR=Math.min(.1,Math.max(0,(nowR-(S.antRenderAt||nowR))/1000));S.antRenderAt=nowR;
  for (const original of ants) {
    const a=S.naturalizing?.workers.get(original) || original;
    const sx0=a.x,sy0=a.y;
    if(a.rx===undefined||Math.abs(a.x-a.rx)+Math.abs(a.y-a.ry)>70||a.state==='landing'||a.wings){a.rx=a.x;a.ry=a.y;}
    else if(Math.abs(a.x-a.rx)+Math.abs(a.y-a.ry)<5){a.rx=a.x;a.ry=a.y;}
    else{const k=Math.min(1,dtR*11);a.rx+=(a.x-a.rx)*k;a.ry+=(a.y-a.ry)*k;}
    a.x=a.rx;a.y=a.ry;
    try{
    if (a.x < V.x0 || a.x > V.x1 || a.y < V.y0 || a.y > V.y1) continue;
    const type = a.caste === 'sol' ? 'soldier' : a.caste === 'queen' ? 'queen' : 'worker';
    if(a.hitchHost||(typeof COLONY_CARE!=='undefined'&&COLONY_CARE.isEmerging(a)))continue;
    const blending=antFocusOn(a,type);if(blending)ctx.globalAlpha=Math.min(1,2-focusAlpha*2);
    if (a.state === 'landing' || a.wings) {ctx.setTransform(DPR*sc,0,0,DPR*sc,DPR*(SW/2-cam.x*sc),DPR*(SH/2-cam.y*sc));drawAnt(ctx, a.x, a.y, a.h, antDrawScale(a,type), antVisualGait(a), a.moving, a.carry, type, t + a.id, {chew:a.chew,tap:a.tap,leafCol:a.leafCol,morselPart:a.morselPart,wings:a.wings,flying:a.state==='landing'});}
    else if(ANT_PLANT_STATES.has(a.state)&&!antSleeping(a))drawAntFast(a,type,sc,a.leafCol);
    // Contato social de perto usa o desenho animado; de longe (formiga pequenina na tela) o sprite pronto basta.
    else if(!zoomDrawing&&a.socialActivity&&a.socialActivity.kind!=='body'&&a.socialActivity.kind!=='debris'&&!a.wp&&DPR*sc*antDrawScale(a,type)>=5&&!antWallPose(a,type)){
      ctx.setTransform(DPR*sc,0,0,DPR*sc,DPR*(SW/2-cam.x*sc),DPR*(SH/2-cam.y*sc));
      const h=Math.cos(a.h)<0?Math.PI:0;
      drawAnt(ctx,a.x,a.y,h,antDrawScale(a,type),t*4,true,a.carry,type,t+a.id,{tap:true,chew:a.chew,headOffset:Math.sin(t*5)*.15,leafCol:a.leafCol});
    }else if(type==='queen'&&!antWallPose(a,type)){
      // Rainha: desenho vetorial com giro contínuo em profundidade (o mesmo yaw suave das outras formigas,
      // sem os degraus de pose do cache de sprites), andando ou parada com respiração lenta. Uma só formiga, custo mínimo.
      ctx.setTransform(DPR*sc,0,0,DPR*sc,DPR*(SW/2-cam.x*sc),DPR*(SH/2-cam.y*sc));
      const {axis,yaw}=antSupport(a),legs=antLegsActive(a),gait=legs?antVisualGait(a):0,qs=antDrawScale(a,type);
      ctx.save();ctx.translate(a.x,a.y);ctx.rotate(axis);ctx.scale(qs,qs);
      if(legs&&!antSleeping(a))ctx.translate(0,Math.sin(gait*2)*.12);
      antModel(ctx,type,yaw,gait,legs,a.carry,t+a.id,{breath:legs?0:Math.sin(t*1.7),sleep:antSleeping(a),tap:a.tap,chew:a.chew});
      ctx.restore();
    }else drawAntFast(a, type, sc, a.leafCol);
    if(blending)drawAntFocus(a,type,sc);
    }finally{a.x=sx0;a.y=sy0;}
  }
  ctx.setTransform(DPR * sc, 0, 0, DPR * sc, DPR * (SW / 2 - cam.x * sc), DPR * (SH / 2 - cam.y * sc));
  for(const h of ants){const a=h.hitchRider;if(!a||a.dead||h.dead||h.x<V.x0||h.x>V.x1||h.y<V.y0||h.y>V.y1)continue;
    const q=antDrawScale(h,'worker'),dir=Math.cos(h.h)<0?-1:1;
    drawAnt(ctx,h.x+Math.cos(h.h)*7*q,h.y-8*q,h.h,a.s*.85,a.gait,false,null,'worker',t+a.id,{tap:true});
  }
  for(const a of reproductives){
    if(a.x<V.x0-35||a.x>V.x1+35||a.y<V.y0-35||a.y>V.y1+35)continue;
    const flying=a.state==='flying',type=a.sex==='M'?'bitu':'alate';
    ctx.setTransform(DPR*sc,0,0,DPR*sc,DPR*(SW/2-cam.x*sc),DPR*(SH/2-cam.y*sc));
    ctx.save();if(flying)ctx.globalAlpha=clamp((6-a.flightT)/1.5,0,1);
    const h=flying?a.h:Math.cos(a.h)<0?Math.PI:0;
    if(a.state==='pupa'){ctx.save();ctx.translate(a.x,a.y);ctx.rotate(a.h);drawBroodShape(ctx,'pupa',0,0,a.s*1.1,t+a.id,false);ctx.restore();}
    else if(a.state==='emerging'){const u=clamp((colony.time-a.emergeAt)/3,0,1);ctx.globalAlpha=1-u;ctx.save();ctx.translate(a.x,a.y);ctx.rotate(a.h);drawBroodShape(ctx,'pupa',0,0,a.s*1.1,t+a.id,false);ctx.restore();ctx.globalAlpha=u;drawAnt(ctx,a.x,a.y,h,a.s*(.72+.28*u),0,false,null,type,t+a.id,{wingGrowth:u});}
    else if(!flying&&antSleeping(a)){drawAnt(ctx,a.x,a.y,h,a.s,0,false,null,type,t+a.id,{sleep:true,wings:true});}
    else if(!flying){
      // Içás e bitus andando usam o mesmo sistema das operárias: inclinação nas paredes e rampas,
      // giro anatômico em profundidade e transições suaves (asas dobradas não bloqueiam a pose).
      const w=a.wings;a.wings=false;
      try{drawAntFast(a,type,sc,null,a.s);}finally{a.wings=w;}
    }
    else drawAnt(ctx,a.x,a.y,h,a.s,antVisualGait(a),antLegsActive(a),null,type,t+a.id,{wings:true,flying});
    ctx.restore();
  }
  for (const v of invaders) if (v.x > V.x0 && v.x < V.x1) drawAntFast(v, 'army', sc, null);
  ctx.setTransform(DPR * sc, 0, 0, DPR * sc, DPR * (SW / 2 - cam.x * sc), DPR * (SH / 2 - cam.y * sc));

  // Trio pequeno/médio/grande, subindo em conjunto e com fade contínuo.
  if(sc>=.65 && !S.naturalizing){
    const reduced=restReducedMotion.matches;
    ctx.save();
    for(const a of [...ants,...reproductives]){
      if(a.dead||!antSleeping(a)||a.moving||a.x<V.x0||a.x>V.x1||a.y<V.y0||a.y>V.y1)continue;
      const focus=S.eventFocus?.item===a?S.eventFocus.amount||0:0;
      const queen=a.caste==='queen',sleepScale=queen?Math.max(1,antDrawScale(a,'queen')/2):1;
      const direction=queen&&Math.cos(a.h)<0?-1:1;
      if(reduced){ctx.globalAlpha=.75;ctx.drawImage(getRestZzzSprite(),a.x+(direction<0?-23:1)*sleepScale,a.y-26*sleepScale,24*sleepScale,24*sleepScale);continue;}
      // Zzz de desenho animado: cada letra nasce perto da cabeça, sobe balançando, cresce e some.
      for(let k=0;k<3;k++){
        const ph=(t*.32+(a.id*.137)%1+k/3)%1,fade=Math.sin(Math.PI*ph)**1.4;
        if(fade<.03)continue;
        const s=1.5+ph*2.4,x=a.x+direction*(3+ph*7)*sleepScale+Math.sin(ph*TAU*1.3+k+a.id)*2.2,y=a.y-(9+ph*15)*sleepScale;
        ctx.save();ctx.globalAlpha=Math.min(1,fade*(.9+focus*.1));ctx.translate(x,y);ctx.rotate(Math.sin(t*2.6+k*1.7+a.id)*.28);
        ctx.beginPath();ctx.moveTo(-s,-s);ctx.lineTo(s,-s);ctx.lineTo(-s,s);ctx.lineTo(s,s);
        ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='rgba(70,44,24,.85)';ctx.lineWidth=1.9;ctx.stroke();
        ctx.strokeStyle='#fff6df';ctx.lineWidth=.95;ctx.stroke();ctx.restore();
      }
    }
    ctx.restore();
  }
  if (colony.rallyT > 0) for (const a of ants) if (a.caste === 'sol' && !a.reserveHidden && a.alarmT > 0 && a.x > V.x0 && a.x < V.x1) {
    ctx.fillStyle = '#d6332a'; ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('!', a.x, a.y - 14 * a.s);
  }
  ctx.setTransform(DPR * sc, 0, 0, DPR * sc, DPR * (SW / 2 - cam.x * sc), DPR * (SH / 2 - cam.y * sc));
  if (!S.naturalizing && S.follow && (ants.includes(S.follow)||reproductives.includes(S.follow))) {
    const a = S.follow;
    drawSelectionRing(ctx,a.x,a.y-2,9*antDrawScale(a,a.caste==='queen'?'queen':a.caste==='sol'?'soldier':'worker')+3,sc,.85);
  }
  for (const b of birds) {const r=22*birdDrawScale(b);if(b.x>V.x0-r&&b.x<V.x1+r&&b.y>V.y0-r&&b.y<V.y1+r)drawFocusedObject(ctx,b,g=>drawBird(g,b,t));}
  if(S.naturalizing) MF_NATURALIZAR.desenhar();
  else {drawFx(t);drawBrushPreview();}
  // céu noturno e vaga-lumes (coordenadas de mundo)
  if (day < 0.4 && !S.lowFx && V.y0<SURF*CS) {
    ctx.globalCompositeOperation = 'lighter';
    const ffB = ECO.fireflyBoost();
    for (const f of fireflies) {
      const fx2 = f.x + Math.sin(t * 0.7 + f.p) * 30, fy = SURF * CS - 30 + f.y * 0.5 + Math.cos(t * 0.9 + f.p) * 14;
      if(fx2<V.x0-6||fx2>V.x1+6||fy<V.y0-6||fy>V.y1+6)continue;
      const a = Math.min(1, (0.4 - day) * 2 * ffB) * (0.5 + 0.5 * Math.sin(t * 3 + f.p * 5));
      const gg = ctx.createRadialGradient(fx2, fy, 0, fx2, fy, 6); gg.addColorStop(0, `rgba(230,255,140,${a})`); gg.addColorStop(1, 'rgba(230,255,140,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(fx2, fy, 6, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  // camada de tela
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const night = 1 - day;
  if (night > 0.05) {
    const gs = toScreen(0, SURF * CS).y;
    const ng = ctx.createLinearGradient(0, gs - 140 * scale(), 0, gs + 40 * scale());
    ng.addColorStop(0, `rgba(16,22,52,${night * 0.42})`); ng.addColorStop(1, `rgba(16,12,30,${night * 0.14})`);
    ctx.fillStyle = ng; ctx.fillRect(0, 0, SW, SH);
  }
  if (rain > 0.02) drawRain(rain, dt);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(screenOverlay(), 0, 0);
  if(S.naturalizing) return;
  drawHandPulse();
  drawCollectionAttention(performance.now());
  drawThreatReticle();
  drawEventFocus(performance.now());
  window.MF_ACOMP?.desenhar();
  window.MF_TESOUROS?.desenhar();
  if(typeof COLONY_JOURNEY!=='undefined')COLONY_JOURNEY.drawAttention(performance.now());
  drawImportantGardenAlert(performance.now());
  drawToolCursor(t);
  drawInvalidToolTap();
}
// Sinalização ambiental: notificações textuais no nascimento do evento; setas fora da tela.
const eventSeen=new WeakMap();
let eventMarkersNow=[],eventRefreshAt=0;
function environmentalMarkers(){
  if(isObservationMode())return [];
  const now=performance.now(),list=ECO.eventMarkers();
  if(typeof COLONY_FIELDWORK!=='undefined')list.push(...COLONY_FIELDWORK.markers());
  if(colony.raid){const m=eventMarkerFor(colony.raid,[]);if(m)list.push({...m,label:'Formigas-de-correição'});}
  for(const b of birds)if(!b.gone&&b.state!=='leave'&&(b.kind!=='sabia'||b.fruit||b.state==='seedRise'))list.push({item:b,x:b.x,y:b.y-10*birdDrawScale(b),label:b.kind==='sabia'?'Sabiá-laranjeira':'Bem-te-vi',icon:'bird',priority:b.kind==='sabia'?1:3});
  for(const c of carcasses)if(c.amount>0&&c.state!=='gone'&&c.state!=='fading'){
    list.push({item:c,x:c.x*CS+CS/2,y:world.top[c.x]*CS-4*carcassDrawScale(c)-(c.drop||0),label:(c.kind==='grilo'?'Grilo':c.kind==='borboleta'?'Borboleta':'Gafanhoto')+(c.state==='rest'?' (alimento)':''),icon:c.kind,priority:2,food:true});
  }
  for(const seed of colony.sprouts||[])if(seedReady(seed))list.push({item:seed,x:seed.x*CS+CS/2,y:world.top[seed.x]*CS-2,label:'Semente no chão',icon:'leaf',priority:1,food:true});
  for(const p of piles)if(p.n>0){
    if(!eventSeen.has(p))eventSeen.set(p,now);
    if(now-eventSeen.get(p)<18000||p.kind==='fruta')list.push({item:p,x:p.x*CS+CS/2,y:world.top[p.x]*CS-3,label:p.kind==='fruta'?'Frutos':p.kind==='semente'?'Semente aguardando coleta':'Folhas',icon:p.kind==='fruta'?'fruit':'leaf',priority:1,food:true,pile:true});
  }
  return list;
}
function seedReady(seed){return !seed.done&&colony.time>=(seed.readyAt||0);}
function seedHasVisual(seed){return fx.some(f=>(f.type==='dropping'&&f.landed&&f.sx===seed.x)||(f.type==='seedfly'&&Math.round((f.tx-CS/2)/CS)===seed.x));}
function collectTappedResource(item){
  if((colony.sprouts||[]).includes(item)&&!item.done){
    item.collectRequested=true;
    if(seedReady(item))return collectLandedSeed(item);
    return true;
  }
  return prioritizeFood(item);
}
function resourceAt(w,ptype){
  const tol=clamp((ptype==='touch'?19:12)/Math.max(.2,scale())+4,5,18);
  let hit=null,dist=Infinity;
  const check=(item,x,y)=>{const d=Math.hypot(w.x-x,w.y-y);if(d<tol&&d<dist){hit=item;dist=d;}};
  for(const c of carcasses)if(['falling','rest'].includes(c.state)&&c.amount>0){const {x,y,s}=carcassVisualPosition(c),d=Math.hypot((w.x-x)/(12*s+tol),(w.y-y+(c.kind==='borboleta'?6*s:0))/((c.kind==='borboleta'?10:6)*s+tol));if(d<1&&d*tol<dist){hit=c;dist=d*tol;}}
  for(const p of piles)if(p.n>0){
    const x=p.x*CS+CS/2,y=world.top[p.x]*CS;
    for(let k=0;k<p.n;k++)check(p,x+(hash1(k*13+p.x)-.5)*16+(p.kind==='fruta'?3:0),y-1-(k%3)*1.5);
    check(p,x,y-3);
  }
  for(const seed of colony.sprouts||[])if(!seed.done){
    if(seedReady(seed))check(seed,seed.x*CS+CS/2,world.top[seed.x]*CS-2);
    for(const f of fx)if(f.type==='seedfly'&&Math.round((f.tx-CS/2)/CS)===seed.x){const u=smooth(Math.min(1,f.t/f.life));check(seed,lerp(f.x,f.tx,u),lerp(f.y,f.gy,u)+Math.sin(f.t*4)*8*(1-u));}
  }
  return hit;
}
const EVENT_GLYPHS={
  recover:'<path d="M3 20.5c1.2-2.4 3.4-3.6 6-3.6s4.8 1.2 6 3.6"/><path d="M13.2 9.6l3.4 3.4-2.2 1.4a1.8 1.8 0 0 1-2.2-.3l-.1-.1a1.8 1.8 0 0 1-.3-2.2zM15 11.3l5-5M18.6 4.9l1.6 1.6"/><path d="M4.6 13a5.2 5.2 0 0 1 5.6-5.6M8.4 5.6l1.9 1.8-1.7 1.9"/>',
  journey:'<path d="M3 19v-4a9 9 0 0 1 18 0v4Z"/><path d="M8 19v-4a4 4 0 0 1 8 0v4"/><path d="M12 2v3m-5 1 2 2m8-2-2 2"/>',
  royalHand:'<path d="M3 13h3l4 3h4a2 2 0 0 0 0-4h-3l-2-2H6l-3 2v5l6 4h6l6-4a2 2 0 0 0-2-3l-3 2"/><path d="M15 9c-1-1-5-3-5-5a2.5 2.5 0 0 1 5-1 2.5 2.5 0 0 1 5 1c0 2-4 4-5 5Z"/>',
  attention:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.4M12 16.2h.01"/>',
  grilo:'<ellipse cx="11" cy="12" rx="6" ry="3.4" transform="rotate(-18 11 12)"/><circle cx="17.5" cy="9.6" r="2.3"/><path d="m15.5 8-1-5m4 4 3-4M7 13l-3-6-2 10m7-2-4 5m8-5 3 4M7 12l6-2"/>',
  gafanhoto:'<path d="M3 14c5-3 9-6 14-5l3 2-2 3-12 2Z M8 14 5 7l-3 11m12-4-3 6m7-11 3-5m-2 5 3-2"/><circle cx="17.5" cy="10.5" r=".55"/>',
  borboleta:'<path d="M12 12C9 5 4 3 3 7c-1 3 1 6 6 7-5-1-6 4-3 6 3 1 5-3 6-6 1 3 3 7 6 6 3-2 2-7-3-6 5-1 7-4 6-7-1-4-6-2-9 5ZM12 10v8m-1-9L9 5m4 4 2-4"/>',
  bird:'<path d="M3 13c3 0 5-2 7-5 1 3 3 4 6 4l5-2-2 4c-1 4-5 6-9 6-3 0-6-1-7-4ZM9 14l3 1"/><circle cx="16.3" cy="10.2" r=".6"/>',
  branch:'<path d="M4 19 20 5M10 14V7m4 3h7M6 17H3"/>',
  insect:'<ellipse cx="12" cy="13" rx="4.2" ry="6.5"/><path d="M12 6V4M9 5 7 3m8 2 2-2M8 10 4 7m12 3 4-3M8 14H3m13 0h5M9 18l-4 3m10-3 4 3"/>',
  spider:'<ellipse cx="12" cy="14" rx="3.8" ry="5"/><circle cx="12" cy="7.5" r="2"/><path d="m9 10-4-5-2 2m12 3 4-5 2 2M8 13l-5-2m13 2 5-2M8 16l-5 3m13-3 5 3M10 18l-3 4m7-4 3 4"/>',
  pit:'<path d="M3 6h18L12 20 3 6zM7 10h10M9 14h6"/>',
  worm:'<path d="M3 17c0-5 3-9 6-9 5 0 3 8 7 8 3 0 5-4 5-8" stroke-width="3"/><path d="m7 9 2 2m5 3 2-1"/>',
  ladybug:'<path d="M5.1 12.2C5.1 7.6 8 5.5 12 5.5s6.9 2.1 6.9 6.7v2.3c0 4.3-3.1 6.5-6.9 6.5s-6.9-2.2-6.9-6.5Z M12 6v15M9 5.6C9 2.4 15 2.4 15 5.6M5.5 10 3 8m2 6H2.5m3.2 3.4L3.5 20M18.5 10 21 8m-2 6h2.5m-3.2 3.4 2.2 2.6"/><g fill="currentColor" stroke="none"><circle cx="8.5" cy="10.7" r="1.25"/><circle cx="15.5" cy="10.7" r="1.25"/><circle cx="8.4" cy="15.6" r="1.25"/><circle cx="15.6" cy="15.6" r="1.25"/><circle cx="12" cy="7.9" r=".9"/></g>',
  fly:'<ellipse cx="12" cy="14" rx="2.4" ry="5"/><circle cx="12" cy="7" r="2"/><path d="M10 11C3 4 1 10 5 14l5 2m4-5c7-7 9-1 5 3l-5 2M10 18l-4 3m8-3 4 3"/>',
  leaf:'<path d="M20 4C9 3 3 8 5 15c2 7 14 5 15-11ZM4 21l12-12"/>',
  fruit:'<path d="M12 7c-5-3-9 0-8 5 1 6 5 9 8 6 3 3 7 0 8-6 1-5-3-8-8-5ZM12 7c0-3 2-5 5-5"/>'
};
// Ícones de evento redesenhados em silhueta (mesma linguagem do ícone da formiga).
Object.assign(EVENT_GLYPHS,{
  invader:STAT_ICON.ant,
  fungus:STAT_ICON.fungus,
  trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  rest:'<path d="M4 13h7l-7 7h7M13 5h6l-6 6h6"/>',
  grilo:'<g fill="currentColor" stroke="none"><ellipse cx="10.6" cy="13.2" rx="6" ry="2.6" transform="rotate(-6 10.6 13.2)"/><circle cx="17.3" cy="12.2" r="2.2"/></g><path stroke-width="1.5" d="M8.2 13.5 5.2 8.6 2.8 15.4M12.2 15l.6 3.4M14.8 14.6l1.4 3.2"/><path stroke-width="1" d="M18.3 10.4c1.6-2.8 3.4-4 4.6-4.4M18.9 10.8c1.8-1.6 3-2 4.2-2"/>',
  gafanhoto:'<g fill="currentColor" stroke="none"><path d="M3.6 13.7c2-2.6 7.6-3.8 12.4-3 1.8.3 2 2.6.2 3.2-3.8 1.2-9.4 1.4-12.6-.2Z"/><ellipse cx="18.3" cy="11.7" rx="2.1" ry="1.9"/></g><path stroke-width="1.5" d="M8.8 12.7 6.4 7.4 4 14.7M12.4 14.5l.4 3.4M15 14.1l1.2 3.2"/><path stroke-width="1" d="M19.4 10.3l2.6-2.8"/><path stroke-width=".9" stroke="#fff" stroke-opacity=".45" d="M5.8 12.5c3-1 6.6-1.4 9.4-1"/>',
  bird:'<g fill="currentColor" stroke="none"><path d="M3 14.2c3.4-.2 5.8-2.2 7.6-4.6 1.4-1.9 3.8-2.6 5.6-1.6l1.6-.8.4 1.3 2.8 1-2.9.7c-.4 3.8-3.6 6.6-8 6.8-2.6.1-5-.7-7.1-2.8Z"/></g><path stroke-width="1.3" d="M10.8 17.6l-.6 3M13.2 17.4l.3 3"/><circle cx="16.4" cy="9.2" r=".6" fill="#fff" stroke="none"/><path stroke-width="1" stroke="#fff" stroke-opacity=".5" d="M7.6 12.8c1.8-.2 3.6-1.2 4.8-2.6"/>',
  pit:'<path d="M3 8.5h18l-7.4 10.7a2 2 0 0 1-3.2 0Z"/><path d="M6.4 11.6h11.2M9 14.8h6" stroke-dasharray="1.6 2.2"/><path stroke-width="1.3" d="m10.6 17.4-1.6-1.4M13.4 17.4l1.6-1.4"/>',
});
// Unificação: avisos com ovo, escavação e água usavam o inseto genérico como reserva.
Object.assign(EVENT_GLYPHS,{egg:STAT_ICON.egg,dig:ICON.dig,water:STAT_ICON.drop});
// O livro da história usa o mesmo traço dos menus para cada tipo de memória.
Object.assign(ICON,{egg:STAT_ICON.egg,fungus:STAT_ICON.fungus,royalHand:EVENT_GLYPHS.royalHand,journey:EVENT_GLYPHS.journey,
  snow:'<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.6 4.6 12 6.6l2.4-2M9.6 19.4l2.4-2 2.4 2"/>',
  flight:'<ellipse cx="12" cy="15.5" rx="2.1" ry="4.8"/><circle cx="12" cy="9" r="1.6"/><path d="M11 12.5C7.5 8.5 3.5 8.5 3.5 11.2s4.2 3 7.5 1.8M13 12.5c3.5-4 7.5-4 7.5-1.3s-4.2 3-7.5 1.8"/>'});
function eventGlyph(k){const glyph=Object.prototype.hasOwnProperty.call(EVENT_GLYPHS,k)&&EVENT_GLYPHS[k]||EVENT_GLYPHS.insect;return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+glyph+'</svg>';}
function drawEnvironmentalMarkers(t){
  const now=performance.now();
  if(now>=eventRefreshAt){eventRefreshAt=now+100;eventMarkersNow=environmentalMarkers();refreshEventEdges();}
  // O contorno é desenhado ao final do quadro, acima do cenário.
}
function refreshEventEdges(){
  const chosen={left:null,right:null};
  for(const m of eventMarkersNow){
    const p=toScreen(m.x,m.y);
    if(p.x>=0&&p.x<=SW&&p.y>=0&&p.y<=SH)continue;
    if(m.sign)continue; // sinais do ninho são discretos: sem seta na borda
    const side=p.x<SW/2?'left':'right',distance=Math.hypot(p.x-SW/2,p.y-SH/2);
    const score=m.priority*10000-distance;
    if(!chosen[side]||score>chosen[side].score)chosen[side]={m,p,score};
  }
  for(const side of ['left','right']){
    const b=$('eventEdge-'+side),c=chosen[side];b.hidden=!c;
    if(!c){b._marker=null;b._edgeRect=null;continue;}
    b._marker=c.m;
    // Evita forçar recálculo de layout a cada quadro; posição só muda ao redimensionar.
    const now=performance.now();if(!b._edgeRect||now>b._edgeRectAt){b._edgeRect=b.getBoundingClientRect();b._edgeRectAt=now+250;}
    const rect=b._edgeRect, bx=rect.left+rect.width/2,by=rect.top+rect.height/2;
    const angle=Math.atan2(c.p.y-by,c.p.x-bx)*180/Math.PI;
    b.style.setProperty('--event-angle',angle+'deg');
    const glyph=c.m.item?.kind==='gafanhoto'?(c.m.food?'leaf':'attention'):EVENT_GLYPHS[c.m.item?.kind]?c.m.item.kind:c.m.icon;
    const key=c.m.label+':'+glyph;
    if(b.dataset.eventKey!==key){
      b.dataset.eventKey=key;
      b.innerHTML='<span class="event-symbol">'+eventGlyph(glyph)+'</span><span class="event-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></span>';
      b.title=c.m.label;
      b.setAttribute('aria-label',eventAction(c.m.item).label+' '+c.m.label.toLowerCase()+' no cenário');
    }
  }
}
// Localização visual: um único contorno tracejado, sem pintar o objeto.
function clearEventFocus(){S.eventFocus=null;S.threatTarget=null;}
function eventFocusSize(m,sc){
  const item=m.item||{};
  let rx=9,ry=9;
  if(m.icon==='bird'){rx=20*birdDrawScale(item);ry=15*birdDrawScale(item);}
  else if(m.icon==='branch'&&item.cells?.length){const cols=item.cells.map(cx);rx=(Math.max(...cols)-Math.min(...cols)+1)*CS/2;ry=8+rx*Math.abs(Math.sin(item.ang||0));}
  else if(m.food&&carcasses.includes(item)){rx=12*carcassDrawScale(item);ry=7*carcassDrawScale(item);}
  else if(['grilo','gafanhoto'].includes(item.kind)){rx=12*hopperDrawScale(item.kind);ry=7*hopperDrawScale(item.kind);}
  else if(item.stage==='egg'||item.stage==='larva'||item.stage==='pupa'||m.icon==='ladybug'){rx=5;ry=5;}
  else if(item.kind==='borboleta'){rx=13;ry=11;}
  else if(m.icon==='fly'){rx=30;ry=15;}
  else if(m.icon==='worm'){rx=12;ry=8;}
  else if(m.pile||m.food){rx=9;ry=5;}
  else if(m.icon==='spider'){rx=item.large?24:12;ry=rx;}
  // Mínimo em pixels CSS: pequeno no cenário, legível em qualquer zoom.
  return clamp(Math.max(rx,ry)*sc+5,14,Math.max(14,Math.min(100,SW*.22,SH*.22)));
}
// Anel comum a todas as seleções: sem preenchimento, amarelo e tracejado.
function drawSelectionRing(g,x,y,r,sc=1,alpha=.82,offset=0){
  g.save();g.globalAlpha*=alpha;g.strokeStyle='#ffe8a4';g.lineWidth=1.5/sc;
  g.lineCap='round';g.setLineDash([3/sc,3/sc]);g.lineDashOffset=offset/sc;
  g.beginPath();g.arc(x,y,r,0,TAU);g.stroke();g.restore();
}
let gardenAlertCache={owner:null,at:0,areas:[]};
function drawImportantGardenAlert(now){
  if(!colony.infectionOn){gardenAlertCache={owner:null,at:0,areas:[]};return;}
  if(gardenAlertCache.owner!==colony||now-gardenAlertCache.at>450){
    const groups=new Map();
    for(const i of world.stats.gardenCells){if(world.infect[i]<20)continue;const key=world.chamberAt[i];let arr=groups.get(key);if(!arr)groups.set(key,arr=[]);arr.push(i);}
    const areas=[];for(const cells of groups.values()){
      // One compact ring per infected patch (not the entire chamber).
      const rest=new Set(cells);while(rest.size){const first=rest.values().next().value,queue=[first];rest.delete(first);
        let x0=cx(first),x1=x0,y0=cy(first),y1=y0;
        for(let j=0;j<queue.length;j++){const i=queue[j],x=cx(i),y=cy(i);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
          for(const n of [i-GW,i+GW,x>0?i-1:-1,x<GW-1?i+1:-1])if(rest.delete(n))queue.push(n);}
        areas.push({cells:queue,x:(x0+x1+1)*CS/2,y:(y0+y1+1)*CS/2,r:Math.hypot(x1-x0+1,y1-y0+1)*CS/2});
      }
    }gardenAlertCache={owner:colony,at:now,areas:areas.slice(0,12)};
  }
  const reduced=restReducedMotion.matches,sc=scale(),g=ctx,pulse=reduced?.5:.5+.5*Math.sin(now*TAU/1350);
  g.save();g.setTransform(DPR,0,0,DPR,0,0);
  for(const a of gardenAlertCache.areas){
    const p=toScreen(a.x,a.y),r=clamp(a.r*sc+4,12,Math.min(SW,SH)*.42);
    if(p.x+r<0||p.x-r>SW||p.y+r<0||p.y-r>SH)continue;
    g.globalAlpha=.52+.38*pulse;g.strokeStyle='#ffd34e';g.lineWidth=1.7;g.setLineDash([]);g.beginPath();g.arc(p.x,p.y,r+(reduced?0:pulse*1.5),0,TAU);g.stroke();
    // Place question marks just outside the upper-right rim, not far above the event.
    for(const [dx,k,phase] of [[-8,.67,0],[0,1,1],[8,.8,2]]){
      const bob=reduced?0:Math.sin(now/180+phase)*1.3;g.save();g.translate(p.x+r*.57+dx,p.y-r*.82-5+bob);g.scale(k,k);g.lineWidth=1.6;g.lineCap='round';g.beginPath();g.moveTo(-2.6,-3.8);g.bezierCurveTo(-2.6,-7,3,-7,3,-3.8);g.quadraticCurveTo(3,-1.8,0,-.2);g.lineTo(0,1.1);g.stroke();g.fillStyle='#ffd34e';g.beginPath();g.arc(0,3.8,1,0,TAU);g.fill();g.restore();
    }
  }g.restore();
}
function drawEventFocus(now){
  const f=S.eventFocus;if(!f)return;
  const m=eventMarkerFor(f.item);
  if(!m||now-f.requested>10000){S.eventFocus=null;S.eventCamera=null;return;}
  const p=toScreen(m.x,m.y);
  if(!f.start){
    if(S.eventCamera&&now-f.requested<(S.eventCamera.rate?4200:2500))return;
    if(p.x<0||p.x>SW||p.y<0||p.y>SH)return;
    f.start=now;
  }
  const elapsed=now-f.start;
  if(elapsed>=5000){S.eventFocus=null;S.eventCamera=null;return;}
  f.marker=m;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pulse=reduced?0:(1-Math.cos(elapsed/1000*Math.PI*2/1.65))*.5;
  const alpha=Math.min(1,elapsed/180,Math.max(0,(5000-elapsed)/650))*(.58+.20*pulse);
  const radius=eventFocusSize(m,scale());
  ctx.save();ctx.setTransform(DPR,0,0,DPR,0,0);
  if(!m.item?.journeyEvent&&!(m.icon==='fungus'&&m.item?.eventCell!=null&&colony.infectionOn))drawSelectionRing(ctx,p.x,p.y,radius,1,alpha,reduced?0:-elapsed*.004);
  ctx.restore();
}
// Plantas em cache: a pintura só é refeita quando folhas, crescimento ou estação mudam.
// O balanço do vento é um cisalhamento proporcional à altura (o mesmo do desenho vetorial).
const plantCache=new WeakMap();
// Deslocamento do balanço da planta numa altura y (o mesmo aplicado às folhas): bichos pousados acompanham.
function plantSwayDX(p,y){
  if(!p)return 0;const b=plantBase(p),sw=Math.sin(S.t*1.3+(p.sway||0))*(1.5+(S.plantWind||0)*4);
  return -sw*(y-b.y)/80;
}
// Movimento real de um ponto preso a uma folha: além do balanço do caule, a folha gira
// com o vento (no desenho detalhado). Bichos e formigas pousados usam o mesmo cálculo
// do desenho, para não ficarem parados enquanto a folha se mexe.
const plantWobbleOn=new WeakMap();
const PLANT_MOTION={dx:0,dy:0};
function plantLeafMotion(p,L,x,y){
  const o=PLANT_MOTION;o.dx=0;o.dy=0;if(!p)return o;
  const b=plantBase(p),wind=S.plantWind||0,sw=Math.sin(S.t*1.3+(p.sway||0))*(1.5+wind*4);
  if(!L||p.kind==='capim'){o.dx=-sw*(y-b.y)/80;return o;}
  const g=p.grow,ax=b.x+L.x*g,ay=b.y+L.y*g,vivo=plantWobbleOn.get(p);
  const w=vivo?Math.sin(S.t*2+L.x)*.05*(1+wind*3):Math.sin(-2*(p.sway||0)/1.3+L.x)*.05;
  const c=Math.cos(w),s=Math.sin(w),rx=x-ax,ry=y-ay,nx=ax+rx*c-ry*s,ny=ay+rx*s+ry*c;
  o.dx=nx-x-sw*((vivo?ay:ny)-b.y)/80;o.dy=ny-y;return o;
}
function plantSignature(p){
  let s=(p.grow*60|0)*7+((p.wetT||0)>0?3:0)+((p.bloomT||0)>0?5:0)+(ECO_VIS.tintKey|0)*11+(ECO_VIS.bloom>.3?13:0)+(ECO_VIS.winter>.6?29:0)+(ECO_VIS.autumn>.45?37:0)+(p.flowers?.length||0)*17+p.leaves.length*19;
  for(const L of p.leaves)s=(s*31+(L.hp*8|0)+(L.petal?1:0)+(ECO.leafOccupancy(p,L)?4:0))|0;
  return s;
}
function drawPlantFast(g,p,t,wind,sc){
  const ppu=zoomDrawing?(plantCache.get(p)?.ppu||2):Math.pow(2,Math.ceil(Math.log2(Math.max(1,DPR*sc))));
  plantWobbleOn.set(p,ppu>2);
  if(ppu>2)return drawPlant(g,p,t,wind);
  const sig=plantSignature(p);let c=plantCache.get(p);
  if(!c||c.sig!==sig||c.ppu!==ppu){
    let x0=-8,x1=8,y0=-8;
    for(const L of p.leaves){const r=(L.len||8)+4;x0=Math.min(x0,L.x-r);x1=Math.max(x1,L.x+r);y0=Math.min(y0,L.y-r);}
    for(const br of p.branches||[]){x0=Math.min(x0,br.x0-4,br.x1-4);x1=Math.max(x1,br.x0+4,br.x1+4);y0=Math.min(y0,br.y0-4,br.y1-4);}
    const s=p.grow,ox=(-x0)*s+6,oy=(-y0)*s+6,w=(x1-x0)*s+12,h=(-y0)*s+14;
    const canvas=c?.canvas&&c.canvas.width===Math.ceil(w*ppu)&&c.canvas.height===Math.ceil(h*ppu)?c.canvas:makeCanvas(w*ppu,h*ppu);
    const q=canvas.getContext('2d');q.setTransform(1,0,0,1,0,0);q.clearRect(0,0,canvas.width,canvas.height);
    const b=plantBase(p);q.setTransform(ppu,0,0,ppu,(ox-b.x)*ppu,(oy-b.y)*ppu);
    drawPlant(q,p,-(p.sway||0)/1.3,0);
    c={canvas,sig,ppu,ox,oy,w,h};plantCache.set(p,c);
  }
  const b=plantBase(p),sw=Math.sin(t*1.3+(p.sway||0))*(1.5+wind*4);
  g.save();g.translate(b.x,b.y);g.transform(1,0,-sw/80,1,0,0);g.drawImage(c.canvas,-c.ox,-c.oy,c.w,c.h);g.restore();
}
// A coleta tem sinal próprio: exclamação dourada, sem mira de combate.
const collectionAttention=new Map();
let collectionAttentionOwner=null;
function markCollectionAttention(item,automatic=false){
  if(collectionAttentionOwner!==colony){collectionAttention.clear();collectionAttentionOwner=colony;}
  if(!item||!Number.isFinite(item.x))return;
  const body=colonyBodies.includes(item);if(body)return;if(!Number.isInteger(item.x)||item.x<0||item.x>=GW)return;
  if(!body&&!piles.includes(item)&&!(colony.sprouts||[]).includes(item)&&!carcasses.includes(item))return;
  if(item.done){const landed=piles.findLast(p=>p.x===item.x&&p.kind==='semente'&&p.n>0);if(landed)item=landed;}
  collectionAttention.delete(item);
  if(collectionAttention.size>=24)collectionAttention.delete(collectionAttention.keys().next().value);
  collectionAttention.set(item,{at:performance.now(),reminded:automatic});
}
function drawFocusedObject(g,item,paint){
  const f=collectionAttentionOwner===colony&&collectionAttention.get(item),age=f?performance.now()-f.at:Infinity;
  const reduced=restReducedMotion.matches;
  const tint=age>=0&&age<2200?Math.min(1,age/100,(2200-age)/400)*(reduced?.48:.22+.76*(.5+.5*Math.cos(age*TAU/780))):0;
  paint(g,tint);
}
// Bounds in world units; transform the same local geometry as the renderer.
function attentionRect(b,x,y,angle,sx,sy,left,top,right,bottom){
  const c=Math.cos(angle),s=Math.sin(angle);
  for(const xx of [left,right])for(const yy of [top,bottom]){
    const px=x+xx*sx*c-yy*sy*s,py=y+xx*sx*s+yy*sy*c;
    b.left=Math.min(b.left,px);b.right=Math.max(b.right,px);b.top=Math.min(b.top,py);b.bottom=Math.max(b.bottom,py);
  }
  return b;
}
function collectionAttentionBounds(item,insect,body){
  const b={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
  if(insect){
    const p=carcassVisualPosition(item),angle=carcassVisualAngle(item,p);
    const rect=item.kind==='borboleta'?[-15,-19,11,3]:item.kind==='spider'?[-9,-7,6,4]:[-14,-10,15,5];
    return attentionRect(b,p.x,p.y,angle,p.s,p.s,...rect);
  }
  if(body){
    const carrier=item.claim?.phase==='carry'?item.claim.leader:null;
    const x=carrier?carrier.x+Math.cos(carrier.h)*7:item.x,y=carrier?carrier.y-2:item.y,s=item.s*.84;
    return attentionRect(b,x,y,(carrier?carrier.h:0)+.1,s,s,-10,-8,12,5);
  }
  const x=item.x*CS+CS/2,y=world.top[item.x]*CS;
  if(!piles.includes(item)){
    // A flying seed's marker must follow the actual seed rather than its destination.
    const f=fx.find(f=>f.type==='seedfly'&&Math.round((f.tx-CS/2)/CS)===item.x);
    if(f){const t=smooth(Math.min(1,f.t/f.life));return attentionRect(b,lerp(f.x,f.tx,t),lerp(f.y,f.gy,t)+Math.sin(f.t*4)*8*(1-t),0,1,1,-7,-8,7,4);}
    return attentionRect(b,x,y-2,0,1,1,-4,-4,4,3);
  }
  const n=Math.max(1,item.n);
  for(let k=0;k<n;k++){
    const px=x+(hash1(k*13+item.x)-.5)*16,py=y-1-(k%3)*1.5,angle=-.4+hash1(k*7)*.8+(k%2?Math.PI:0);
    if(item.kind==='semente')attentionRect(b,px,py,angle,1,1,-2.8,-2.5,2.8,2);
    else if(item.kind==='fruta')attentionRect(b,px,py,angle,1,1,...(item.fragmented?[-2.5,-4.5,4.5,2]:[-.7,-3.5,6.7,3.5]));
    else if(item.fragmented)attentionRect(b,px,py,angle,.5+hash1(k*11+item.x)*.15,.54+hash1(k*19+item.x)*.12,-.5,-3.5,6.5,3);
    else attentionRect(b,px,py,angle,1,1,-.5,-5,11.5,5);
  }
  return b;
}
function drawCollectionAttention(now){
  if(collectionAttentionOwner!==colony){collectionAttention.clear();collectionAttentionOwner=colony;return;}
  if(!collectionAttention.size)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,g=ctx;
  g.save();g.setTransform(DPR,0,0,DPR,0,0);
  for(const [item,f] of collectionAttention){
    const insect=carcasses.includes(item)&&item.amount>0&&['falling','rest'].includes(item.state);
    const body=colonyBodies.includes(item);if(body){collectionAttention.delete(item);continue;}const live=insect||piles.includes(item)&&item.n>0||(colony.sprouts||[]).includes(item)&&!item.done;
    if(!live){collectionAttention.delete(item);continue;}
    let age=now-f.at;
    if(age>=2200){
      if(!f.reminded&&age<5200)continue;
      if(!f.reminded&&piles.includes(item)&&requestedPiles.has(item)&&!ants.some(a=>!a.dead&&a.pile===item&&a.job==='forage')){
        f.reminded=true;f.at=now;age=0;
      }else{collectionAttention.delete(item);continue;}
    }
    const bounds=collectionAttentionBounds(item,insect,body);
    const p=toScreen((bounds.left+bounds.right)/2,bounds.top);
    if(p.x<-45||p.x>SW+45||p.y<-55||p.y>SH+55)continue;
    const fade=Math.min(1,age/130,(2200-age)/420)*(f.reminded?.72:1);
    const pulse=reduced?.5:(1-Math.cos(age*TAU/1050))*.5;
    // Lowest point of the three animated glyphs is at most 16px below the anchor.
    // Keep a separate 6px breathing gap, independent of world zoom.
    const y=p.y-13-(reduced?0:pulse*1.5);
    g.save();
    g.globalAlpha=fade;g.fillStyle='#ffcb35';
    for(const [dx,dy,k,angle,phase] of [[-13,3,.56,-.23,0],[0,-4,1,0,1.2],[13,2,.76,.26,2.4]]){
      const bob=reduced?0:Math.sin(age/155+phase)*2.6;
      g.save();g.translate(p.x+dx,y+dy+bob);g.rotate(angle);g.scale(k,k);
      g.beginPath();g.moveTo(-2.5,-10);g.lineTo(2.5,-10);g.lineTo(1.65,3);g.lineTo(-1.65,3);g.closePath();g.fill();
      g.beginPath();g.arc(0,7.5,2.25,0,TAU);g.fill();g.restore();
    }
    g.restore();
  }
  g.restore();
}
function drawHandPulse(){
  const f=S.handPulse;if(!f)return;const t=(performance.now()-f.at)/780;if(t>=1){S.handPulse=null;return;}
  const p=toScreen(f.x,f.y);ctx.save();ctx.setTransform(DPR,0,0,DPR,0,0);ctx.strokeStyle='rgba(247,217,130,'+(.65*(1-t))+')';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(p.x,p.y,5+14*t,0,TAU);ctx.stroke();ctx.restore();
}
// Usa a identidade do objeto, nunca o texto do aviso ou outro animal parecido.
function eventMarkerFor(item,list=eventMarkersNow){
  if(!item||item.gone||item.dead||item.done||item.leaving)return null;
  if(item.fieldEvent)return typeof COLONY_FIELDWORK!=='undefined'?COLONY_FIELDWORK.marker(item):null;
  if(item.journeyEvent)return typeof COLONY_JOURNEY!=='undefined'?COLONY_JOURNEY.marker(item):null;
  if(item===colony.raid||item.raidEvent){
    const v=invaders.find(a=>!a.dead&&!a.gone&&a.state==='in')||invaders.find(a=>!a.dead&&!a.gone);
    if(v)return {item,x:v.x,y:v.y-2,icon:'invader',priority:4};
    if(item===colony.raid){const i=surfCell(item.side);return {item,x:cx(i)*CS+CS/2,y:antFloorY(i),icon:'invader',priority:4};}
  }
  if(item.royalCare)return queen&&queen.id===item.queenId&&COLONY_CARE.royalOpportunity(queen)&&COLONY_CARE.action({kind:'ant',ref:queen})?{item,x:queen.x,y:queen.y,icon:'royalHand',priority:1}:null;
  if(item.broodCare){const b=item.ref;return b&&b.type===item.stage&&COLONY_CARE.action({kind:'brood',ref:b})?{item,x:b.x,y:b.y,icon:'ant',priority:1}:null;}
  if(item.waterEvent){const a=COLONY_CARE.waterEventAction(item);return a?{item,x:cx(a.i)*CS+CS/2,y:cy(a.i)*CS+CS/2,icon:'ant'}:null;}
  if(item.cleanEvent){const p=COLONY_CARE.cleanMarker(item.eventCell);return p?{item,...p,icon:'trash'}:null;}
  if(item.fungusCare){const origin=item.eventCell;const i=world.infect[origin]>0?origin:world.stats.gardenCells.find(j=>world.infect[j]>0&&world.chamberAt[j]===world.chamberAt[origin])??world.stats.gardenCells.find(j=>world.infect[j]>0);if(i==null)return null;item.eventCell=i;return {item,x:cx(i)*CS+CS/2,y:cy(i)*CS+CS/2,icon:'fungus'};}
  if(item.eventCell!=null){const i=item.eventCell;if(i<0||i>=NCELL||world.cell[i]!==DUG||(item.icon==='fungus'&&world.infect[i]<=0))return null;return {item,x:cx(i)*CS+CS/2,y:cy(i)*CS+CS/2,icon:item.icon||'fungus'};}
  if(worms.includes(item)&&item.state!=='gone'&&Number.isFinite(item.x)&&Number.isFinite(item.y))return {item,x:item.x,y:item.y,icon:'worm',priority:item.inGallery?3:2};
  const live=ECO.focusMarker(item);if(live)return live;
  if(carcasses.includes(item)&&item.amount>0&&['rest','falling'].includes(item.state)){const p=carcassVisualPosition(item);return {item,x:p.x,y:p.y-(item.kind==='borboleta'?6*p.s:0),icon:item.kind,food:true};}
  if((colony.sprouts||[]).includes(item)&&seedReady(item))return {item,x:item.x*CS+CS/2,y:world.top[item.x]*CS-2,icon:'leaf',food:true};
  if(antSleeping(item)&&!item.dead&&ants.includes(item))return {item,x:item.x,y:item.y-3,icon:'rest'};
  if(invaders.includes(item)&&!item.dead&&!item.gone)return {item,x:item.x,y:item.y-2,icon:'invader'};
  if(birds.includes(item)&&!item.gone&&item.state!=='leave')return {item,x:item.x,y:item.y-10*birdDrawScale(item),icon:'bird'};
  if(plants.includes(item))return {item,x:item.x*CS+CS/2,y:world.top[item.x]*CS-20,icon:'leaf'};
  if(piles.includes(item)&&item.n>0)return {item,x:item.x*CS+CS/2,y:world.top[item.x]*CS-3,icon:item.kind==='fruta'?'fruit':'leaf',food:true,pile:true};
  if(fx.includes(item)&&item.type==='seedfly'){
    const u=smooth(Math.min(1,item.t/item.life));
    return {item,x:lerp(item.x,item.tx,u),y:lerp(item.y,item.gy,u)+Math.sin(item.t*4)*8*(1-u),icon:'leaf'};
  }
  if(fx.includes(item)&&item.type==='dropping')return {item,x:item.x,y:item.y,icon:'leaf'};
  // Uma semente continua localizável após sua animação de voo terminar.
  if(item.type==='seedfly'&&Number.isFinite(item.tx)){const x=clamp(Math.round((item.tx-CS/2)/CS),1,GW-2),seed=(colony.sprouts||[]).find(s=>s.x===x&&!s.done);if(seed&&seedReady(seed))return eventMarkerFor(seed);}
  return null;
}
function isThreatEvent(m){
  if(m?.item?.kind==='sabia')return false;
  if(!m||m.food)return false;
  if(['grilo','gafanhoto'].includes(m.item?.kind))return !!(m.item.feeding||m.item.marked>0);
  return ['pit','spider','swarm','bird','fly','branch','invader'].includes(m.item?.kind)||['pit','spider','bird','fly','branch','invader'].includes(m.icon)||(m.item?.kind==='worm'&&m.item.inGallery);
}
// Reutiliza a mira original das formigas-de-correição para todas as ameaças.
function paintThreatReticle(g,x,y,t,alpha=1){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)t=0;
  g.save();g.globalAlpha*=alpha;
  const pr=10+Math.sin(t*10)*2;
  g.strokeStyle='rgba(220,40,30,0.9)';g.lineWidth=1.6;
  g.beginPath();g.arc(x,y,pr,0,TAU);g.stroke();
  g.beginPath();
  for(let k=0;k<4;k++){
    const a=k*Math.PI/2+t;
    g.moveTo(x+Math.cos(a)*(pr-3),y+Math.sin(a)*(pr-3));
    g.lineTo(x+Math.cos(a)*(pr+4),y+Math.sin(a)*(pr+4));
  }
  g.stroke();g.restore();
}
function markThreat(item,x,y){
  S.threatTarget={item,x,y,at:performance.now()};
}
function drawThreatReticle(){
  const now=performance.now(),f=S.eventFocus,d=S.threatTarget,t=S.t,sc=scale();
  ctx.save();ctx.setTransform(DPR*sc,0,0,DPR*sc,DPR*(SW/2-cam.x*sc),DPR*(SH/2-cam.y*sc));
  // Mesmo comportamento anterior: as invasoras marcadas mantêm a mira durante o chamado.
  const marked=new Set();
  for(const v of invaders)if(v.marked>0&&!v.dead&&!v.gone){paintThreatReticle(ctx,v.x,v.y-2,t);marked.add(v);}
  for(const h of hoppers)if(h.marked>0&&!h.gone&&!h.leaving){paintThreatReticle(ctx,h.x,h.y-3.5*hopperDrawScale(h.kind),t);marked.add(h);}
  let m=null,elapsed=0;
  if(d){
    elapsed=(now-d.at)/1000;
    if(elapsed>=2.1)S.threatTarget=null;
    else if(d.item?.gone||d.item?.leaving)S.threatTarget=null;
    else if(!marked.has(d.item))m=eventMarkerFor(d.item)||{x:d.x,y:d.y};
  }
  // Localizar com Ver não ativa a mira de combate.
  if(m){
    const p=toScreen(m.x,m.y);
    if(p.x>=0&&p.x<=SW&&p.y>=0&&p.y<=SH)paintThreatReticle(ctx,m.x,m.y,t,Math.min(1,Math.max(0,(2.1-elapsed)*3)));
  }
  ctx.restore();
}
function navigateToEvent(m){
  if(!m||S.mode!=='play'||!$('modal').hidden||COLONY_CARE.isCleaning())return false;
  const live=eventMarkerFor(m.item);if(!live)return false;m=live;
  closeHudStat(false);hideInspect();clearEventFocus();resetHandTaps();S.zoomTarget=0;
  // No Modo Observação a câmera viaja devagar e com pouco zoom, para quem assiste acompanhar o caminho.
  if(isObservationMode()){const zObs=clamp(Math.max(cam.z,1.15),camZMin(),Math.max(camZMin(),1.6));S.eventCamera={x:m.x,y:m.y,z:zObs,rate:2.3};}
  else S.eventCamera={x:m.x,y:m.y,z:m.item?.waterEvent||m.item?.fieldEvent||m.item?.journeyEvent?Math.max(cam.z,2.5):m.item?.stage||m.icon==='ladybug'||(m.food&&!carcasses.includes(m.item)&&!m.pile)?Math.max(cam.z,2.5):m.plant?Math.max(cam.z,1.8):cam.z};
  S.eventFocus={item:m.item,icon:m.item?.kind==='gafanhoto'?(m.food?'leaf':'attention'):EVENT_GLYPHS[m.item?.kind]?m.item.kind:m.icon,requested:performance.now(),start:0,threat:isThreatEvent(m),marker:m};
  // A câmera não modifica tarefas, alvos ou prioridade de coleta.
  // Semente ainda não solicitada: o sinalizador só localiza. O toque no chão decide coletar.
  audioInit();sfx('uiDrop');return true;
}
function focusEnvironmentalEvent(b){const m=b._marker;if(m)performEventAction(m.item);}
function resetEventMarkers(){
  toastQ=toastQ.filter(q=>!q.target&&q.iconKey!=='tasks');for(const m of $('toast').querySelectorAll('.locatable,.tip-toast'))m.remove();
  S.eventCamera=null;clearEventFocus();S.handPulse=null;eventMarkersNow=[];eventRefreshAt=0;
  for(const side of ['left','right']){const b=$('eventEdge-'+side);b.hidden=true;b._marker=null;}
}

function drawInvalidToolTap() {
  const mark = S.invalidToolTap; if (!mark) return;
  const p = (performance.now() - mark.at) / 550;
  if (p >= 1) { S.invalidToolTap = null; return; }
  const screen = toScreen(mark.x, mark.y), r = 9 + p * 4;
  ctx.save(); ctx.setTransform(DPR,0,0,DPR,0,0); ctx.translate(screen.x,screen.y); ctx.globalAlpha=1-p;
  ctx.fillStyle='#f8ecd8'; ctx.strokeStyle='#963d33';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();ctx.stroke();
  ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-3.5,-3.5);ctx.lineTo(3.5,3.5);ctx.moveTo(3.5,-3.5);ctx.lineTo(-3.5,3.5);ctx.stroke();ctx.restore();
}
// papel granulado + vinheta numa única imagem pronta (blend normal, barato)
function screenOverlay() {
  const key = canvas.width + 'x' + canvas.height + (S.lowFx ? 'L' : '');
  if (S.overlay && S.overlayKey === key) return S.overlay;
  const c = makeCanvas(canvas.width, canvas.height), g = c.getContext('2d');
  if (!S.lowFx) {
    if (!S.grainTex) {
      const src = ART.paper.getContext('2d').getImageData(0, 0, 256, 256), d = src.data;
      const out = new ImageData(256, 256), o = out.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = d[i];
        if (v < 128) { o[i] = 50; o[i + 1] = 32; o[i + 2] = 14; o[i + 3] = (128 - v) * 0.36; }
        else { o[i] = 255; o[i + 1] = 248; o[i + 2] = 230; o[i + 3] = (v - 128) * 0.16; }
      }
      S.grainTex = makeCanvas(256, 256); S.grainTex.getContext('2d').putImageData(out, 0, 0);
    }
    g.fillStyle = g.createPattern(S.grainTex, 'repeat');
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.fillRect(0, 0, SW, SH);
  }
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const v = g.createRadialGradient(SW / 2, SH / 2, Math.min(SW, SH) * 0.35, SW / 2, SH / 2, Math.max(SW, SH) * 0.75);
  v.addColorStop(0, 'rgba(40,20,5,0)'); v.addColorStop(1, 'rgba(40,20,5,0.32)');
  g.fillStyle = v; g.fillRect(0, 0, SW, SH);
  S.overlay = c; S.overlayKey = key;
  return c;
}
// formigas do jogo: cada pose é desenhada uma vez e depois só carimbada
const antCache = new Map();let antCacheBytes=0;
function antCacheLimit(){return (qualityMode()==='eco'?12:qualityMode()==='high'?40:28)*1048576;}
// Cria em sprites: poucas variações (tipo, fome, 6 quadros de respiração) por nível de zoom.
const broodCache = new Map();
function drawBroodFast(b, t, sc) {
  const s = 1.15, ppu = zoomDrawing?2:Math.min(16, Math.pow(2, Math.ceil(Math.log2(Math.max(1, DPR * sc * s)))));
  const hungry = b.type === 'larva' && b.hunger > 1, fr = b.type === 'larva' ? ((Math.floor((t + (b.ox || 0)) * 2.9) % 6) + 6) % 6 : 0;
  const key = b.type + (hungry ? '!' : '') + fr + '|' + ppu;
  let c = broodCache.get(key);
  if (!c) {
    if (broodCache.size > 240) broodCache.clear();
    c = makeCanvas(12 * ppu, 10 * ppu); const g = c.getContext('2d');
    g.setTransform(ppu, 0, 0, ppu, 6 * ppu, 5.5 * ppu);
    drawBroodShape(g, b.type, 0, 0, 1, fr / 6 * TAU / 3, hungry); broodCache.set(key, c);
  }
  const breath=b.type==='egg'||restReducedMotion.matches?0:Math.sin(t*TAU/2.8+(b.ox||0))*.025;
  const sx=s*(1+breath*.55),sy=s*(1+breath);
  if(b.type==='pupa'||b.type==='egg'){
    // Ângulo estável derivado dos offsets já salvos; não muda a biologia nem a posição da cria.
    const angle=(b.ox||0)*.82+(b.oy||0)*.53;
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(angle);ctx.drawImage(c,-6*sx,-5.5*sy,12*sx,10*sy);ctx.restore();
  }else ctx.drawImage(c,b.x-6*sx,b.y-5.5*sy,12*sx,10*sy);
}
// Relógio visual independente da lógica da colônia: pernas nunca congelam em repouso.
const antVisualGaits = new WeakMap();
function antSleeping(a){
  if(!a||a.dead)return false;
  // A rainha não usa as filas de repouso das operárias: seu próprio estado real
  // decide a pose. Pausar o jogo, por si só, nunca faz a rainha dormir.
  if(a.caste==='queen')return !!a.restVisit?.arrived||!colony.founding&&!a.wings&&
    a.state!=='landing'&&a.state!=='shed'&&a.royalActivity==='Em repouso'&&
    !a.wp&&!a.moving&&!a.turning&&!a.chew&&!a.tap&&!a.carry&&
    a.royalEscape==null&&!(a.alarmT>0)&&!(colony.alarm>0)&&
    colony.time>=(a.royalActivityUntil||0)&&
    colony.time-(a.lastStepAt??-Infinity)>=.3;
  return !!(a.reserveHidden||a.restVisit?.arrived||a.brain?.microRestUntil>colony.time);
}
function careAntMotion(){return S.paused&&!restReducedMotion.matches&&((typeof COLONY_CARE!=='undefined'&&COLONY_CARE.isCleaning())||(typeof PASTIMES!=='undefined'&&PASTIMES.isGardenCut()));}
function antLegsActive(a){return (a.working||!S.paused||careAntMotion())&&!a.webTrap&&!a.hitchHost&&!antSleeping(a)&&(a.moving||a.turning||colony.time-(a.lastStepAt??-Infinity)<.12);}
// Movimento só de apresentação: não altera posição, rotas, relógio ou save.
function careAntOffset(a){return careAntMotion()&&a.moving&&antLegsActive(a)?Math.sin(S.t*3.1+(a.id||0)*.7)*.8:0;}
function antVisualGait(a) {
  if(a.working) return a.gait||0;
  const now=S.t, raw=Number.isFinite(a.gait)?a.gait:0;
  let pose=antVisualGaits.get(a);
  if(!pose){pose={phase:raw,last:now,raw};antVisualGaits.set(a,pose);}
  const dt=clamp(now-pose.last,0,.08),delta=Math.max(0,raw-pose.raw);
  if(careAntMotion()&&antLegsActive(a)){
    pose.phase+=dt*clamp(pose.rate||13,5,24);
  }else if(!S.paused&&antLegsActive(a)){
    // Em telas de 60 a 120 Hz há quadros entre passos da simulação.
    // Só a distância realmente percorrida deve avançar as pernas.
    const rate=delta>0&&dt>0?clamp(delta/dt,2,30):0;
    if(rate>0)pose.rate=rate;
    pose.phase+=delta;
  }
  pose.last=now;pose.raw=raw;
  return ((pose.phase%TAU)+TAU)%TAU;
}
const SPR_X = 13, SPR_Y = 15, SPR_W = 29, SPR_H = 20;
const ANT_PITCH_LEVELS=[0,.5,1,1.45];
// Quadro do cache para giro (pose 0–8), passada (0–8) e nível de inclinação (0–3).
function antPoseFrame(pose,phase,lvl){return lvl>0?200+(lvl-1)*81+pose*9+phase:pose===0&&phase<9?phase:16+pose*9+phase;}
// Orçamento de sprites novos por quadro: acima dele a formiga é pintada direto em vetor (mesmo desenho),
// sem criar canvas. Evita a avalanche de alocações (e travadas de memória) ao aproximar a câmera.
const ANT_SPRITE_BUDGET=24;let antSpriteBudget=ANT_SPRITE_BUDGET;
// Esboços rápidos: quando o orçamento acaba (ex.: logo ao abrir o jogo), em vez de desenhar cada
// formiga em vetor a cada quadro, gera uma versão menor em cache, trocada pela nítida logo depois.
let antTightUntil=0;
function antCacheTight(){const now=performance.now();if(antCacheBytes>antCacheLimit()*.9)antTightUntil=now+6000;return now<antTightUntil;}
const ANT_QUICK_BUDGET=64;let antQuickBudget=ANT_QUICK_BUDGET;
const ANT_DIRECT={direct:true,type:'',frame:0,carry:null,leafCol:null,morselPart:null,sleeping:false,fragmented:false};
function antFrameDraw(g,type,frame,carry,leafCol,morselPart,sleeping,fragmented){
  const moving = frame < 8;
  // 200+: mesmas 81 poses de giro, em três níveis de inclinação dorsal (subida e descida em paredes).
  if(frame>=200){const k=frame-200,lvl=Math.floor(k/81)+1,r=k%81,phase=r%9;drawAntTurnFrame(g,type,Math.floor(r/9),carry,leafCol,phase*TAU/8,phase<8,morselPart,sleeping,fragmented,ANT_PITCH_LEVELS[lvl]);}
  else if(frame>=16){const k=frame-16,phase=k%9;drawAntTurnFrame(g,type,Math.floor(k/9),carry,leafCol,phase*TAU/8,phase<8,morselPart,sleeping,fragmented);}else drawAnt(g, 0, 0, 0, 1, (frame % 8) / 8 * TAU, moving, carry, type, frame * 0.7, { leafCol,morselPart,sleep:sleeping,fragmented });
}
// Desenha o resultado de antSprite com a transformação já aplicada em ctx (unidades de sprite).
function blitAnt(spr,ppu){
  // Tamanho de destino explícito: um sprite de resolução menor (reaproveitado) é ampliado no lugar certo.
  if(!spr.direct){ctx.drawImage(spr,-SPR_X*ppu,-SPR_Y*ppu,SPR_W*ppu,SPR_H*ppu);return;}
  const m=ctx.getTransform();ctx.setTransform(m.a*ppu,m.b*ppu,m.c*ppu,m.d*ppu,m.e,m.f);
  antFrameDraw(ctx,spr.type,spr.frame,spr.carry,spr.leafCol,spr.morselPart,spr.sleeping,spr.fragmented);
}
const SPR_PPU_LEVELS=[1,2,3,4,6,8,12,16];
function antSpriteKey(type,frame,carry,leafCol,ppu,morselPart,sleeping,fragmented){return type + '|' + frame + (sleeping?'|sleep':'') + '|' + (carry || '') + '|' + (leafCol || '') + '|' + ppu+'|'+(carry==='morsel'?(morselPart||'body'):'')+(fragmented?'|fragment':'');}
function antSprite(type, frame, carry, leafCol, ppu, morselPart=null, sleeping=false,fragmented=false) {
  let cacheKey=antSpriteKey(type,frame,carry,leafCol,ppu,morselPart,sleeping,fragmented);
  let c = antCache.get(cacheKey);
  if (c) {antCache.delete(cacheKey);antCache.set(cacheKey,c);return c;}
  // Sob pressão de memória, os sprites novos saem um nível mais leves (um pouco mais "pixelados"),
  // em vez de expulsar o cache inteiro a cada quadro.
  const li=SPR_PPU_LEVELS.indexOf(ppu);
  if(li>1&&antCacheBytes>antCacheLimit()*.72){const low=SPR_PPU_LEVELS[li-1],k2=antSpriteKey(type,frame,carry,leafCol,low,morselPart,sleeping,fragmented),c2=antCache.get(k2);if(c2)return c2;ppu=low;cacheKey=k2;}
  if(zoomDrawing||antSpriteBudget<=0){
    // Se o mesmo desenho já está pronto em alta resolução, também serve.
    for(let k=SPR_PPU_LEVELS.indexOf(ppu)+1;k<SPR_PPU_LEVELS.length;k++){
      const ready=antCache.get(antSpriteKey(type,frame,carry,leafCol,SPR_PPU_LEVELS[k],morselPart,sleeping,fragmented));
      if(ready)return ready;
    }
  }
  if(antSpriteBudget<=0){
    // Sem orçamento neste quadro: reaproveita a mesma pose numa resolução menor já pronta.
    for(let k=SPR_PPU_LEVELS.indexOf(ppu)-1;k>=0;k--){const c3=antCache.get(antSpriteKey(type,frame,carry,leafCol,SPR_PPU_LEVELS[k],morselPart,sleeping,fragmented));if(c3)return c3;}
    const lq=SPR_PPU_LEVELS.indexOf(ppu);
    if(antQuickBudget>0&&lq>0){
      antQuickBudget--;const q=SPR_PPU_LEVELS[Math.max(0,lq-2)],kq=antSpriteKey(type,frame,carry,leafCol,q,morselPart,sleeping,fragmented),bq=SPR_W*SPR_H*q*q*4;
      if(antCacheBytes+bq<=antCacheLimit()&&antCache.size<1800){const cq=makeCanvas(SPR_W*q,SPR_H*q),gq=cq.getContext('2d');gq.setTransform(q,0,0,q,SPR_X*q,SPR_Y*q);antFrameDraw(gq,type,frame,carry,leafCol,morselPart,sleeping,fragmented);antCache.set(kq,cq);antCacheBytes+=cq.width*cq.height*4;return cq;}
    }
    const d=ANT_DIRECT;d.type=type;d.frame=frame;d.carry=carry;d.leafCol=leafCol;d.morselPart=morselPart;d.sleeping=sleeping;d.fragmented=fragmented;return d;}
  antSpriteBudget--;
  const bytes=SPR_W*SPR_H*ppu*ppu*4;
  while(antCache.size&&(antCache.size>=1800||antCacheBytes+bytes>antCacheLimit())){const key=antCache.keys().next().value,old=antCache.get(key);antCacheBytes-=old.width*old.height*4;antCache.delete(key);old.width=0;old.height=0;}
  c = makeCanvas(SPR_W * ppu, SPR_H * ppu);
  const g = c.getContext('2d');
  g.setTransform(ppu, 0, 0, ppu, SPR_X * ppu, SPR_Y * ppu);
  antFrameDraw(g,type,frame,carry,leafCol,morselPart,sleeping,fragmented);
  antCache.set(cacheKey, c);antCacheBytes+=c.width*c.height*4;
  return c;
}
// Formiga em qualquer ângulo (subindo nas plantas) reaproveitando os sprites de perfil.
function drawAntRotated(a, type, sc, h, flip, scale, sleeping = false) {
  const px = DPR * sc * (scale ?? antDrawScale(a,type)), ppu = spritePPU(px);
  const active = antLegsActive(a); let f = ((Math.floor(antVisualGait(a) / TAU * 8) % 8) + 8) % 8; if (!active) f += 8; if (sleeping) f = 8;
  const spr = antSprite(type, f, a.carry, ['leaf','petal','fruit','morsel'].includes(a.carry)?a.leafCol:null, ppu, a.carry === 'morsel' ? a.morselPart : null, sleeping);
  const k = px / ppu, co = Math.cos(h) * k, si = Math.sin(h) * k, fl = flip ? -1 : 1;
  const drift=careAntOffset(a);
  ctx.setTransform(co, si, -si * fl, co * fl, DPR * (SW / 2 + (a.x+Math.cos(a.h)*drift - cam.x) * sc), DPR * (SH / 2 + (a.y+Math.sin(a.h)*drift - cam.y) * sc));
  blitAnt(spr, ppu);
}
// Usa a direção real do deslocamento (waypoint) para não inclinar a formiga durante giros no plano.
function antClimbsVisually(a){
  const s=Math.abs(Math.sin(a.h));if(s<.3)return false;
  // Parada (comendo, cortando, tocando antenas), fica de pé no chão; só gira quando anda.
  // Dentro dos túneis a última pose é mantida nas pausas curtas, sem "pular" de desenho.
  if(!a.wp||!a.moving)return world.cell[a.ci]===DUG&&!!a.climbVis;
  const dx=a.wx-a.x,dy=a.wy-a.y;if(dx*dx+dy*dy<=.01)return world.cell[a.ci]===DUG&&!!a.climbVis;
  return a.climbVis=world.cell[a.ci]===DUG||Math.abs(dy)>Math.abs(dx)*.45;
}
// Eixo de apoio sem orientação: a inversão de sentido usa poses anatômicas, não rotação de 180°.
const antSupportPose=new WeakMap(),antWallPoses=new WeakMap(),antTravelPoses=new WeakMap();
// Conjuntos fixos (evitam recriar arrays em cada formiga, a cada quadro) e saída reutilizável.
const ANT_PLANT_STATES=new Set(['climb','down','cut']),ANT_NOWALL_STATES=new Set(['climb','down','cut','landing']);
const TINT_CARGO=new Set(['leaf','petal','fruit','morsel','seed']),TINT_CARGO_SUPPORT=new Set(['leaf','petal','fruit','morsel']);
const ANT_SUPPORT_OUT={axis:0,yaw:0};
function antWallPose(a,type){
  if(antSleeping(a)||ANT_NOWALL_STATES.has(a.state)||a.wings)return null;
  const i=a.ci,j=a.wp?a.nci:i,cur=cellAt(a.x,a.y);
  const dx=a.wp?a.wx-a.x:0,dy=a.wp?a.wy-a.y:0;
  const routeV=a.wp&&Number.isInteger(j)&&j!==i&&Math.abs(cy(j)-cy(i))>Math.abs(cx(j)-cx(i));
  const routeH=a.wp&&Number.isInteger(j)&&j!==i&&Math.abs(cx(j)-cx(i))>Math.abs(cy(j)-cy(i));
  const movingY=Math.abs(dy)>Math.max(.2,Math.abs(dx)*1.15);
  let p=antWallPoses.get(a);
  if(!(routeV||!routeH&&movingY||!routeH&&!a.wp&&p&&S.t-p.t<.18))return null;
  let best=null;
  for(let q=0;q<3;q++){
    const at=q===0?cur:q===1?i:j;
    if(!Number.isInteger(at)||at<0||at>=NCELL)continue;
    const x=cx(at),y=cy(at);
    if(world.cell[at]!==AIR&&world.cell[at]!==DUG)continue;
    for(let side=-1;side<=1;side+=2){
      // Scan only the immediate neighborhood, so wide rooms do not become walls.
      for(let step=1;step<=2;step++){
        const xx=x+side*step;if(xx<0||xx>=GW)break;
        if(!isSolidT(world.cell[y*GW+xx]))continue;
        const edge=(side>0?xx:xx+1)*CS,dist=Math.abs(a.x-edge);
        if((edge-a.x)*side<-.5||dist>CS*1.15)break;
        const score=dist+(p&&p.side!==side?1.5:0);
        if(!best||score<best.score)best={edge,side,score};
        break;
      }
    }
  }
  if(!best)return null;
  const direction=routeV?Math.sign(cy(j)-cy(i)):Math.abs(dy)>.2?Math.sign(dy):p?.direction||Math.sign(Math.sin(a.h))||1;
  const angle=direction*Math.PI/2,flip=-direction*best.side,body=antDrawScale(a,type);
  // The cached profile has its feet at local y≈2.8; align that plane to the wall.
  const target=best.edge-best.side*(2.8*body+.35);
  // No physics, route, occupancy or save mutation.
  const x=a.x+clamp(target-a.x,-CS*.85,CS*.85);
  if(!p){p={};antWallPoses.set(a,p);}
  p.side=best.side;p.direction=direction;p.t=S.t;p.x=x;p.angle=angle;p.flip=flip;return p;
}
function antSupport(a){
  const plant=ANT_PLANT_STATES.has(a.state),inside=world.cell[a.ci]===DUG;
  let p=antSupportPose.get(a),axis=0,heading=a.h;
  const dx=a.wp?a.wx-a.x:0,dy=a.wp?a.wy-a.y:0,travel=Math.hypot(dx,dy)>.45;
  if(plant&&Number.isFinite(a.supportTangent)){
    axis=a.supportTangent;heading=axis+(a.state==='down'?Math.PI:0);
  }else if(inside&&travel){heading=Math.atan2(dy,dx);axis=heading;const j=a.ci,shaft=world.cell[j-1]!==DUG||world.cell[j+1]!==DUG;if(shaft&&Math.abs(dy)>Math.abs(dx)*1.5)axis=Math.sign(dy)*Math.PI/2;}
  else if(inside&&p)axis=p.axis;
  // Canonical support always has its local down vector toward the ground.
  // Do not accumulate half-turns: that previously left ants upside down on the surface.
  axis=((axis+Math.PI/2)%Math.PI+Math.PI)%Math.PI-Math.PI/2;
  if((inside||plant)&&Math.abs(axis)>1.22&&p&&Math.abs(p.axis)>.8)axis=Math.sign(p.axis)*Math.abs(axis);
  if(inside&&travel&&Math.abs(axis)>1.4&&p&&Math.abs(p.axis)>1.1&&Math.sign(axis)!==Math.sign(p.axis))axis=Math.sign(p.axis)*Math.abs(axis);
  if(!inside&&!plant)axis=0;
  if(!p){p={axis,t:S.t};antSupportPose.set(a,p);}
  const dt=clamp(S.t-p.t,0,.08);p.t=S.t;
  p.axis=clamp(p.axis+clamp(axis-p.axis,-dt*9,dt*9),-Math.PI/2,Math.PI/2);
  if(!inside&&!plant)p.axis=clamp(p.axis,-.22,.22);
  const facing=Math.cos(heading-axis);
  if(Math.abs(facing)>.24||p.dir==null)p.dir=facing<0?-1:1;
  ANT_SUPPORT_OUT.axis=p.axis;ANT_SUPPORT_OUT.yaw=visualYaw(a,p.dir,S.t);return ANT_SUPPORT_OUT;
}
// Separate pitch (the surface slope) from anatomical yaw (the ant turns in depth).
// Reversing direction on the same wall or floor never rotates the profile by 180 degrees.
function antTravelPose(a,type,wall){
  if(a.wings||ANT_NOWALL_STATES.has(a.state))return null;
  const inside=world.cell[a.ci]===DUG,old=antTravelPoses.get(a);
  const active=a.wp&&(a.moving||a.turning||Math.hypot(a.wx-a.x,a.wy-a.y)>.1);
  const h=Number.isFinite(a.h)?a.h:0;
  let heading=h,target=0;
  if(active){
    const tx=a.cornerVia?.x??a.wx,ty=a.cornerVia?.y??a.wy;
    const dx=tx-a.x,dy=ty-a.y;
    if(Math.hypot(dx,dy)>.12)heading=Math.atan2(dy,dx);
  }
  if(wall){
    // Local +Y is the foot plane: wall on the right => -90°, left => +90°.
    target=-wall.side*Math.PI/2;
  }else if(active){
    target=((heading+Math.PI/2)%Math.PI+Math.PI)%Math.PI-Math.PI/2;
    if(inside&&old&&Math.abs(target)>1.25&&Math.abs(old.angle)>1.0)target=Math.sign(old.angle)*Math.abs(target);
    if(!inside)target=clamp(target,-.80,.80);
  }else if(inside&&old){
    target=old.angle;
  }
  const dt=old?clamp(S.t-old.t,0,.08):.08;
  // The pitch is bounded to ±90°; all reversals go through the original 3D yaw frames.
  const angle=old?old.angle+clamp(target-old.angle,-dt*8,dt*8):target;
  const projection=Math.cos(heading-target);
  const dir=Math.abs(projection)>.18?(projection<0?-1:1):old?.dir||(Math.cos(h-target)<0?-1:1);
  const yaw=visualYaw(a,dir,S.t);
  const wallMix=wall?clamp((Math.abs(Math.sin(angle))-.55)/.45,0,1):0;
  const tx=wall?lerp(a.x,wall.x,wallMix):a.x;
  const offset=old?lerp(old.offset||0,tx-a.x,1-Math.exp(-dt*18)):tx-a.x;
  const p=old||{};if(!old)antTravelPoses.set(a,p);
  p.angle=angle;p.yaw=yaw;p.dir=dir;p.offset=offset;p.x=a.x+offset;p.y=a.y;p.t=S.t;return p;
}
// Inclinação visual (não salva): subindo/descendo pela parede de trás do túnel, a formiga é vista
// de cima; encostada numa parede lateral, levemente inclinada. A transição passa pelos níveis intermediários.
const antPitchStates=new WeakMap();
function antPitchLevel(a,travel,wall,distant){
  const steep=Math.abs(Math.sin(travel.angle)),inside=world.cell[a.ci]===DUG;
  let target=0;
  // Na parede lateral mantém o perfil (patas apoiadas na parede); na de trás, vista dorsal.
  if(inside&&steep>.55&&!wall)target=1.45*clamp((steep-.55)/.35,0,1);
  let s=antPitchStates.get(a);
  if(!s){s={p:target,t:S.t};antPitchStates.set(a,s);}
  const dt=clamp(S.t-s.t,0,.08);s.t=S.t;
  if(!S.paused)s.p+=clamp(target-s.p,-dt*4.2,dt*4.2);
  let lvl=0,best=9;
  for(let k=0;k<ANT_PITCH_LEVELS.length;k++){const d=Math.abs(ANT_PITCH_LEVELS[k]-s.p);if(d<best){best=d;lvl=k;}}
  // Longe da câmera: só perfil ou dorso (menos variações no cache).
  return distant?(lvl>=2?3:0):lvl;
}
function drawAntFast(a,type,sc,leafCol,bodyScale){
  const px=DPR*sc*(bodyScale??antDrawScale(a,type)),ppu=zoomDrawing?2:spritePPU(px),gait=antVisualGait(a),active=antLegsActive(a),sleeping=antSleeping(a);
  const pxL=px*Math.max(1,DPR)/DPR,distant=zoomDrawing||graphicsLOD(sc)===0||(qualityMode()==='eco'&&pxL<2.3)||(pxL<2.3&&ants.length>700);
  // Cache de sprites lotado (muitas formigas em poses variadas): poses e passos ficam um pouco
  // mais espaçados, para o cache parar de refazer sprites a cada quadro.
  const tight=zoomDrawing||antCacheTight(),coarse=distant||tight;
  const phase=active?Math.floor(gait/TAU*(coarse?4:8))*(coarse?2:1)%8:8;
  let wall=antWallPose(a,type);
  // Parte das operárias sobe pela parede de trás (vista dorsal), o que distribui o trânsito no poço.
  if(wall&&((a.id|0)%3===0)&&!a.carry)wall=null;
  const travel=antTravelPose(a,type,wall);
  if(travel){
    const lvl=antPitchLevel(a,travel,wall,distant);
    const pose=tight?Math.round(travel.yaw/Math.PI*4)*2:Math.round(travel.yaw/Math.PI*8),frame=antPoseFrame(pose,phase,lvl);
    const spr=antSprite(type,frame,a.carry,TINT_CARGO.has(a.carry)?leafCol:null,ppu,a.carry==='morsel'?a.morselPart:null,sleeping,a.cargoAmount===.8);
    const k=px/ppu,co=Math.cos(travel.angle)*k,si=Math.sin(travel.angle)*k;
    ctx.setTransform(co,si,-si,co,DPR*(SW/2+(travel.x-cam.x)*sc),DPR*(SH/2+(travel.y-cam.y)*sc));
    blitAnt(spr,ppu);return;
  }
  const {axis,yaw}=antSupport(a),pose=tight?Math.round(yaw/Math.PI*4)*2:Math.round(yaw/Math.PI*8);
  const frame=pose===0?(sleeping?8:phase):16+pose*9+(sleeping?8:phase);
  const spr=antSprite(type,frame,a.carry,TINT_CARGO_SUPPORT.has(a.carry)?leafCol:null,ppu,a.carry==='morsel'?a.morselPart:null,sleeping,a.cargoAmount===.8);
  const k=px/ppu,co=Math.cos(axis)*k,si=Math.sin(axis)*k,drift=careAntOffset(a);
  ctx.setTransform(co,si,-si,co,DPR*(SW/2+(a.x+Math.cos(a.h)*drift-cam.x)*sc),DPR*(SH/2+(a.y+Math.sin(a.h)*drift-cam.y)*sc));
  blitAnt(spr,ppu);
}
function drawPlanOutline(V) {
  // pontinhos indicando onde as escavadeiras vão cavar
  if (!world.stats.plan) return;
  ctx.fillStyle = 'rgba(255,240,200,0.55)';
  const x0 = clamp((V.x0 / CS) | 0, 0, GW - 1), x1 = clamp((V.x1 / CS) | 0, 0, GW - 1), y0 = clamp((V.y0 / CS) | 0, 0, GH - 1), y1 = clamp((V.y1 / CS) | 0, 0, GH - 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = idx(x, y); if (!world.plan[i] || !diggable(i)) continue;
    const p = world.prog[i];
    ctx.globalAlpha = 0.35 + p * 0.4;
    ctx.fillRect(x * CS + 3, y * CS + 3, 2, 2);
  }
  ctx.globalAlpha = 1;
}
// Com a câmera afastada, reaproveitar os tufos já desenhados. Cada bloco
// inclui a margem das folhas e só é atualizado quando o cultivo muda.
const GARDEN_TILE=16;
let gardenTiles=new Map(), gardenList=null, looseList=null;
function groupFungus(garden,loose){
  const blocks=new Map(),side=GARDEN_TILE*CS;
  for(const list of [garden,loose])for(const i of list){
    const x=Math.floor(cx(i)/GARDEN_TILE),y=Math.floor(cy(i)/GARDEN_TILE),key=y*GW+x;
    let b=blocks.get(key);
    if(!b){b={x:x*side-16,y:y*side-16,cells:[]};blocks.set(key,b);}
    b.cells.push(i);
  }
  // Recalcular rotas ou cavar longe de um jardim não muda a sua imagem.
  for(const [key,b] of blocks){
    const prev=gardenTiles.get(key);
    if(prev && prev.cells.length===b.cells.length && b.cells.every((i,j)=>i===prev.cells[j]))blocks.set(key,prev);
    else b.sizes=new Uint8Array(b.cells.length);
  }
  gardenList=garden;looseList=loose;gardenTiles=blocks;
}
function drawFungus(V,t,photoCapture=false){
  const set=(ECO_VIS.autumn>.45||ECO_VIS.winter>.6)&&ART.fungusAutumn?.length?ART.fungusAutumn:ART.fungus;
  const rounded=!!(colony.roundedNest || colony.naturalGrowth || S.naturalizing?.done);
  const garden=world.stats.gardenCells,loose=world.stats.looseFungusCells||[];
  if(garden.length+loose.length<450 || (!zoomDrawing&&DPR*scale()>1.45) || S.visorRect || photoCapture || S.naturalizing){
    for(const list of [garden,loose])for(const i of list){
      const f=world.fungus[i];if(f<.04)continue;
      const x=(cx(i)+.5)*CS,y=(cy(i)+.5)*CS;
      if(x>=V.x0&&x<=V.x1&&y>=V.y0&&y<=V.y1)paintFungusTuft(ctx,set,rounded,i,x,y,f);
    }
    return;
  }
  if(garden!==gardenList || loose!==looseList)groupFungus(garden,loose);
  const size=GARDEN_TILE*CS+32;
  for(const b of gardenTiles.values()){
    if(b.x>V.x1||b.y>V.y1||b.x+size<V.x0||b.y+size<V.y0)continue;
    let dirty=b.set!==set||b.rounded!==rounded,live=false;
    for(let j=0;j<b.cells.length;j++){
      const i=b.cells[j],f=world.fungus[i],v=f<.04?0:Math.round(f*48);
      if(v)live=true;
      if(b.sizes[j]!==v){b.sizes[j]=v;dirty=true;}
    }
    if(!live){b.set=null;continue;}
    if(dirty){
      if(!b.canvas)b.canvas=makeCanvas(size,size);
      const g=b.canvas.getContext('2d');
      g.clearRect(0,0,size,size);
      for(const i of b.cells)if(world.fungus[i]>=.04)
        paintFungusTuft(g,set,rounded,i,(cx(i)+.5)*CS-b.x,(cy(i)+.5)*CS-b.y,world.fungus[i]);
      b.set=set;b.rounded=rounded;
    }
    ctx.drawImage(b.canvas,b.x,b.y);
  }
}
function paintFungusTuft(g,set,rounded,i,x,y,f){
  const s=(7+f*13)*(.91+hash1(i*71)*.22),w=s*(.86+hash1(i*107)*.25),h=s*(.82+hash1(i*137)*.24);
  const n=set.length,k=Math.floor(hash1(i*293+7)*n)%n;
  // Variação fixa por célula e por fileira. Os tufos não se alinham à
  // grade e tampouco mudam de lugar a cada quadro ou ao reabrir o save.
  const ox=(hash1(i*13)-.5)*4.2+(hash1(cy(i)*211)-.5)*1.8;
  const oy=(hash1(i*31)-.5)*4+(hash1(cx(i)*313)-.5)*2;
  // Na borda de um jardim remodelado o tufo cresce para dentro da
  // câmara. Isso deixa a passagem livre e não pinta por cima da terra.
  if(rounded && world.room[i]===ROOM_GARDEN) {
    const dx=Number(world.room[i-1]!==ROOM_GARDEN)-Number(world.room[i+1]!==ROOM_GARDEN);
    const dy=Number(world.room[i-GW]!==ROOM_GARDEN)-Number(world.room[i+GW]!==ROOM_GARDEN);
    if(dx || dy) {
      const a=w*.78,b=h*.78;
      g.drawImage(set[k],x-a*.5+dx*1.8+ox*.47,y-b*.5+dy*1.8+oy*.47,a,b);
      return;
    }
  }
  g.drawImage(set[k],x-w*.5+ox,y-h*.55+oy,w,h);
}
function substrateSeed(art,fallback){return Number.isFinite(art?.[3])?art[3]:hash1(fallback);}
function substratePosition(i,seed){
  const n=Math.floor(seed*1e8);
  return {x:cx(i)*CS+CS/2+(hash1(n+17)-.5)*5.4,y:cy(i)*CS+CS/2-3.7+(hash1(n+31)-.5)*2.6};
}
function substrateCell(cells,seed){return cells[Math.floor(hash1(Math.floor(seed*1e8)+51)*cells.length)%cells.length];}
let substrateCache=null;
function gardenSubstrateLayout(fresh=false){
  const cells=world.stats.gardenCells,items=[];if(!cells.length)return items;
  const now=performance.now(),batches=colony.leafCulture||[],stock=Math.min(Math.floor(colony.leaves||0),26);
  if(!fresh&&substrateCache&&substrateCache.ver===world.fieldsVer&&substrateCache.batches===batches&&substrateCache.count===batches.length&&substrateCache.stock===stock&&now<substrateCache.until){for(const item of substrateCache.items)if(item.kind==='leaf'){item.amount=item.ref[1];item.ready=item.ref[0]<=colony.time;}return substrateCache.items;}
  for(const b of colony.leafCulture||[]){
    const art=b.slice(4,9),seed=substrateSeed(art,Math.floor(b[0]*1000)+17);
    const i=Number.isInteger(b[2])&&world.room[b[2]]===ROOM_GARDEN&&world.cell[b[2]]===DUG?b[2]:substrateCell(cells,seed);
    items.push({i,seed,amount:b[1],ready:b[0]<=colony.time,art,kind:'leaf',ref:b});
  }
  const n=Math.min(Math.floor(colony.leaves||0),26);
  for(let k=0;k<n;k++){const art=colony.leafStockArt?.[k],seed=substrateSeed(art,k*7919+77),i=substrateCell(cells,seed);items.push({i,seed,amount:art?.[5]===.8?.8:2.4,ready:false,art,kind:'stock',ref:k});}
  // Fixed ordering by persistent seed rather than mutable array index.
  items.sort((a,b)=>a.i-b.i||a.seed-b.seed);substrateCache={ver:world.fieldsVer,batches,count:batches.length,stock,until:now+150,items};return items;
}
// Folhas e pétalas no jardim viram imagens prontas (mesmo desenho), em vez de vetor a cada quadro.
const substrateSprites=new Map();
function substrateSprite(key,ppu,draw){
  const k=key+'|'+ppu;let c=substrateSprites.get(k);if(c)return c;
  if(substrateSprites.size>260){const first=substrateSprites.keys().next().value;substrateSprites.delete(first);}
  c=makeCanvas(28*ppu,20*ppu);const g=c.getContext('2d');g.setTransform(ppu,0,0,ppu,14*ppu,10*ppu);draw(g);substrateSprites.set(k,c);return c;
}
function drawRoomStuff(t,V) {
  // Substrato verde visível sobre o fungo, no ponto real de entrega.
  const drawSubstrate=({i,seed,amount,ready,art,kind:entryKind,ref})=>{
    if(typeof COLONY_CARE!=='undefined'&&(entryKind==='stock'?COLONY_CARE.stockLensSource()===ref:COLONY_CARE.lensSource()===ref))return;
    if(!Number.isInteger(i)||world.room[i]!==ROOM_GARDEN||world.cell[i]!==DUG)return;
    const kind=art?.[2]||'leaf';
    const {x,y}=substratePosition(i,seed);
    if(x<V.x0-16||x>V.x1+16||y<V.y0-16||y>V.y1+16)return;
    const original=Number.isFinite(art?.[1])?clamp(art[1],.7,2):1.15;
    const remain=clamp(amount/2.4,.02,1),size=original*Math.max(.54,Math.sqrt(remain)),cut=entryKind==='leaf'?!!ref?.[10]:art?.[6]===1;
    const col=typeof art?.[0]==='string'?art[0]:kind==='petal'?'#e98aa0':'#6f9a3c';
    ctx.save();ctx.globalAlpha=1;ctx.translate(x,y);ctx.rotate((seed-.5)*1.6);ctx.scale(size,size);
    // Um depósito, uma carga: mesmo contorno, cor e escala da folha na mandíbula.
    if(kind==='leaf'||kind==='petal'){
      const ppuS=spritePPU(DPR*scale()*size);
      if(cut){
        // Fragmentos visuais do mesmo lote; não criam novas unidades de alimento.
        const spr=substrateSprite('cut|'+kind+'|'+col,ppuS,g=>{for(let k=0;k<3;k++){g.save();g.translate(-4.4+k*3.6,(k===1?-1.8:.8));g.rotate((k-1)*.35);g.scale(.66,.66);drawCutLeafPiece(g,col,k,kind==='petal');g.restore();}});
        ctx.drawImage(spr,-14,-10,28,20);
        ctx.restore();return;
      }
      {const spr=substrateSprite('frag|'+kind+'|'+col,ppuS,g=>{g.translate(-5.25,0);if(kind==='petal')drawPetalFragment(g,col);else drawLeafFragment(g,col);});ctx.drawImage(spr,-14,-10,28,20);}
      ctx.translate(-5.25,0);
      if(ready&&remain<.85){ctx.save();ctx.globalAlpha=.45*(1-remain);ctx.fillStyle='#c7bfa1';for(let j=0;j<4;j++){ellipse(ctx,2+j*2,(hash1(j+Math.floor(seed*1e8))-.5)*2,1.1,.7);ctx.fill();}ctx.restore();}
    }else if(['fruit','seed'].includes(kind)&&cut){for(let k=0;k<3;k++){ctx.save();ctx.translate((k-1)*3.2,k===1?-1.3:.6);ctx.rotate((k-1)*.35);ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(-1.5,1.2);ctx.quadraticCurveTo(-2,-2.5,.8,-2.4);ctx.lineTo(2,1);ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(255,235,185,.45)';ctx.lineWidth=.4;ctx.stroke();ctx.restore();}}else{ctx.translate(-2,0);drawCargo(ctx,kind,0,0,0,{leafCol:col,morselPart:art?.[4]});}
    ctx.restore();
  };
  for(const item of gardenSubstrateLayout())drawSubstrate(item);
  for (const i of world.stats.trashCells.concat(world.stats.looseTrashCells||[])) {
    const n = world.junk[i]; if (!n) continue;
    const x0=cx(i)*CS,y0=cy(i)*CS;if(x0<V.x0-CS||x0>V.x1||y0<V.y0-CS||y0>V.y1)continue;
    const rounded=colony.roundedNest || S.naturalizing?.done;
    for (let k = 0; k < n * 2; k++) {
      const x = x0+CS/2+(hash1(i*7+k*5)-.5)*8;
      const y = rounded ? y0+CS/2+(hash1(i*193+k*17)-.5)*6 : antFloorY(i)+1.5-Math.floor(k/2)*1.6;
      ctx.fillStyle = (i + k) % 3 ? '#8b8063' : '#a1946f'; ellipse(ctx, x, y, 1.9, 1.3); ctx.fill();
    }
  }
}
function drawTrail(V) {
  // A simulação de feromônios permanece ativa, mas o desenho é opcional.
  if(!S.showTrail)return;
  const strong = true;
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  ctx.lineWidth=strong?1.6:.8;
  for(let x=Math.max(1,Math.floor(V.x0/CS)-1);x<Math.min(GW-1,Math.ceil(V.x1/CS)+1);x++){
    const v=trail[x];if(v<.15)continue;
    // Não desenhar marcas suspensas em aberturas de galerias nem degraus verticais.
    const y=world.top[x],left=world.top[x-1],right=world.top[x+1];
    if(!isSolidT(world.cell[idx(x,y)]))continue;
    if(!strong&&world.cell[idx(x,y)]===MOUND)continue;
    const a=x*CS+1.6,b=(x+1)*CS-1.6;
    const sample=px=>groundSmooth(px)+.65;
    const lo=Math.abs(y-left)<=2?a:x*CS+CS*.42,hi=Math.abs(y-right)<=2?b:x*CS+CS*.58;
    if(hi<=lo)continue;
    ctx.strokeStyle=strong?`rgba(255,120,200,${Math.min(.85,v*.12)})`:`rgba(240,225,170,${Math.min(.17,v*.026)})`;
    ctx.beginPath();ctx.moveTo(lo,sample(lo));
    for(let j=1;j<=4;j++){const px=lerp(lo,hi,j/4);ctx.lineTo(px,sample(px));}
    ctx.stroke();
  }
  ctx.restore();
}
function drawPile(p,g=ctx,tint=0) {
  const yellow=col=>tint>0?mixHex(col,'#ffe04b',tint):col;
  const x = p.x * CS + CS / 2, y = world.top[p.x] * CS;
  const count=p.n-(typeof COLONY_CARE!=='undefined'&&COLONY_CARE.lensSource()===p?1:0);
  for (let k = 0; k < count; k++) {
    g.save(); g.translate(x + (hash1(k * 13 + p.x) - 0.5) * 16, y - 1 - (k % 3) * 1.5); g.rotate(-0.4 + hash1(k * 7) * 0.8 + (k % 2 ? Math.PI : 0));
    if(p.kind==='semente'){g.fillStyle=yellow('#875b36');ellipse(g,0,-.4,2.2,1.5,-.35);g.fill();g.fillStyle=yellow('#bb9463');ellipse(g,-.6,-1,.7,.4);g.fill();g.restore();continue;}
    if (p.kind === 'fruta'&&p.fragmented) {g.fillStyle=yellow(p.col||'#d9823b');g.beginPath();g.moveTo(-2,1);g.quadraticCurveTo(-2,-4,3,-3);g.lineTo(4,1);g.closePath();g.fill();g.restore();continue;}
    if (p.kind === 'fruta') { g.fillStyle = yellow(p.col||['#d9823b', '#c96a32', '#e0a040'][k % 3]); ellipse(g, 3, 0, 3.4, 3); g.fill(); g.fillStyle = 'rgba(255,240,200,.45)'; ellipse(g, 2, -1.2, 1.2, 0.8); g.fill(); g.restore(); continue; }
    if(p.fragmented){g.scale(.5+hash1(k*11+p.x)*.15,.54+hash1(k*19+p.x)*.12);drawCutLeafPiece(g,yellow(p.col||(p.kind==='petala'?'#e98aa0':'#77944d')),k,p.kind==='petala');g.restore();continue;}
    if(p.kind==='petala'){drawPetalFragment(g,yellow(p.col||'#e98aa0'));g.restore();continue;}
    g.fillStyle = yellow(p.col || seasonalLeafColor(LEAF_COLS[k % LEAF_COLS.length],p.x*13+k)); leafShape(g, 11, 4.5, 0); g.fill();
    g.strokeStyle = 'rgba(240,250,200,0.5)'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(1, 0); g.lineTo(9, 0); g.stroke();
    g.restore();
  }
}
function drawFx(t) {
  for (const f of fx) {
    const u = f.t / f.life;
    if (f.type === 'dust') { ctx.fillStyle = `rgba(200,150,100,${0.5 * (1 - u)})`; ellipse(ctx, f.x, f.y, 1 + u * 2, 1 + u * 2); ctx.fill(); }
    else if (f.type === 'splat') { ctx.fillStyle = `rgba(120,140,60,${0.6 * (1 - u)})`; ellipse(ctx, f.x, f.y + 1, 4 + u * 2, 2 + u); ctx.fill(); }
    else if (f.type === 'alarm') { ctx.strokeStyle = `rgba(230,70,40,${0.7 * (1 - u)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(f.x, f.y, 3 + u * 16, 0, TAU); ctx.stroke(); }
    else if (f.type === 'sparkle') {
      ctx.fillStyle = `rgba(255,240,170,${1 - u})`;
      const r = 2.5 * (1 - u) + 0.5; ctx.save(); ctx.translate(f.x, f.y - u * 8); ctx.rotate(u * 3);
      ctx.fillRect(-r, -0.4, r * 2, 0.8); ctx.fillRect(-0.4, -r, 0.8, r * 2); ctx.restore();
    }
    else if (f.type === 'feather') { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.r); ctx.fillStyle = `rgba(110,90,60,${1 - u})`; ellipse(ctx, 0, 0, 4, 1.3); ctx.fill(); ctx.restore(); }
    else if (f.type === 'water') { ctx.fillStyle = `rgba(110,170,220,${0.8 * (1 - u)})`; ellipse(ctx, f.x + f.vx * u, f.y + u * 30, 1.2, 2.2); ctx.fill(); }
    else if (f.type === 'wastepile') { ctx.fillStyle = `rgba(130,120,92,${Math.min(1, (1 - u) * 3)})`; ellipse(ctx, f.x, f.y + 1, 3, 1.4); ctx.fill(); }
    else if (f.type === 'raincloud') {
      const a = Math.min(1, f.t * 4, (f.life - f.t) * 2.5), bx = f.x + Math.sin(f.t * 2) * 3, by = f.y - Math.min(1, f.t * 3) * 10 + 10;
      if (f.t < f.life - 0.5) { ctx.strokeStyle = `rgba(110,170,220,${0.75 * a})`; ctx.lineWidth = 1.2; ctx.beginPath(); for (let k = 0; k < 14; k++) { const ph = (f.t * 2.2 + hash1(k * 7)) % 1, dx = (hash1(k * 13) - 0.5) * 46; const yy = by + 8 + ph * ((f.gy || by + 90) - by - 8); ctx.moveTo(bx + dx, yy); ctx.lineTo(bx + dx - 1, yy + 6); } ctx.stroke(); }
      if (f.t < f.life - 0.5 && f.gy) { ctx.fillStyle = `rgba(150,195,230,${0.5 * a})`; for (let k = 0; k < 5; k++) { const ph = (f.t * 3 + hash1(k * 5)) % 1; ellipse(ctx, bx + (hash1(k * 11) - 0.5) * 44, f.gy - 1, 1 + ph * 4, 0.6 + ph * 1.2); ctx.fill(); } }
    }
    else if (f.type === 'windleaf') {
      const x2 = f.x + f.vx * f.t, y2 = f.y + Math.sin(f.t * 3 + f.r) * 14 + f.t * 6;
      ctx.save(); ctx.globalAlpha = Math.min(1, (f.life - f.t) * 1.5, f.t * 3); ctx.translate(x2, y2); ctx.rotate(f.r + f.t * 5);
      ctx.fillStyle = f.col || '#6f9a3c'; leafShape(ctx, 8, 3.4, 0); ctx.fill(); ctx.restore();
    }
    else if (f.type === 'seedfly') {drawFocusedObject(ctx,f,g=>{
      const u = smooth(Math.min(1, f.t / f.life)), x2 = lerp(f.x, f.tx, u), y2 = lerp(f.y, f.gy, u) + Math.sin(f.t * 4) * 8 * (1 - u);
      g.save(); g.globalAlpha = Math.min(1, (f.life - f.t) * 2); g.translate(x2, y2);
      g.strokeStyle = 'rgba(250,248,235,.85)'; g.lineWidth = 0.6; g.beginPath();
      for (let k = 0; k < 7; k++) { const an = -Math.PI / 2 + (k - 3) * 0.35 + Math.sin(f.t * 3) * 0.1; g.moveTo(0, 0); g.lineTo(Math.cos(an) * 6, Math.sin(an) * 6); }
      g.stroke(); g.fillStyle = '#7a5a34'; ellipse(g, 0, 1, 1.2, 1.8); g.fill(); g.restore();
    });}
    else if (f.type === 'leaffall') {
      const fall = Math.min(1, f.t / 1.6), y2 = lerp(f.y, f.gy || f.y + 120, smooth(fall)), x2 = lerp(f.x,f.tx??f.x,smooth(fall)) + Math.sin(f.t * 5 + f.r) * 10 * (1 - fall);
      ctx.save(); ctx.globalAlpha = Math.min(1, (f.life - f.t) * 2); ctx.translate(x2, y2); ctx.rotate(f.r + Math.sin(f.t * 6) * 0.8 * (1 - fall));
      ctx.fillStyle = f.col || '#6f9a3c'; if(f.petal)petalOutline(ctx,f.len||11,f.wid||4.5);else leafShape(ctx, f.len||11, f.wid||4.5, 0); ctx.fill();ctx.strokeStyle='rgba(240,250,200,.5)';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo((f.len||11)*.85,0);ctx.stroke(); ctx.restore();
    }
    else if (f.type === 'dropping') {drawFocusedObject(ctx,f,g=>{
      if (!f.landed) {
        g.save(); g.translate(f.x, f.y); g.rotate(f.t * 6);
        g.fillStyle = '#7a4a24'; ellipse(g, 0, 0, 1.8, 2.8); g.fill();
        g.fillStyle = 'rgba(255,230,180,.6)'; ellipse(g, -0.5, -0.8, 0.6, 1); g.fill(); g.restore();
        g.strokeStyle = 'rgba(255,250,230,.5)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(f.x, f.y - 4); g.lineTo(f.x, f.y - 12); g.stroke();
      } else { const a = Math.min(1, (f.life - f.t) / 3); g.fillStyle = `rgba(122,74,36,${a})`; ellipse(g, f.x, f.y, 2.6, 1.6); g.fill(); g.fillStyle = `rgba(150,105,60,${0.5 * a})`; ellipse(g, f.x, f.y + 0.8, 5, 1.2); g.fill(); }
    });}
    else if (f.type === 'poof') { ctx.fillStyle = `rgba(150,105,60,${0.5 * (1 - u)})`; for (let k = 0; k < 6; k++) { const a2 = k / 6 * TAU; ellipse(ctx, f.x + Math.cos(a2) * u * 14, f.y - 3 + Math.sin(a2) * u * 6, 3 + u * 3, 2 + u * 2); ctx.fill(); } }
    else if (f.type === 'target') { ctx.strokeStyle = `rgba(220,40,30,${1 - u})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.x, f.y - 2, 4 + u * 30, 0, TAU); ctx.stroke(); }
    else if (f.type === 'alate') drawAnt(ctx, f.x, f.y, -Math.PI / 2 + Math.sin(f.t * 4 + f.r) * 0.3, f.r > 3 ? 3.04 : 1.5, 0, false, null, 'alate', t * 4 + f.r, { flying: true, wings: true });
  }
}
function drawRain(rain, dt) {
  const n = (rainDrops.length * rain) | 0;
  ctx.strokeStyle = 'rgba(200,215,230,0.45)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = 0; k < n; k++) {
    const d = rainDrops[k];
    d.y += d.v * dt * 1.4; d.x += dt * 0.06;
    if (d.y > 1) { d.y -= 1; d.x = Math.random(); }
    const x = (d.x % 1) * SW, y = d.y * SH;
    ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 14);
  }
  ctx.stroke();
}
function drawBrushPreview() {
  if (!S.hover || !['dig', 'room', 'fill'].includes(S.tool) || S.mode !== 'play') return;
  const p = S.hover, r = (S.brush + 0.5) * CS;
  if (hostileAt(p, 'mouse', r)) return;
  drawSelectionRing(ctx,p.x,p.y,r,scale(),.85);
}

// ---------- entrada ----------
const pointers = new Map();
let gesture=null,pinchDirty=false,zoomUntil=0;
function resetZoom(){
  pointers.clear();gesture=null;pinchDirty=false;zoomUntil=0;S.zoomTarget=0;
}
// Os dois dedos podem gerar vários eventos antes do próximo desenho.
// Use o par mais recente e mantenha o mesmo ponto do mundo entre eles.
function applyPinch(){
  if(!pinchDirty||!gesture)return;
  pinchDirty=false;
  const g=pinchState();if(!g)return;
  const before=toWorld(gesture.cx,gesture.cy),minZ=camZMin();
  cam.z=clamp(cam.z*g.d/gesture.d,minZ,Math.max(minZ,4));
  const sc=scale();
  cam.x=before.x-(g.cx-SW/2)/sc;
  cam.y=before.y-(g.cy-SH/2)/sc;
  clampCam();
  zoomUntil=performance.now()+140;
  gesture=g;
}
canvas.addEventListener('pointerdown', e => {
  S.waterFollow=null;
  audioInit();
  if(typeof COLONY_CARE!=='undefined'&&COLONY_CARE.cleanPointer(e,'down'))return;
  if (S.mode === 'menu') return; // a abertura usa click, depois de soltar o toque
  S.eventCamera=null;clearEventFocus();
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), btn: e.button });
  if (pointers.size > 2) { pointers.get(e.pointerId).consumed=true; return; }
  if (pointers.size === 2) { finishTerrainStroke();resetHandTaps();for(const p of pointers.values())p.consumed=true;gesture=pinchState();pinchDirty=false;S.zoomTarget=0;S.lastPaint=null; return; }
  const w = toWorld(e.clientX, e.clientY);
  if(S.tool==='inspect')return;
  // Mover só executa ações ao soltar um toque, não ao começar a arrastar.
  if(S.tool==='hand'||['water','plant','recover'].includes(S.tool))return;
  const resource=e.button===0?resourceAt(w,e.pointerType):null;
  if(resource&&(S.tool==='hand'||resource.kind==='fruta'||resource.kind==='semente'||(colony.sprouts||[]).includes(resource))){pointers.get(e.pointerId).resource=resource;return;}
  if (e.button === 0 && tryHit(w, e.pointerType)) { resetHandTaps();pointers.get(e.pointerId).consumed = true; return; }
  if (e.button === 0 && ['dig', 'room', 'fill'].includes(S.tool)) { pointers.get(e.pointerId).paint = true; beginTerrainStroke();paintAt(w.x, w.y, e.pointerType); S.lastPaint = w; }
});
canvas.addEventListener('pointermove', e => {
  if(typeof COLONY_CARE!=='undefined'&&COLONY_CARE.cleanPointer(e,'move'))return;
  const w = toWorld(e.clientX, e.clientY);
  S.hover = e.pointerType === 'mouse' ? w : null;
  S.mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null;
  const p = pointers.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (pointers.size >= 2) {
    pinchDirty=true;S.follow=null;return;
  }
  if (p.consumed) return;
  if (p.paint) {
    S.hover = w;
    const L = S.lastPaint || w, d = Math.hypot(w.x - L.x, w.y - L.y), n = Math.ceil(d / 4);
    for (let k = 1; k <= n; k++) paintAt(lerp(L.x, w.x, k / n), lerp(L.y, w.y, k / n), e.pointerType);
    S.lastPaint = w; return;
  }
  if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 6 || p.moved) {
    p.moved = true;resetHandTaps();
    cam.x -= dx / scale(); cam.y -= dy / scale(); clampCam();
    S.follow = null; hideInspect();
  }
});
function endPointer(e) {
  if(typeof COLONY_CARE!=='undefined'&&COLONY_CARE.cleanPointer(e,e.type==='pointerup'?'up':'cancel'))return;
  const p = pointers.get(e.pointerId); if (!p) return;
  // Inclui o último movimento mesmo quando o toque termina antes do próximo quadro.
  if(gesture)applyPinch();
  pointers.delete(e.pointerId);
  gesture=pointers.size>=2?pinchState():null;
  if(e.type==='pointercancel')resetHandTaps();
  if (p.paint) { finishTerrainStroke();S.lastPaint = null; saveSoon(); return; }
  if (p.btn === 0 && !p.moved && !p.consumed && e.type === 'pointerup' && performance.now() - p.t < 500) {
    const w = toWorld(e.clientX, e.clientY),ci=cellAt(w.x,w.y);
    if(isObservationMode()){observeTap(w);return;}
    if(S.tool==='hand'&&!antHitAt(w,true)&&((typeof COLONY_JOURNEY!=='undefined'&&COLONY_JOURNEY.tap(w))||(typeof COLONY_FIELDWORK!=='undefined'&&COLONY_FIELDWORK.tap(w)))){resetHandTaps();return;}
    if(S.tool==='hand'&&world.cell[ci]===DUG){const baby=nestObjectAt(w,true);if(baby&&baby.d<=clamp(9/scale(),3.4,7)){const care=COLONY_CARE.action(baby);if(care&&COLONY_CARE.open(care)){resetHandTaps();return;}}}
    if(S.tool==='hand'&&colony.infectionOn){const area=gardenAlertCache.owner===colony&&gardenAlertCache.areas.find(a=>Math.hypot(w.x-a.x,w.y-a.y)<=Math.max(a.r,12/scale())+8/scale());const i=world.infect[ci]>0?ci:area?.cells.find(j=>world.infect[j]>0);if(i!=null){const care=COLONY_CARE.action({kind:'fungus',i});if(care&&COLONY_CARE.open(care)){resetHandTaps();return;}}}
    if(['hand','inspect'].includes(S.tool)){const material=gardenMaterialAt(w);if(material&&!antHitAt(w,true)){resetHandTaps();openNestInspect(material);return;}}
    if(['hand','inspect','water'].includes(S.tool)&&world.cell[ci]===DUG){const wi=COLONY_CARE.waterAt(w,clamp(9/scale(),2,6));if(wi>=0){resetHandTaps();const a=COLONY_CARE.action({kind:'water',i:wi});if(a){if(S.tool==='inspect')openNestInspect({kind:'water',i:wi});else COLONY_CARE.open(a);return;}}}
    if(['hand','inspect'].includes(S.tool)&&world.cell[ci]===DUG&&world.junk[ci]>0&&COLONY_CARE.action({kind:'junk',i:ci})){resetHandTaps();if(S.tool==='inspect')openNestInspect({kind:'junk',i:ci});else COLONY_CARE.open(COLONY_CARE.action({kind:'junk',i:ci}));return;}
    if(S.tool==='inspect'){onTap(w);return;}
    if(S.tool==='hand'&&antHitAt(w,true)){onTap(w);return;}
    if(S.tool==='hand'&&world.cell[ci]===DUG){const food=nestObjectAt(w,false,true);if(food&&['leaf','stock'].includes(food.kind)){const care=COLONY_CARE.action(food);if(care&&['gardenLeaf','stockCut'].includes(care.kind)){resetHandTaps();openNestInspect(food);return;}}}
    // Primeiro seres e objetos interativos; a coleta não engole cliques.
    if(S.tool==='hand'){
      const tol=clamp((e.pointerType==='touch'?7:4)/Math.max(.2,scale()),1.5,5);
      const leaf=ECO.leafAt(w,Math.max(tol,e.pointerType==='touch'?8:5));
      if(leaf&&!hostileAt(w,e.pointerType)){
        const occupied=ECO.leafOccupancy(leaf.plant,leaf.leaf);
        if(occupied){resetHandTaps();openLeafInspect(leaf.plant,leaf.leaf);return;}
        if(!ECO.observeAt(w,0,false)&&ECO.cuttableLeaf(leaf.plant,leaf.leaf)){resetHandTaps();COLONY_CARE.open({kind:'plantLeaf',plant:leaf.plant,ref:leaf.leaf});return;}
      }
      const creature=ECO.observeAt(w,0,false);
      if(creature&&(['egg','larva','pupa'].includes(creature.stage)||creature.kind==='ladybug'||creature.kind==='borboleta'&&creature.state==='rest')){resetHandTaps();openNestInspect({kind:'eco',ref:creature});return;}
      const plant=ECO.plantAt(w,clamp((e.pointerType==='touch'?11:7)/Math.max(.2,scale()),3,10),true);
      // Ameaças diretamente sob o toque mantêm prioridade, não as de longe.
      if(plant&&!hostileAt(w,e.pointerType)&&!ECO.observeAt(w,2)?.kind?.match(/^(spider|grilo|gafanhoto|worm|pit|swarm|branch)$/)){
        resetHandTaps();hideInspect();return;
      }
    }
    if(tryHit(w,e.pointerType)){resetHandTaps();return;}
    const at=resourceAt(w,e.pointerType);
    const item=at&&(S.tool==='hand'||at.kind==='fruta'||at.kind==='semente'||(colony.sprouts||[]).includes(at))?at:null;
    if(item&&collectTappedResource(item)){resetHandTaps();sfx('antWhistle');markCollectionAttention(item);saveSoon();return;}
    if(S.tool==='hand'){if(world.cell[ci]===DUG&&!antHitAt(w)){const local=nestObjectAt(w);if(local){const care=COLONY_CARE.action(local);if(['leaf','stock'].includes(local.kind)&&care){resetHandTaps();openNestInspect(local);return;}if(care&&COLONY_CARE.open(care)){resetHandTaps();return;}}}}
    onTap(w);
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('lostpointercapture',e=>{if(pointers.get(e.pointerId)?.paint)finishTerrainStroke();if(typeof COLONY_CARE!=='undefined'&&COLONY_CARE.isCleaning())COLONY_CARE.cleanPointer(e,'cancel');});
canvas.addEventListener('pointerleave', () => { S.hover = null; S.mouse = null; });
canvas.addEventListener('wheel', e => {
  e.preventDefault(); if (S.mode !== 'play'||COLONY_CARE.isCleaning()) return;
  resetHandTaps();S.eventCamera=null;S.eventFocus=null;
  const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
  zoomTo((S.zoomTarget || cam.z) * Math.exp(-clamp(dy, -240, 240) * 0.0011), e.clientX, e.clientY);
}, { passive: false });
canvas.addEventListener('contextmenu', e => e.preventDefault());
// zoom com animação: chega no alvo aos poucos, mantendo o ponto sob o mouse
function camZMin() { const b=baseScale(),V=S.visorRect,w=V?V.w:SW,h=V?V.h:SH;return Math.max(w/((VIEW_RIGHT-VIEW_LEFT)*b),h/((VIEW_BOTTOM-SKY_TOP)*b))*1.002; }
function zoomTo(z, sx, sy) { S.waterFollow=null;S.eventCamera=null;S.eventFocus=null; S.zoomTarget = clamp(z, camZMin(), Math.max(camZMin(), 4)); S.zoomAnchor = { x: sx, y: sy }; }
function updateZoom(dt) {
  applyPinch();
  if (!S.zoomTarget) return;
  zoomUntil=performance.now()+140;
  const a = S.zoomAnchor, before = toWorld(a.x, a.y);
  cam.z = lerp(cam.z, S.zoomTarget, 1 - Math.exp(-dt * 10));
  if (Math.abs(cam.z - S.zoomTarget) < 0.001) { cam.z = S.zoomTarget; S.zoomTarget = 0; }
  clampCam();
  const after = toWorld(a.x, a.y);
  cam.x += before.x - after.x; cam.y += before.y - after.y; clampCam();
}
function pinchState() {
  const a = [...pointers.values()]; if (a.length < 2) return null;
  return { cx: (a[0].x + a[1].x) / 2, cy: (a[0].y + a[1].y) / 2, d: Math.max(20, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y)) };
}
addEventListener('keydown', e => {
  if(COLONY_CARE.isCleaning()){if(e.key==='Escape'){e.preventDefault();COLONY_CARE.stopClean(false);}return;}
  if (S.mode !== 'play' || !$('modal').hidden) { if (e.key === 'Escape') closeModal(); return; }
  if(e.target?.closest?.('button,[role="button"],input,textarea,select'))return;
  if (e.key === ' ') { e.preventDefault(); if (!S.visita) togglePause(); }
  const k = { 1: 'hand', 2: 'dig', 3: 'room', 4: 'fill', 6: 'water', 7: 'plant', 8:'inspect' }[e.key];
  if (k) selectTool(k);
  if (e.key === '+' || e.key === '=') zoomTo((S.zoomTarget || cam.z) * 1.25, SW / 2, SH / 2);
  if (e.key === '-') zoomTo((S.zoomTarget || cam.z) / 1.25, SW / 2, SH / 2);
  if (e.key === 'Escape') { if (!$('quickMenu').hidden) return closeQuickMenu(); selectTool('hand'); hideInspect(true); }
});

// Área de interação do bem-te-vi: cobre corpo, bico, cauda e a margem de toque.
// A ave em fuga também consome o toque, sem contar outro susto.
function birdAt(w, ptype = 'mouse', extra = 0, observe=false) {
  const pad = clamp((ptype === 'touch' ? 26 : 16) / Math.max(.2,scale()) + 4,5,22) + extra;
  let best = null, bd = Infinity;
  for (const b of birds) {
    if ((!observe&&b.kind === 'sabia') || b.gone || b.state==='leave') continue;
    const size=birdDrawScale(b),dx=w.x-b.x,dy=w.y-(b.y-10*size);
    const d=(dx/(20*size+pad))**2+(dy/(12*size+pad))**2;
    if (d <= 1 && (d < bd || (best?.state === 'leave' && b.state !== 'leave'))) {
      if (best && best.state !== 'leave' && b.state === 'leave') continue;
      best = b; bd = d;
    }
  }
  return best;
}
function invaderAt(w, ptype = 'mouse', extra = 0) {
  const r = clamp((ptype === 'touch' ? 26 : 16) / Math.max(.2,scale()) + 14,15,30) + extra;
  let best = null, bd = r * r;
  for (const v of invaders) {
    if (v.dead || v.gone) continue;
    const d = (v.x - w.x) ** 2 + (v.y - w.y) ** 2;
    if (d < bd) { best = v; bd = d; }
  }
  return best;
}
function hostileAt(w, ptype = 'mouse', extra = 0) {
  return birdAt(w, ptype, extra) || invaderAt(w, ptype, extra);
}
function tryHit(w, ptype) {
  if(S.tool==='inspect')return false;
  const bird = birdAt(w, ptype);
  if (bird) {
    if (bird.state !== 'leave') {
      markThreat(bird,bird.x,bird.y-10*birdDrawScale(bird));leaveBird(bird); colony.birdsScared++; sfx('scare');
      toast('Você espantou o bem-te-vi!', 'good'); saveSoon();
    }
    return true;
  }
  const invader = invaderAt(w, ptype);
  if (invader) {
    rallyAt(invader.x, invader.y, 1);
    sfx('rally');
    const sol = ants.filter(a => a.caste === 'sol').length;
    if (!S.rallyTip) { S.rallyTip = true; toast(sol ? 'Os soldados vão defender a colônia.' : 'Ainda não há soldados. As operárias vão defender a colônia.', 'alert', 4); }
    return true;
  }
  if (ECO.hit(w, clamp((ptype === 'touch' ? 20 : 12) / scale() + 4,5,18))) { saveSoon(); return true; }
  if (ECO.startleButterfly(w, clamp((ptype === 'touch' ? 22 : 12) / scale() + 2,4,14))) return true;
  return false;
}
// Quatro toques rápidos na mesma região: um chamado intencional, não um toque casual.
let handTapSeries=null;
function resetHandTaps(){handTapSeries=null;}
function registerHandTap(w,now,sc){
  const q=handTapSeries;
  if(!q||now-q.last>550||now-q.first>1800||Math.hypot(w.x-q.x,w.y-q.y)*sc>28){
    handTapSeries={x:w.x,y:w.y,first:now,last:now,count:1};return false;
  }
  q.last=now;q.count++;
  if(q.count<4)return false;
  resetHandTaps();return true;
}
// Hitbox orientada à anatomia, com prioridade real para cabeça, tórax e gáster da rainha.
function antHitAt(w,queenOnly=false){
  const sc=Math.max(.2,scale()),pad=clamp(9/sc,2.5,10);
  let best=null,score=Infinity;
  const test=(a,royal)=>{
    if(a.dead||a.state==='pupa'||a.state==='flying'||!Number.isFinite(a.x)||!Number.isFinite(a.y))return;
    const type=royal?'queen':a.caste==='sol'?'soldier':a.caste==='bitu'?'bitu':a.caste==='ica'?'alate':'worker';
    const size=antDrawScale(a,type),face=Math.cos(a.h||0)<0?-1:1;
    const pose=antTravelPoses.get(a),live=pose&&S.t-pose.t<.16,co=live?Math.cos(pose.angle):0,si=live?Math.sin(pose.angle):0,dx=live?w.x-pose.x:0,dy=live?w.y-pose.y:0;
    const x=live?(dx*co+dy*si)*(pose.yaw>Math.PI/2?-1:1):(w.x-a.x)*face,y=live?-dx*si+dy*co:w.y-a.y;
    const d=royal?Math.min(Math.hypot((x+6.4*size)/(5.7*size+pad),(y+1.3*size)/(4*size+pad)),Math.hypot((x-1*size)/(3.2*size+pad),(y+size)/(2.7*size+pad)),Math.hypot((x-4.7*size)/(3.4*size+pad),(y+2*size)/(2.8*size+pad))):Math.hypot(x/(8*size+pad), (y+size)/(4*size+pad));
    if(d<=1&&d<score){best={ant:a,d:Math.hypot(x,y+size),score:d};score=d;}
  };
  for(const a of ants)if(a.caste==='queen')test(a,true);
  if(best||queenOnly)return best;
  for(const a of ants)if(a.caste!=='queen')test(a,false);
  for(const a of reproductives)test(a,false);
  return best;
}
function onTap(w) {
  if(isObservationMode()){observeTap(w);return;}
  if(S.tool==='inspect'){
    const o=observationAt(w);if(o){if(o.kind==='ant'){S.follow=o.ref;showInspect(o.ref);}else openNestInspect(o);return;}
    hideInspect(!!nestInspect);return;
  }
  if (S.tool === 'water' || S.tool === 'plant') return surfaceTool(w);
  if (S.tool !== 'hand') return;
  const royal=antHitAt(w,true),hit=royal||antHitAt(w),local=royal?null:nestObjectAt(w,false);
  if(local&&(!hit||local.d<=hit.d+1.5)){const care=COLONY_CARE.action(local);if(['leaf','stock'].includes(local.kind)&&care){resetHandTaps();openNestInspect(local);return;}if(care&&COLONY_CARE.open(care)){resetHandTaps();return;}if(['leaf','stock','fungus','room','brood','reproPupa','junk'].includes(local.kind)&&!hit){resetHandTaps();hideInspect();return;}}
  if(hit){resetHandTaps();S.follow=hit.ant;showInspect(hit.ant);if(hit.ant.caste==='queen')unlockFact('rainha');return;}
  const preferred=ants.includes(S.follow)?S.follow:null;hideInspect(!!S.follow||!!nestInspect);
  if(!registerHandTap(w,performance.now(),scale()))return;
  const called=callAntsAt(w.x,w.y,preferred);
  if(called){S.handPulse={x:called.x,y:called.y,at:performance.now()};sfx('antWhistle');}
}
function observeTap(w){
  const o=observationAt(w);
  if(o){if(o.kind==='ant'){S.follow=o.ref;showInspect(o.ref);}else openNestInspect(o);}
  else hideInspect();
}
function observationAt(w){
  const tol=clamp(11/Math.max(.2,scale()),4,15),i=cellAt(w.x,w.y);
  const royal=antHitAt(w,true);if(royal&&royal.score<.65)return {kind:'ant',ref:royal.ant};
  const ant=royal||antHitAt(w),local=nestObjectAt(w,false,false);
  if(world.cell[i]===DUG){
    if(ant&&(!local||ant.d<local.d))return {kind:'ant',ref:ant.ant};
    if(local)return local;
    const intruder=invaderAt(w,'mouse');if(intruder&&Math.hypot(intruder.x-w.x,intruder.y-w.y)<tol)return {kind:'invader',ref:intruder};
    const eco=ECO.observeAt(w,Math.min(tol,5),false);if(eco)return {kind:'eco',ref:eco};
    return {kind:'room',i};
  }
  if(world.cell[i]===ROCK)return {kind:'rock',i};
  const animal=ECO.observeAt(w,tol,false);if(animal)return {kind:'eco',ref:animal};
  const bird=birdAt(w,'mouse',0,true);if(bird)return {kind:'bird',ref:bird};
  const inv=invaderAt(w,'mouse');if(inv)return {kind:'invader',ref:inv};
  const resource=resourceAt(w,'mouse');if(resource)return {kind:'resource',ref:resource};
  if(ant)return {kind:'ant',ref:ant.ant};
  const leaf=ECO.leafAt(w,Math.min(tol,10));if(leaf){const occupied=ECO.leafOccupancy(leaf.plant,leaf.leaf);return occupied?.ref?{kind:'eco',ref:occupied.ref}:{kind:'plantLeaf',ref:leaf.leaf,plant:leaf.plant};}
  const plant=ECO.plantAt(w,tol),L=plant&&ECO.nearestCutLeaf(plant,w);return L?{kind:'plantLeaf',ref:L,plant}:plant?{kind:'eco',ref:plant}:null;
}
// Feedback local: sem empilhar avisos de recarga nem interromper o jogo.
function openPlantEcology(p){
  if(!plants.includes(p))return;
  const d=ECO.attractionInfo(p),names={arbusto:'Arbusto',muda:'Muda',flor:'Planta florida',arvore:'Árvore',capim:'Capim'};
  const title=names[p.kind]||'Planta',busy=d.cooldown>0;
  const status=d.count?'Infestação de pulgões':'Planta saudável';
  const note=d.active?'Planta pronta para receber joaninhas. Elas podem chegar aos poucos.':busy?'Espere um pouco para preparar a planta de novo.':'Prepare a planta para atrair joaninhas. Elas podem demorar a chegar.';
  if(!S.paused){S.paused=true;S.modalPaused=true;}
  openModal(`<div class="plant-ecology"><div class="plant-ecology-head"><span class="plant-ecology-icon">${eventGlyph('leaf')}</span><div><h2>${esc(title)}</h2><p class="small-note">${status}</p></div></div>
    <div class="plant-ecology-row"><span>Saúde das folhas</span><b>${d.health}%</b></div>
    <progress aria-label="Saúde das folhas" max="100" value="${d.health}"></progress>
    <div class="plant-ecology-row"><span>Pulgões</span><b>${d.count}</b></div>
    <div class="plant-ecology-row"><span>Joaninhas visitantes</span><b>${d.visitors}</b></div>
    <button class="plant-attract" id="plantAttract" ${!d.count||busy?'disabled':''}>${eventGlyph('ladybug')}<span>${d.active?'Aguardando visita':busy?'Atração em recarga':'Atrair joaninhas'}</span></button>
    <p class="small-note">${esc(note)}${busy&&!d.active?' Disponível em '+Math.ceil(d.cooldown)+' s de jogo.':''}</p></div>
    <div class="actions"><button class="primary" id="mClose">Pronto</button></div>`,()=>{
      $('plantAttract').onclick=()=>{if(ECO.attractLadybugs(p)){sfx('uiDrop');toast('Planta pronta para receber joaninhas.','',4,null,'ladybug');openPlantEcology(p);}};
      $('mClose').onclick=closeModal;
    });
}
function pulseTool(id, cls) {
  const b = $('tool-' + id); if (!b) return;
  b.classList.remove(cls); void b.offsetWidth; b.classList.add(cls);
}
function rejectSurface(w, reason, hint) {
  S.invalidToolTap = {x:w.x, y:w.y, at:performance.now()};
  pulseTool(S.tool, 'tool-rejected');
  // Só a primeira ocorrência explica a regra. Depois basta o sinal no local.
  S.toolHints = S.toolHints || new Set();
  if (!S.toolHints.has(reason)) { S.toolHints.add(reason); toast(hint); }
}
function surfaceTool(w) {
  const x = clamp(Math.round((w.x - CS / 2) / CS), 2, GW - 3);
  const gy = world.top[x] * CS;
  const now = colony.time;
  if (toolCharge(S.tool) < 1) { pulseTool(S.tool, 'tool-wait'); return; }
  if (w.y > gy + 60) return rejectSurface(w, 'surface', 'Use esta ferramenta na grama.');
  
  if (S.tool === 'water') {
    const wasWet = colony.moist > 92;
    colony.moist = Math.min(100, colony.moist + 12); colony.waterToolT = now + TOOL_CD.water; sfx('rainpour');
    const watered = plants.filter(p => Math.abs(p.x - x) <= 7);
    for (const p of watered) { p.wetT = DAY * 0.6; for (let k = 0; k < 4; k++) addFx('sparkle', p.x * CS + rr(-10, 10), gy - rr(6, 30)); }
    if (watered.length && !S.waterTip) { S.waterTip = true; toast('A rega ajuda as plantas a crescer e brotar mais rápido.', 'good'); }
    const cl = addFx('raincloud', x * CS, gy - 110); cl.gy = gy;
    for (let k = -3; k <= 3; k++) { const c = idx(clamp(x + k, 1, GW - 2), world.top[clamp(x + k, 1, GW - 2)]); if (world.cell[c] === DUG) { setWater(c,world.water[c]+0.5); world.wet = true; } }
    if (colony.moist > 92 && !wasWet) toast('O solo está encharcado. Os túneis podem alagar.', 'alert');
    COLONY_CARE.moistureNotice();
  } else if (S.tool === 'plant') {
    if (plants.length >= plantCapacity()) return rejectSurface(w, 'plant-limit', 'Falta espaço. Espere as formigas cortarem algumas plantas.');
    const near = plants.find(p => Math.abs(p.x - x) < 4);
    if (near) return rejectSurface(w, 'plant-near', 'Já há uma planta aqui. Tente um pouco ao lado.');
    if (!validPlantGround(x)) return rejectSurface(w, 'plant-hole', 'Plante na grama, longe das entradas e do monte de terra.');
    plants.push(makePlant(x, 'muda', (Math.random() * 1e9) | 0)); colony.plantT = now + TOOL_CD.plant; sfx('sprout');
    ECO.ensureStats(); colony.stats.plantsPlanted++;
    addFx('poof', x * CS + CS / 2, gy - 2); for (let k = 0; k < 8; k++) addFx('sparkle', x * CS + rr(-10, 10), gy - rr(4, 22));
  }
  updateToolCharges(); saveSoon();
}
const terrainHistory={owner:null,undo:[],redo:[],stroke:null};
function syncTerrainHistory(){if(terrainHistory.owner!==colony){terrainHistory.owner=colony;terrainHistory.undo=[];terrainHistory.redo=[];terrainHistory.stroke=null;}}
function terrainState(i){return [world.cell[i],world.room[i],world.plan[i]];}
function equalTerrain(a,b){return a.every((v,k)=>v===b[k]);}
function refreshTerrainHistory(){syncTerrainHistory();const a=$('terrainUndo'),b=$('terrainRedo');if(a)a.disabled=!terrainHistory.undo.length;if(b)b.disabled=!terrainHistory.redo.length;}
function beginTerrainStroke(){syncTerrainHistory();finishTerrainStroke();terrainHistory.stroke=new Map();}
function finishTerrainStroke(){
  syncTerrainHistory();const map=terrainHistory.stroke;if(!map)return;terrainHistory.stroke=null;
  const entries=[...map.values()].filter(e=>!equalTerrain(e.before,e.after));
  if(entries.length){terrainHistory.undo.push(entries);if(terrainHistory.undo.length>30)terrainHistory.undo.shift();terrainHistory.redo=[];}refreshTerrainHistory();
}
function paintAt(wx,wy,ptype='mouse'){
  if(isObservationMode())return;
  syncTerrainHistory();const own=!terrainHistory.stroke;if(own)beginTerrainStroke();
  const x=Math.round((wx-CS/2)/CS),y=Math.round((wy-CS/2)/CS),r=S.brush,prev=[];
  for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(dx*dx+dy*dy>r*r+r*.6||x+dx<1||x+dx>=GW-1||y+dy<1||y+dy>=GH-2)continue;const i=idx(x+dx,y+dy);prev.push([i,terrainState(i)]);}
  paintTerrainAt(wx,wy,ptype);
  for(const [i,before] of prev){const after=terrainState(i);if(equalTerrain(before,after))continue;const old=terrainHistory.stroke.get(i);terrainHistory.stroke.set(i,{i,before:old?.before||before,after});}
  if(own)finishTerrainStroke();
}
function applyTerrainHistory(reverse){
  syncTerrainHistory();finishTerrainStroke();if(isObservationMode()||S.mode!=='play'||COLONY_CARE.isCleaning())return;
  const from=reverse?terrainHistory.undo:terrainHistory.redo,to=reverse?terrainHistory.redo:terrainHistory.undo,entries=from.at(-1);if(!entries)return;
  const occupied=new Set([...ants,...reproductives,...invaders].filter(a=>!a.dead).flatMap(a=>[a.ci,cellAt(a.x,a.y)]));
  const young=new Set(brood.filter(b=>!b.dead).map(b=>b.ci)),batch=new Set((colony.leafCulture||[]).map(b=>b[2]));
  const valid=[],blocked=[];
  for(const e of entries){const i=e.i,current=terrainState(i),expected=reverse?e.after:e.before,target=reverse?e.before:e.after;
    if(journeyReserved(i)){blocked.push(e);continue;}
    // A escavação planejada pode ter sido concluída naturalmente enquanto o jogador observava.
    const dugSince=reverse&&expected[2]===1&&isSolidT(expected[0])&&[DUG,AIR].includes(current[0])&&current[1]===expected[1]&&!current[2];
    if(!equalTerrain(current,expected)&&!dugSince){blocked.push(e);continue;}
    const geometry=current[0]!==target[0],role=current[1]!==target[1];
    const contents=world.fungus[i]>.00001||world.infect[i]||world.junk[i]||world.water[i]>.001||batch.has(i)||young.has(i);
    const protectedRole=role&&(contents||queen?.ci===i);
    if((geometry&&(contents||occupied.has(i)||world.block[i]||world.treasure.has(i)||cy(i)<=(world.naturalTop[cx(i)]||SURF)&&plants.some(p=>Math.abs(p.x-cx(i))<=1)||ECO.protects((cx(i)+.5)*CS,(cy(i)+.5)*CS,CS*.6)))||protectedRole){blocked.push(e);continue;}
    valid.push({e,current,target});
  }
  if(!valid.length){toast('As formigas já usam ou alteraram a área. Não dá para desfazer a mudança agora.','',5);return;}
  from.pop();let geometry=false;
  for(const {e,current,target} of valid){const i=e.i;if(current[0]!==target[0]){world.cell[i]=target[0];geometry=true;recalcTop(cx(i));refreshWalkAround(i);}
    world.room[i]=target[1];world.plan[i]=target[2];if(current[2]!==target[2]||current[0]!==target[0])world.prog[i]=0;
  }
  if(geometry){for(const {e} of valid)refreshWalkAround(e.i);fullRepaint();}
  world.fieldsDirty=world.roomsDirty=world.planDirty=true;colony.fieldT=0;rebuildFields();
  // Reversão guarda os estados realmente aplicados, inclusive escavações já executadas.
  to.push(valid.map(({e,current,target})=>reverse?{i:e.i,before:target,after:current}:{i:e.i,before:current,after:target}));
  if(to.length>30)to.shift();if(blocked.length)toast('A parte que as formigas já usam ficou como estava.','',4);
  sfx('paint');saveSoon();refreshTerrainHistory();
}
function paintTerrainAt(wx, wy, ptype = 'mouse') {
  // Não desenhar sob predadores ou invasoras durante um arrasto.
  if (hostileAt({ x: wx, y: wy }, ptype, (S.brush + 0.5) * CS)) return;
  if (ECO.protects(wx, wy, (S.brush + 0.5) * CS + (ptype === 'touch' ? 8 : 2))) return;   // minhocas, aranhas, galhos e funis
  const gx = Math.round((wx - CS / 2) / CS), gy = Math.round((wy - CS / 2) / CS), r = S.brush;
  if(S.tool==='fill'||(S.tool==='room'&&S.roomType===0)){
    const cells=[];
    for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
      if(dx*dx+dy*dy>r*r+r*.6)continue;
      const x=gx+dx,y=gy+dy;
      if(x>=1&&x<GW-1&&y>=1&&y<GH-2&&!journeyReserved(idx(x,y)))cells.push(idx(x,y));
    }
    if(S.tool==='room')clearRoomRole(cells);else fillSafely(cells,wx,wy);return;
  }
  let changed = false;
  // Cavar começando em um montinho solto recolhe só a terra dele. Marcar também o chão
  // abriria uma entrada nova ali, e as formigas fariam outro monte em volta.
  const stroke=terrainHistory.stroke;let onlyLoose=stroke?.onlyLoose;
  if(S.tool==='dig'&&onlyLoose===undefined){
    onlyLoose=false;
    for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const x=gx+dx,y=gy+dy;if(dx*dx+dy*dy<=r*r+r*.6&&x>=1&&x<GW-1&&y>=1&&y<GH-2&&looseDirt(idx(x,y)))onlyLoose=true;}
    if(stroke)stroke.onlyLoose=onlyLoose;
  }
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (dx * dx + dy * dy > r * r + r * 0.6) continue;
    const x = gx + dx, y = gy + dy; if (x < 1 || x >= GW - 1 || y < 1 || y >= GH - 2) continue;
    const i = idx(x, y), c = world.cell[i];
    if(journeyReserved(i))continue;
    if (S.tool === 'dig') {
      if ((c === SOIL || c === MOUND) && !world.plan[i] && (!onlyLoose || looseDirt(i))) { world.plan[i] = 1; changed = true; }
    } else if (S.tool === 'room') {
      if (c === DUG || c === SOIL || c === MOUND) {
        if (world.room[i] !== S.roomType) { world.room[i] = S.roomType; changed = true; }
        if (c !== DUG && !world.plan[i]) { world.plan[i] = 1; changed = true; }
      }
    }
  }
  if (changed) { world.planDirty = world.roomsDirty = world.fieldsDirty = true; sfx('paint'); }
}
// Terra natural altera exclusivamente a função pintada, nunca a geometria.
function clearRoomRole(cells){
  const removed=new Set(cells.filter(i=>world.room[i]!==ROOM_NONE));
  if(!removed.size){let changed=false;for(const i of cells)if(world.plan[i]){world.plan[i]=0;world.prog[i]=0;changed=true;}if(changed){world.planDirty=world.fieldsDirty=true;saveSoon();}return changed;}
  const sources=[...removed].filter(i=>world.cell[i]===DUG);
  const destinations=[[],[],[],[],[]];
  for(let i=0;i<NCELL;i++){
    const r=world.room[i];
    if(r&&!removed.has(i)&&world.cell[i]===DUG&&world.walk[i]&&world.water[i]<.4)destinations[r].push(i);
  }
  const result=relocateRoomContents(sources,destinations);
  // Apenas as células sob o pincel perdem sua função; o resto da câmara fica intacto.
  for(const i of removed){world.room[i]=ROOM_NONE;if(world.cell[i]!==DUG){world.plan[i]=0;world.prog[i]=0;}}
  world.roomsDirty=world.fieldsDirty=true;colony.fieldT=0;
  sfx('paint');saveSoon();
  if(result.fungus)toast('O fungo foi para outro jardim.','good',4);
  if(result.waste)toast('O lixo foi para outra lixeira.','good',4);
  if(result.brood)toast('A cria foi para outro berçário.','good',4);
  if(result.pendingWaste)toast(destinations[ROOM_TRASH].length?'O lixo restante está guardado até haver espaço na lixeira.':'O lixo está guardado. Construa outra lixeira para as formigas levarem o lixo.','',6);
  if(result.pendingFungus)toast(destinations[ROOM_GARDEN].length?'O fungo restante está guardado até haver espaço no jardim.':'O fungo está guardado. Crie outro jardim para recebê-lo.','',6);
  if(result.pendingBrood)toast('As crias estão protegidas. Construa outro berçário para recebê-las.','',6);
  if(!result.pending&&!result.fungus&&!result.waste&&!result.brood)toast('A câmara continua aberta e está sem função.','good',3);
  return true;
}
// Transferências limitadas pela capacidade real. Sobras continuam nas células
// escavadas e no save, mesmo quando elas não têm mais uma função.
function relocateRoomContents(sources,destinations,pendingOnly=false){
  const result={fungus:0,waste:0,brood:0,pending:false,pendingFungus:false,pendingWaste:false,pendingBrood:false};
  const sourceSet=new Set(sources),gardens=destinations[ROOM_GARDEN],bins=destinations[ROOM_TRASH],nurseries=destinations[ROOM_NURSERY];
  const distance=(a,b)=>(cx(a)-cx(b))**2+(cy(a)-cy(b))**2;
  const ordered=(i,arr)=>arr.slice().sort((a,b)=>distance(i,a)-distance(i,b));
  for(const i of sources){
    let amount=world.fungus[i],infection=world.infect[i];
    if((!pendingOnly||world.room[i]!==ROOM_GARDEN)&&(amount>0||infection)){
      for(const j of ordered(i,gardens)){
        if(j===i)continue;
        const part=Math.min(amount,Math.max(0,1-world.fungus[j]));
        if(part>0){world.fungus[j]+=part;amount-=part;result.fungus+=part;if(infection)world.infect[j]=Math.max(world.infect[j],infection);}
        if(amount<=1e-7){if(infection)world.infect[j]=Math.max(world.infect[j],infection);infection=0;break;}
      }
      world.fungus[i]=Math.max(0,amount);world.infect[i]=infection;
      if(amount>0||infection){result.pending=true;result.pendingFungus=true;}
    }
    let n=world.junk[i];
    if(n&&(!pendingOnly||world.room[i]!==ROOM_TRASH)){
      for(const j of ordered(i,bins)){
        if(j===i)continue;
        const part=Math.min(n,Math.max(0,4-world.junk[j]));
        world.junk[j]+=part;n-=part;result.waste+=part;if(!n)break;
      }
      world.junk[i]=n;if(n){result.pending=true;result.pendingWaste=true;}
    }
  }
  if(pendingOnly)return result;
  const load=new Map();
  for(const b of brood)if(!b.dead&&!b.carried)load.set(b.ci,(load.get(b.ci)||0)+1);
  for(const b of brood){
    if(b.dead||b.carried||!sourceSet.has(b.ci)||![ROOM_NURSERY,ROOM_ROYAL,ROOM_NONE].includes(world.room[b.ci]))continue;
    let best=-1,score=Infinity;
    for(const j of nurseries){
      if(sourceSet.has(j))continue;
      const d=(load.get(j)||0)*100000+distance(b.ci,j);
      if(d<score){score=d;best=j;}
    }
    if(best<0){result.pending=true;result.pendingBrood=true;continue;}
    b.ci=best;b.x=cx(best)*CS+CS/2+(b.ox||0);b.y=antFloorY(best)+(b.oy||0);
    load.set(best,(load.get(best)||0)+1);result.brood++;
    for(const a of ants)if(a.task?.b===b)a.wp=false;
  }
  return result;
}
// Quando uma nova câmara compatível é escavada, aproveita o conteúdo
// que ficou preservado em áreas desativadas. Sem alterar células DUG.
terrainHooks.rooms=()=>{
  if(S.naturalizing)return;
  const st=world.stats,loose=[...new Set([...st.looseFungusCells,...st.looseTrashCells])];
  if(!loose.length)return;
  const safe=i=>world.walk[i]&&world.water[i]<.4;
  const destinations=[[],[],st.gardenCells.filter(safe),[],st.trashCells.filter(safe)];
  const result=relocateRoomContents(loose,destinations,true);
  st.looseFungusCells=st.looseFungusCells.filter(i=>world.fungus[i]>0||world.infect[i]);
  st.looseTrashCells=st.looseTrashCells.filter(i=>world.junk[i]>0);
  if(S.mode==='play'&&(result.fungus||result.waste)){
    if(result.fungus)toast(result.pendingFungus?'Parte do fungo foi para o jardim. O restante está guardado.':'As formigas levaram o fungo para o jardim.','good',5);
    if(result.waste)toast(result.pendingWaste?'As formigas levaram parte do lixo. O restante está guardado.':'As formigas levaram o lixo para a lixeira.','good',5);
    saveSoon();
  }
};
// Planeja destinos antes de modificar o terreno, sem sacrificar habitantes.
function fillSafely(cells,wx,wy){
  const fill=new Set(cells.filter(i=>world.cell[i]===DUG)),source=new Set(fill);
  // Preserve occupants in newly built surface cells as well, via the normal relocation pass on the next tick.
  const valid=i=>!fill.has(i)&&world.walk[i]&&world.cell[i]===DUG&&world.water[i]<.4;
  const other=[[],[],[],[],[]], types=new Set([...source].map(i=>world.room[i]).filter(Boolean));
  const warn=(reason,message)=>{
    const now=performance.now();
    if(S.fillWarningReason!==reason||S.fillWarningAt==null||now-S.fillWarningAt>3500){
      S.fillWarningReason=reason;S.fillWarningAt=now;S.invalidToolTap={x:wx,y:wy,at:now};
      pulseTool(S.tool,'tool-rejected');toast(message);
    }
    return false;
  };
  if(source.size){
    for(let i=0;i<NCELL;i++)if(valid(i)&&!source.has(i)&&types.has(world.room[i]))other[world.room[i]].push(i);
    const messages={
      [ROOM_ROYAL]:'Faça outra câmara real para poder aterrar esta.',
      [ROOM_GARDEN]:'Faça outro jardim de fungos para poder aterrar este.',
      [ROOM_NURSERY]:'Faça outro berçário para poder aterrar este.',
      [ROOM_TRASH]:'Faça outra lixeira para poder aterrar esta.'
    };
    for(const type of types)if(!other[type].length&&([...source].some(i=>world.room[i]===type&&(type===ROOM_GARDEN&&(world.fungus[i]>0||world.infect[i])||type===ROOM_ROYAL&&queen?.ci===i||type===ROOM_NURSERY&&brood.some(b=>!b.dead&&b.ci===i)))))return warn(type,messages[type]);
  }
  // Transfere o cultivo inteiro da câmara que será desativada, sem duplicar biomassa
  // nem apagar contaminações. Lixeira é exceção: o resíduo permanece enterrado.
  const fungusPlan=new Map();
  if([...source].some(i=>world.fungus[i]>0||world.infect[i])){
    const dest=world.stats.gardenCells.filter(i=>valid(i)&&!source.has(i)).slice().sort((p,q)=>world.fungus[p]-world.fungus[q]);
    let cursor=0;
    for(const i of source){
      if(!world.fungus[i]&&!world.infect[i])continue;
      let amount=world.fungus[i];const infection=world.infect[i];if(!dest.length)return warn('garden-capacity','Crie um jardim de fungos para preservar o cultivo antes de aterrar.');
      while(amount>0.000001){
        while(cursor<dest.length&&(fungusPlan.get(dest[cursor])?.amount??world.fungus[dest[cursor]])>=1-0.000001)cursor++;
        if(cursor>=dest.length)return warn('garden-capacity','Amplie o novo jardim de fungos para receber todo o cultivo.');
        const j=dest[cursor],rec=fungusPlan.get(j)||{amount:world.fungus[j],infection:world.infect[j]};
        const part=Math.min(amount,1-rec.amount);rec.amount+=part;
        if(infection)rec.infection=Math.max(rec.infection,infection);
        fungusPlan.set(j,rec);amount-=part;
      }
      if(infection&&world.fungus[i]<=0.000001&&dest.length){
        // Mantém contaminação residual mesmo sem biomassa.
        const j=dest[0],rec=fungusPlan.get(j)||{amount:world.fungus[j],infection:world.infect[j]};
        rec.infection=Math.max(rec.infection,infection);fungusPlan.set(j,rec);
      }
    }
  }
  const otherNursery=other[ROOM_NURSERY];
  const affectedAnts=fill.size?ants.filter(a=>!a.dead&&(fill.has(a.ci)||fill.has(cellAt(a.x,a.y))||(a.caste==='queen'&&types.has(ROOM_ROYAL)&&source.has(a.ci)&&world.room[a.ci]===ROOM_ROYAL))):[];
  const affectedIds=new Set(affectedAnts.map(a=>a.id));
  const moveBrood=fill.size?brood.filter(b=>!b.dead&&(fill.has(b.ci)||(source.has(b.ci)&&[ROOM_NURSERY,ROOM_ROYAL].includes(world.room[b.ci]))||(b.carried&&affectedIds.has(b.claim)))):[];
  const safeDug=[],safeSurface=[];
  if(affectedAnts.length||moveBrood.length){
    for(let i=0;i<NCELL;i++){
      if(valid(i))safeDug.push(i);
      else if(!fill.has(i)&&world.walk[i]&&world.cell[i]===AIR)safeSurface.push(i);
    }
  }
  const nearest=(origin,list)=>{
    let best=-1,score=Infinity;
    for(const i of list){const d=(cx(i)-cx(origin))**2+(cy(i)-cy(origin))**2;if(d<score){score=d;best=i;}}
    return best;
  };
  const broodPlan=[],antPlan=[],nurseryLoad=new Map(),moving=new Set(moveBrood);
  const safeNursery=safeDug.filter(i=>world.room[i]===ROOM_NURSERY&&!source.has(i)),safeRoyal=safeDug.filter(i=>world.room[i]===ROOM_ROYAL&&!source.has(i));
  for(const b of brood)if(!moving.has(b)&&!b.dead)nurseryLoad.set(b.ci,(nurseryLoad.get(b.ci)||0)+1);
  for(const b of moveBrood){
    const nursery=source.has(b.ci)&&world.room[b.ci]===ROOM_NURSERY?otherNursery:safeNursery;
    let dest=-1;
    if(nursery.length){
      let score=Infinity;
      for(const i of nursery){const d=(nurseryLoad.get(i)||0)*100000+(cx(i)-cx(b.ci))**2+(cy(i)-cy(b.ci))**2;if(d<score){score=d;dest=i;}}
      nurseryLoad.set(dest,(nurseryLoad.get(dest)||0)+1);
    }else dest=nearest(b.ci,source.has(b.ci)&&world.room[b.ci]===ROOM_ROYAL?other[ROOM_ROYAL]:safeDug.filter(i=>!source.has(i)));
    if(dest<0)return false;
    broodPlan.push([b,dest]);
  }
  for(const a of affectedAnts){
    const type=source.has(a.ci)?world.room[a.ci]:0;
    const preferred=a.caste==='queen'&&safeRoyal.length?safeRoyal:type&&other[type].length?other[type]:safeDug.length?safeDug:safeSurface;
    const dest=nearest(a.ci,preferred);
    if(dest<0)return false;
    antPlan.push([a,dest]);
  }
  if(fill.size)for(const a of ants){
    if(a.task&&moving.has(a.task.b)){
      if(a.carry===a.task.b.type||a.carry==='fungus')a.carry=null;
      a.task=null;a.state='decide';a.wp=false;
    }
    if(a.wp&&fill.has(a.nci))a.wp=false;
  }
  for(const [b,dest] of broodPlan){
    b.ci=dest;b.x=cx(dest)*CS+CS/2+(b.ox||0);b.y=antFloorY(dest)+(b.oy||0);
    b.carried=false;b.claim=0;b.feedClaim=0;
  }
  for(const [a,dest] of antPlan){
    a.ci=dest;a.nci=dest;a.x=cx(dest)*CS+CS/2;a.y=antFloorY(dest);a.wx=a.x;a.wy=a.y;a.wp=false;a.moving=false;
  }
  for(const [i,rec] of fungusPlan){world.fungus[i]=rec.amount;world.infect[i]=rec.infection;}
  for(const i of source)if(world.fungus[i]||world.infect[i]){world.fungus[i]=0;world.infect[i]=0;}
  let buriedWaste=0,changed=false;
  for(const i of cells.slice().sort((a,b)=>b-a))if(buildSurfaceCell(i))changed=true;
  for(const i of cells){
    if(world.plan[i]){world.plan[i]=0;world.prog[i]=0;changed=true;}
    if(world.cell[i]===DUG){
      buriedWaste+=world.junk[i];
      fillCell(i);changed=true;
    }
    else if(world.room[i]){world.room[i]=0;changed=true;}
  }
  if(buriedWaste>0)colony.buriedWaste=(colony.buriedWaste||0)+buriedWaste;
  if(changed){world.planDirty=world.roomsDirty=world.fieldsDirty=true;colony.fieldT=0;sfx('paint');saveSoon();}
  return changed;
}

const ROOM_MENU_ICONS={
  0:'<path d="M3 7h18M3 12h18M3 17h18M7 5v2m9 5v2m-6 3v2"/><path d="M7 10h.01M17 15h.01"/>',
  1:'<path d="m3 6 4.5 4L12 3l4.5 7L21 6l-2 12H5z"/><path d="M5 21h14"/>',
  2:'<path d="M3 13a9 9 0 0 1 18 0H3zM10 13v5q0 1 1 1h2q1 0 1-1v-5"/><path d="M7 9h.1M12 6h.1M17 10h.1"/>',
  3:'<ellipse cx="8" cy="12.5" rx="4" ry="6" transform="rotate(-18 8 12.5)"/><ellipse cx="17" cy="14" rx="3.5" ry="5" transform="rotate(20 17 14)"/>',
  4:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>'
};
// ---------- HUD ----------
const HUD_STAT_LABELS={day:'Dia da colônia',season:'Estação do ano',weather:'Clima',pop:'População',fungus:'Jardim de fungos',leaves:'Reserva de folhas',moist:'Umidade do ninho',brood:'Cria'};
function seasonCountdown(si){
  const next=(si.next.art==='da'?'a ':'o ')+si.next.name.toLowerCase();
  // Só o calendário do jogo: sem contagem em minutos e segundos reais.
  const dias=Math.ceil(si.daysLeft-1e-6),Next=next.charAt(0).toUpperCase()+next.slice(1);
  return dias<=1?Next+' chega amanhã':Next+' chega em '+dias+' dias';
}
function manualHudStatInfo(id){
  const gc=world.stats.gardenCells.length,f=fungusTotal(),pct=gc?Math.round(f/gc*100):0;
  const m=colony.moist,si=ECO.seasonInfo(),n=ants.length;
  const info=(icon,value,status,tone,meaning,tip,extra='')=>({icon,value,status,tone,meaning,tip,extra});
  switch(id){
    case 'day':return info(dayFactor()>.45?'sun':'moon','Dia '+(Math.floor(colony.time/DAY)+1),'Próximo dia em: '+mmss((DAY-colony.time%DAY)/S.speed),'neutral',dayFactor()>.45?'O sol está no céu.':'É noite lá fora.','Quer mais rápido? Toque em 2× ou 4×.');
    case 'season':return info('season',si.season.name,seasonCountdown(si),'neutral',si.season.desc,'Quer mais rápido? Toque em 2× ou 4×.','Dia '+(Math.floor(colony.time/DAY)+1)+' · Ano '+si.year+' · '+(S.paused?'Pausado':'Velocidade '+S.speed+'×')+' · Exterior '+ECO.temperatureAt(-1).toFixed(1).replace('.',',')+' °C · Ninho '+ECO.nestTemperature().toFixed(1).replace('.',',')+' °C');
    case 'weather':{const w=ECO.snapshot(),glyph=w.weather==='Noite calma'?'moon':'sun';return info(glyph,Math.round(w.temp)+' °C',w.weather,'neutral','O clima e a temperatura na superfície mudam com a hora e a estação.','Com chuva ou frio, as formigas saem menos para coletar folhas.','Ninho: '+ECO.nestTemperature().toFixed(1).replace('.',',')+' °C · Dia '+(Math.floor(colony.time/DAY)+1));}
    case 'pop':return {...info('ant',String(n),n<=1?'Colônia pequena':'Colônia ativa','neutral','O total inclui rainha, operárias e soldados. Cada colônia cresce no seu ritmo.','Mantenha os caminhos abertos. Garanta alimento e afaste os predadores.',ants.filter(a=>a.caste==='sol'&&!a.dead).length+' soldados ('+ants.filter(a=>a.caste==='sol'&&!a.dead&&a.guardReserve).length+' na reserva) · '+ants.filter(a=>a.caste!=='sol'&&a.caste!=='queen'&&!a.dead).length+' operárias'),born:Math.max(0,Math.floor(Number(colony.born)||0)),losses:Math.max(0,Math.floor(Number(colony.deaths)||0))};
    case 'fungus':{
      const reserve=Number(colony.reserve)||0;
      if(isObservationMode()&&(!gc||(f<.01&&reserve>0)))return info('fungus',Math.round(reserve*10)/10+' un.',reserve>0?'Reserva nutritiva':'Sem reserva',reserve>0?'neutral':'care','A reserva alimenta a colônia enquanto o jardim cresce.','As formigas usam a reserva e cultivam o jardim.');
      const hungry=colony.starveT>0,low=gc&&f<1.5;
      return info('fungus',gc?(f>0&&pct===0?'Menos de 1%':pct+'%'):'Sem jardim',hungry?'Falta de alimento':!gc?'Jardim necessário':low?'Reserva baixa':pct>=80?'Jardim bem abastecido':pct>=40?'Reserva moderada':'Jardim pouco preenchido',hungry||low?'warn':!gc||pct<40?'care':pct>=80?'good':'neutral','O fungo alimenta a colônia. A barra indica quanto do jardim tem fungo. Em 100%, o jardim está cheio.',!gc?'Use Câmara para criar um jardim ligado aos túneis.':hungry||low||pct<40?'Plante mudas. Deixe o caminho até o jardim livre e evite alagamentos.':'Mantenha o solo úmido. Se faltar espaço, amplie o jardim.',gc?f.toFixed(1).replace('.',',')+' de '+gc+' unidades de fungo · '+ants.filter(a=>a.job==='garden'&&!a.dead).length+' jardineiras':'Nenhum jardim escavado disponível.');
    }
    case 'leaves':return info('leaf',String((colony.leaves||0)+(colony.leafCulture?.length||0)),colony.leaves===0?'Sem reserva':'Folhas disponíveis',colony.leaves===0?'care':'good','São as folhas que as formigas já recolheram para cultivar o fungo.',colony.leaves===0?'Plante mudas e confira se existe um caminho até o jardim.':'As jardineiras usam as folhas guardadas. Plante mudas para renovar a reserva.');
    case 'moist':{
      const dry=m<22,wet=m>95,caution=m>92;
      return info('drop',Math.round(m)+'%',dry?'Solo muito seco':wet?'Solo encharcado':caution?'Umidade elevada':'Sem alerta de umidade',dry||wet?'warn':caution?'care':'good','O indicador mostra a umidade do solo. O fungo precisa de umidade. Água em excesso pode alagar as câmaras.',dry?'Regue aos poucos ou espere o aviso para hidratar o ninho.':wet||caution?'Espere o solo secar antes de regar. Se os túneis alagarem, cave um poço ou faça câmaras mais altas.':'O solo está úmido. Confira de novo quando a estação mudar.','Abaixo de 22%, o solo fica seco. Acima de 95%, fica encharcado.');
    }
    case 'brood':{
      const total=brood.length,c=broodCapacity(),full=ants.length>=MAX_ANTS,space=total>=c.space*.82,busy=total>=c.care*.85,food=fungusTotal()<Math.max(.6,ants.length*.012);
      const spaceNeeded=ants.length>=40&&world.stats.dug<ants.length*.65,gardenNeeded=ants.length>=40&&world.stats.gardenCells.length<ants.length*.4;
      const status=full?'Colônia gigantesca':spaceNeeded?'Mais espaço necessário':gardenNeeded?'Amplie o jardim':!c.dry?'Berçário necessário':space?'Berçário quase cheio':food?'Pouco alimento':busy?'Babás ocupadas':total?'Novas gerações':'Aguardando postura';
      const tip=full?'A colônia tem 10 mil adultas. Novas formigas vão ocupar as vagas que surgirem.':spaceNeeded?'Amplie os túneis e as câmaras.':gardenNeeded?'Amplie o jardim para alimentar mais formigas.':!c.dry?'Ligue um berçário seco à câmara real.':space?'Amplie o berçário ou construa outro.':food?'Plante mudas para abastecer o jardim.':busy?'Em Divisão de tarefas, dê prioridade ao cuidado das crias.':'Mantenha o berçário seco e ligado ao jardim. As babás cuidam das crias.';
      return info('egg',String(total),status,full?'neutral':!c.dry||space||busy||food||spaceNeeded||gardenNeeded?'care':total?'good':'neutral','O total inclui ovos, larvas e pupas. As crias precisam de um berçário seco. As larvas também precisam de alimento.',tip,brood.filter(b=>b.type==='egg').length+' ovos · '+brood.filter(b=>b.type==='larva').length+' larvas · '+brood.filter(b=>b.type==='pupa').length+' pupas · '+c.nurses+' babás. Capacidade atual: '+c.cap+' crias.');
    }
  }
}
function hudStatInfo(id){
  const d=manualHudStatInfo(id);if(!d)return d;
  if(id==='pop')d.visit=recentVisit();
  if(!isObservationMode())return d;
  const season=ECO.seasonInfo().season.id;
  switch(id){
    case 'day':d.tip='Se você pausar, o dia para também.';break;
    case 'season':{
      const copy={
        primavera:['As plantas crescem. Surgem flores e mais insetos.','As coletoras voltam a buscar folhas quando o clima permite.'],
        verao:['Os dias ficam mais quentes. Pode haver tempestades.','As formigas esperam a chuva forte passar para voltar a coletar.'],
        outono:['As folhas caem e as chuvas diminuem antes do inverno.','As formigas guardam alimento para os dias frios.'],
        inverno:['Com o frio e a seca, há menos atividade na superfície.','A colônia consome menos. As coletoras saem em horários mais seguros.']
      }[season];
      if(copy){d.meaning=copy[0];d.tip=copy[1];}else d.tip='As formigas adaptam as tarefas ao clima.';
      break;
    }
    case 'weather':d.tip='As formigas se abrigam no frio intenso ou na chuva forte. A coleta volta quando o tempo melhora.';break;
    case 'pop':d.tip='A rainha põe ovos conforme o alimento disponível. As operárias cuidam do ninho. Algumas formigas podem morrer.';break;
    case 'fungus':
      d.tip=d.status==='Jardim necessário'||d.status==='Sem reserva'?'As formigas podem abrir novos jardins se houver espaço e operárias livres.':d.status==='Reserva nutritiva'?'A colônia usa a reserva para alimentar as crias.':d.tone==='warn'||d.tone==='care'?'A coleta aumenta quando há folhas e o caminho está seguro.':'As jardineiras cultivam o fungo. As coletoras repõem as folhas.';
      break;
    case 'leaves':d.tip=d.status==='Sem reserva'?'As coletoras saem quando há plantas e o clima permite.':'As jardineiras usam as folhas conforme o espaço no jardim.';break;
    case 'moist':d.tip=d.status==='Solo muito seco'?'A chuva ajuda a umedecer o solo. A seca prolongada pode prejudicar o jardim.':d.status==='Solo encharcado'||d.status==='Umidade elevada'?'A água pode escoar ou secar. Se houver caminho, as formigas levam as crias para áreas secas.':'A umidade varia com o clima e a profundidade do ninho.';break;
    case 'brood':
      if(d.status==='Amplie o jardim')d.status='Jardim precisa de espaço';
      d.tip=d.status==='Colônia gigantesca'?'As crias ocupam as vagas que surgem na colônia.':d.status==='Pouco alimento'?'As formigas priorizam a coleta e alimentam as larvas com o fungo disponível.':d.status==='Mais espaço necessário'||d.status==='Jardim precisa de espaço'||d.status==='Berçário necessário'||d.status==='Berçário quase cheio'?'Se houver espaço e caminhos livres, as formigas ampliam o ninho e levam as crias para lá.':'As babás alimentam e levam as crias. A rainha põe ovos quando há condições.';
      break;
  }
  return d;
}
let hudStatId=null,hudStatAnchor=null,hudStatAnim=null,hudStatDetail=false,hudStatSignature='';
function positionHudStat(){
  if(!hudStatAnchor)return false;
  const p=$('hudStatPanel'),r=hudStatAnchor.getBoundingClientRect(),bar=hudStatAnchor.closest('.stats,#observationStats').getBoundingClientRect();
  if(r.right<=bar.left||r.left>=bar.right||r.bottom<=0||r.top>=innerHeight)return false;
  const w=Math.min(330,innerWidth-20),left=clamp((r.left+r.right-w)/2,10,innerWidth-w-10);
  p.style.width=w+'px';p.style.left=left+'px';p.style.top=(Math.max(r.bottom,bar.bottom)+7)+'px';
  p.style.maxHeight=Math.max(95,innerHeight-Math.max(r.bottom,bar.bottom)-100)+'px';
  return true;
}
function hudStatMotion(open){
  const p=$('hudStatPanel'),r=hudStatAnchor?.getBoundingClientRect();
  hudStatAnim?.cancel();const q=p.getBoundingClientRect();
  if(!r||!q.width||!q.height||matchMedia('(prefers-reduced-motion: reduce)').matches||!p.animate){if(!open)p.hidden=true;return;}
  const start='translate('+((r.left+r.width/2)-(q.left+q.width/2))+'px,'+((r.top+r.height/2)-(q.top+q.height/2))+'px) scale('+Math.min(.95,r.width/q.width)+','+Math.min(.95,r.height/q.height)+')';
  const frames=open?[{transform:start,opacity:0},{transform:'scale(1.025,1.018)',opacity:1,offset:.68},{transform:'scale(.995)',opacity:1,offset:.86},{transform:'none',opacity:1}]:[{transform:'none',opacity:1},{transform:'scale(1.008)',opacity:1,offset:.17},{transform:start,opacity:0}];
  const anim=p.animate(frames,{duration:open?410:300,easing:open?'cubic-bezier(.22,.72,.25,1)':'cubic-bezier(.4,0,.25,1)',fill:'both'});
  hudStatAnim=anim;anim.onfinish=()=>{if(hudStatAnim!==anim)return;if(!open)p.hidden=true;anim.cancel();hudStatAnim=null;};
}
function closeHudStat(sound=true){
  if(!hudStatId)return;
  const p=$('hudStatPanel');
  if(sound){audioInit();sfx('menuWood');}
  hudStatAnchor?.setAttribute('aria-expanded','false');p.inert=true;p.setAttribute('aria-hidden','true');
  hudStatMotion(false);hudStatId=null;hudStatAnchor=null;hudStatDetail=false;hudStatSignature='';
}
function refreshHudStat(){
  if(!hudStatId)return;
  if(!positionHudStat()){closeHudStat(false);return;}
  const p=$('hudStatPanel'),data=hudStatInfo(hudStatId);if(!data)return;
  const signature=JSON.stringify(data);if(signature===hudStatSignature)return;hudStatSignature=signature;
  const icon=data.icon==='season'?seasonSvg(ECO.seasonInfo().season.id):statSvg(data.icon);
  const tipIcon=data.status==='Babás ocupadas'?svg('tasks'):mi('ant');
  p.querySelector('.stat-pop-icon').innerHTML=icon;
  p.querySelector('.stat-guide-value').className='stat-guide-value '+data.tone;
  p.querySelector('.stat-pop-number').textContent=data.value;
  p.querySelector('.stat-pop-status').textContent=data.status;
  const balance=p.querySelector('.stat-pop-balance');balance.hidden=hudStatId!=='pop';
  if(hudStatId==='pop'){
    const fmt=n=>n.toLocaleString('pt-BR'),signed=n=>(n>0?'+':n<0?'−':'')+fmt(Math.abs(n));
    balance.querySelector('[data-pop-born]').textContent='+'+fmt(data.born);balance.querySelector('[data-pop-losses]').textContent='−'+fmt(data.losses);
    const visit=p.querySelector('.stat-visit');visit.hidden=false;const v=data.visit;
    visit.querySelector('.stat-visit-date').textContent=v?'Saída: '+visitDate(v[0]):'Primeira visita registrada';
    visit.querySelector('.stat-visit-grid').hidden=!v;
    visit.querySelector('.stat-visit-empty').hidden=!!v;
    if(v){
      visit.querySelector('[data-visit-born]').textContent='+'+fmt(v[2]);
      visit.querySelector('[data-visit-losses]').textContent='−'+fmt(v[3]);
      const net=visit.querySelector('[data-visit-net]');net.textContent=signed(v[4])+' formigas';net.className=v[4]>0?'stat-births':v[4]<0?'stat-losses':'';
      const note=visit.querySelector('.stat-visit-note');note.textContent=v[2]===0&&v[3]===0&&v[4]===0?'Nenhuma alteração durante a ausência.':'Resumo calculado no retorno.';note.hidden=false;
    }else visit.querySelector('.stat-visit-note').hidden=true;
  }
  p.querySelector('.stat-pop-meaning').textContent=data.meaning;
  p.querySelector('.stat-pop-tip').innerHTML=esc(data.tip);
  p.querySelector('.stat-pop-tip-icon').innerHTML=tipIcon;
  const note=p.querySelector('.stat-guide-note');note.textContent=data.extra;note.hidden=!data.extra;
  // Conversão do relógio só dentro do "i": a contagem visível fica em dias da colônia.
  let conv=p.querySelector('.stat-time-conv');
  if(hudStatId==='season'||hudStatId==='day'){
    if(!conv){conv=document.createElement('p');conv.className='stat-time-conv';note.after(conv);}
    conv.innerHTML='<b>Tempo do jogo</b> 1 dia dura 3 min em 1×, 1 min 30 s em 2× e 45 s em 4×. Cada estação tem '+SEASON_DAYS+' dias.';conv.hidden=false;
  }else if(conv)conv.hidden=true;
}
function openHudStat(id){
  if(hudStatId===id){closeHudStat();return;}
  const data=hudStatInfo(id),anchor=document.querySelector((isObservationMode()?'#observationStats':'.stats')+' [data-stat="'+id+'"]');if(!data||!anchor)return;
  closeHudStat(false);hudStatAnim?.cancel();hudStatAnim=null;
  closeQuickMenu();setTempoMenu(false);resetHandTaps();audioInit();sfx('uiDrop');
  const p=$('hudStatPanel');hudStatId=id;hudStatAnchor=anchor;hudStatDetail=false;hudStatSignature='';
  p.hidden=false;p.inert=false;p.setAttribute('aria-hidden','false');anchor.setAttribute('aria-expanded','true');
  p.innerHTML=`<div class="stat-pop-head"><span class="stat-pop-icon"></span><b>${esc(HUD_STAT_LABELS[id])}</b><button type="button" class="stat-pop-info cozy-close" aria-label="Saiba mais" aria-expanded="false" aria-controls="statPopDetails"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 10v7M12 7h.01"/></svg></button><button type="button" class="cozy-close stat-pop-close" aria-label="Fechar">${cozyCloseSVG}</button></div><div class="stat-guide-value"><strong class="stat-pop-number"></strong><span class="stat-pop-status"></span></div><section class="stat-visit" hidden><header><b>Desde sua última visita</b><small class="stat-visit-date"></small></header><div class="stat-visit-grid" hidden><div class="stat-births"><small>Nascimentos</small><b data-visit-born></b></div><div class="stat-losses"><small>Baixas</small><b data-visit-losses></b></div><div class="stat-visit-net"><span>Saldo populacional</span><b data-visit-net></b></div></div><p class="stat-visit-empty">O resumo estará disponível após retornar à colônia.</p><p class="stat-visit-note" hidden></p></section><div class="stat-pop-balance" hidden><b class="stat-total-title">Histórico total</b><div class="stat-births"><small>Nascimentos</small><b data-pop-born></b></div><div class="stat-losses"><small>Baixas</small><b data-pop-losses></b></div><small class="stat-pop-period">Acumulados desde o início da colônia</small></div><div id="statPopDetails" class="stat-pop-details" aria-hidden="true" inert><div class="stat-pop-detail-inner"><div class="stat-guide-section"><h3>O que significa?</h3><p class="stat-pop-meaning"></p></div><div class="stat-guide-section"><h3><span class="stat-pop-tip-icon"></span> ${isObservationMode()?'O que vai acontecer?':'O que fazer?'}</h3><p class="stat-pop-tip"></p></div><p class="stat-guide-note"></p></div></div>`;
  const info=p.querySelector('.stat-pop-info'),details=p.querySelector('#statPopDetails');
  info.onclick=()=>{hudStatDetail=!hudStatDetail;audioInit();sfx(hudStatDetail?'uiDrop':'menuWood');p.classList.toggle('expanded',hudStatDetail);details.inert=!hudStatDetail;details.setAttribute('aria-hidden',String(!hudStatDetail));info.setAttribute('aria-expanded',String(hudStatDetail));info.setAttribute('aria-label',hudStatDetail?'Recolher explicação':'Saiba mais');};
  p.classList.remove('expanded');p.querySelector('.stat-pop-close').onclick=()=>closeHudStat();
  refreshHudStat();if(hudStatId)hudStatMotion(true);
}
function buildHUD() {
  const nav = $('tools');
  const earthTools=document.createElement('div');
  earthTools.className='earth-tools';
  earthTools.setAttribute('role','group');earthTools.setAttribute('aria-label','Cavar e aterrar');
  for(const side of ['left','right']){const b=$('eventEdge-'+side);b.onclick=()=>focusEnvironmentalEvent(b);}
  for (const t of TOOLS) {
    if (t.id === 'sep') { nav.append(document.createElement('hr')); continue; }
    const b = document.createElement('button');
    b.id = 'tool-' + t.id; b.title = t.tip; b.setAttribute('aria-label', t.label);
    b.innerHTML = (['water', 'plant'].includes(t.id) ? '<i class="charge" aria-hidden="true"></i>' : '') + (t.id === 'brush' ? svg('brush1') : svg(t.id)) + `<span>${t.label}</span>`;
    b.classList.add('tool-' + t.id);
    b.onclick = () => { audioInit(); if(!['dig','fill','room'].includes(t.id))sfx('click'); t.id === 'brush' ? toggleBrush() : selectTool(t.id); };
    if(t.id==='dig'||t.id==='fill'){
      if(!earthTools.parentNode)nav.append(earthTools);
      earthTools.append(b);
    }else nav.append(b);
  }
  const rp = $('roomPicker');
  for (const r of [1,2,3,4,0]) {
    const R = ROOMS[r]||NATURAL_ROOM, b = document.createElement('button');
    b.dataset.room = r;
    b.innerHTML = `<span class="room-menu-icon" style="--room-color:${rgb(r===ROOM_TRASH?[137,151,96]:R.color)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${ROOM_MENU_ICONS[r]}</svg></span><span>${R.name}</span>`;
    b.title = R.tip;
    b.onclick = () => { audioInit();sfx('uiDrop'); S.roomType = r; refreshTools(); rp.hidden = true; positionToolOptions(); };
    rp.append(b);
  }
  const note = document.createElement('p'); note.textContent = 'Pinte a área da câmara. Terra natural tira a função e mantém o túnel aberto.'; rp.append(note);
  const statIcons = ['sun', 'season', 'ant', 'fungus', 'leaf', 'drop', 'egg'];
  document.querySelectorAll('.stats .stat > i').forEach((el, k) => { el.className = ''; el.innerHTML = statIcons[k] === 'season' ? '' : statSvg(statIcons[k]); });
  for(const el of document.querySelectorAll('.stats [data-stat],#observationStats [data-stat]')){
    const id=el.dataset.stat;
    el.setAttribute('aria-controls','hudStatPanel');el.setAttribute('aria-expanded','false');
    el.setAttribute('aria-label',HUD_STAT_LABELS[id]+': ver explicação');
    el.onclick=()=>openHudStat(id);
    el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();openHudStat(id);}};
  }
  addEventListener('resize',()=>{statsFade();if(hudStatId&&!positionHudStat())closeHudStat(false);});
  const statsSize=typeof ResizeObserver==='function'?new ResizeObserver(statsFade):null;
  for(const statsBar of [document.querySelector('.stats'),$('observationStats')]){
    statsSize?.observe(statsBar);
    statsBar.addEventListener('scroll',()=>{statsFade();if(hudStatId&&!positionHudStat())closeHudStat(false);},{passive:true});
    // No computador: arrastar com o mouse ou usar a roda também rola os indicadores.
    let statsDrag = null;
    statsBar.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0 || statsBar.scrollWidth <= statsBar.clientWidth + 2) return; statsDrag = { x: e.clientX, s: statsBar.scrollLeft, moved: false }; });
    addEventListener('pointermove', e => { if (!statsDrag) return; const dx = e.clientX - statsDrag.x; if (!statsDrag.moved && Math.abs(dx) > 4) { statsDrag.moved = true; statsBar.classList.add('dragging'); } if (statsDrag.moved) statsBar.scrollLeft = statsDrag.s - dx; });
    let statsDragEnd = 0;
    addEventListener('pointerup', () => { if (statsDrag?.moved) statsDragEnd = performance.now(); statsDrag = null; statsBar.classList.remove('dragging'); });
    statsBar.addEventListener('click', ev => { if (performance.now() - statsDragEnd < 80) { ev.stopPropagation(); ev.preventDefault(); } }, true);
    statsBar.addEventListener('wheel', e => { if (statsBar.scrollWidth <= statsBar.clientWidth + 2 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; statsBar.scrollLeft += e.deltaY; e.preventDefault(); }, { passive: false });
  }
  $('btnTasks').innerHTML = svg('tasks');
  $('btnMenu').insertAdjacentHTML('afterbegin', svg('menu'));
  $('btnPause').onclick = () => { togglePause(); setTempoMenu(false); };
  $('btnTasks').onclick = () => { closeQuickMenu(); setTempoMenu(false); sfx('click'); openTasks(); };
  $('btnTempo').onclick = () => { closeQuickMenu(); audioInit(); setTempoMenu($('btnTempo').getAttribute('aria-expanded')!=='true',true); };
  for (const b of $('tempoMenu').querySelectorAll('[data-vel]')) b.onclick = () => { audioInit(); setPlaySpeed(+b.dataset.vel); sfx('click'); setTempoMenu(false); };
  setPlaySpeed(S.speed); syncPauseButton();
  $('btnMenu').onclick = e => { e.stopPropagation(); setTempoMenu(false); toggleQuickMenu(); };
  $('btnAvisos').onclick = e => { e.stopPropagation(); closeQuickMenu(); setTempoMenu(false); audioInit(); sfx('click'); abrirAvisosPerdidos(); };
  // pincel fino/largo como opção das ferramentas de desenho
  for (const b of $('brushSeg').querySelectorAll('button[data-brush]')) {
    b.innerHTML = svg(b.dataset.brush === '1' ? 'brush1' : 'brush2') + `<span>${b.dataset.brush === '1' ? 'Fino' : 'Largo'}</span>`;
    b.onclick = () => { S.brush = +b.dataset.brush; refreshTools(); sfx('toolBubble'); };
  }
  $('terrainUndo').onclick=()=>applyTerrainHistory(true);$('terrainRedo').onclick=()=>applyTerrainHistory(false);refreshTerrainHistory();
  addEventListener('resize',positionToolOptions);
  if(window.visualViewport)visualViewport.addEventListener('resize',positionToolOptions);
  if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(()=>positionToolOptions());observer.observe(nav);}
  buildQuickMenu();
  refreshAccountBtn();
  $('btnRevoada').onclick = revoada;
  refreshTools();
}
const TOOL_CD = { water: 12, plant: 20 };
// 0..1: quanto a ferramenta já recarregou
function toolCharge(id) {
  const until = id === 'water' ? colony.waterToolT : id === 'plant' ? colony.plantT : 0;
  if (!TOOL_CD[id]) return 1;
  const dur = TOOL_CD[id];
  return clamp(1 - ((until || 0) - colony.time) / dur, 0, 1);
}
function updateToolCharges() {
  for (const id of ['water', 'plant']) {
    const b = $('tool-' + id); if (!b) continue;
    const c = toolCharge(id), was = b.dataset.ready === '1', now = c >= 1;
    const value = c.toFixed(3);
    if(b.style.getPropertyValue('--charge') !== value) b.style.setProperty('--charge', value);
    b.classList.toggle('charging', !now);
    if (b.dataset.ready !== (now ? '1' : '0')) {
      const tool = TOOLS.find(t => t.id === id);
      b.setAttribute('aria-label', tool.label + (now ? ', disponível' : ', recarregando'));
    }
    if (now && !was && b.dataset.ready !== undefined) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); if (S.tool === id) sfx('ready'); }
    b.dataset.ready = now ? '1' : '0';
  }
  const item = ['water', 'plant'].includes(S.tool);
  canvas.style.cursor = S.mode !== 'play' ? 'default' : item || ['dig', 'room', 'fill'].includes(S.tool) ? 'crosshair' : 'grab';
}
// cursor desenhado: nuvem enche de água, folha fica verde, muda cresce
function drawToolCursor(t) {
  // Mesmo anel amarelo tracejado do Cavar, sem preenchimento.
  if (!S.hover || !['water', 'plant'].includes(S.tool) || S.mode !== 'play') return;
  const sc = scale(), p = S.hover, ready = toolCharge(S.tool) >= 1;
  const r = S.tool === 'water' ? 7 * CS : 1.6 * CS;
  ctx.save();
  ctx.setTransform(DPR * sc, 0, 0, DPR * sc, DPR * (SW / 2 - cam.x * sc), DPR * (SH / 2 - cam.y * sc));
  drawSelectionRing(ctx,p.x,p.y,r,sc,ready?.85:.40,ready&&!matchMedia('(prefers-reduced-motion: reduce)').matches?-t*4:0);
  ctx.restore();
}
// Posiciona o seletor junto ao botão real; nada de medições por quadro.
function positionToolOptions(){
  const panel=$('toolOpts'),brush=$('brushSeg'),picker=$('roomPicker'),button=$('tool-'+S.tool);
  if(!panel||panel.hidden||toolOptionsClosing||!button||$('hud').hidden)return;
  const hud=$('hud').getBoundingClientRect(),dock=$('tools').getBoundingClientRect(),anchor=button.getBoundingClientRect();
  const mobile=matchMedia('(max-width: 700px)').matches;
  const pad=8,gap=9;
  panel.classList.toggle('tool-opts-mobile',mobile);
  panel.classList.toggle('tool-opts-reverse',mobile);
  panel.classList.remove('tool-opts-left');
  const bh=brush.offsetHeight;
  let w=panel.offsetWidth,h=panel.offsetHeight,x,y;
  if(!w||!h)return;
  const centerY=(anchor.top+anchor.bottom)/2-hud.top,centerX=(anchor.left+anchor.right)/2-hud.left;
  if(mobile){
    x=clamp(centerX-w/2,pad,Math.max(pad,hud.width-w-pad));
    y=Math.max(pad,dock.top-hud.top-gap-h);
  }else{
    x=dock.right-hud.left+gap;
    if(x+w>hud.width-pad&&dock.left-hud.left>=w+gap+pad){x=dock.left-hud.left-gap-w;panel.classList.add('tool-opts-left');}
    x=clamp(x,pad,Math.max(pad,hud.width-w-pad));
    // Câmara: centraliza o conjunto completo em relação à barra, não ao pincel.
    // Cavar/Aterrar continuam com o seletor alinhado ao próprio botão.
    const dockCenter=(dock.top+dock.bottom)/2-hud.top;
    if(!picker.hidden){
      const statBottom=$('hud').querySelector('.stats')?.getBoundingClientRect().bottom||hud.top;
      const topRightBottom=$('hud').querySelector('.top-right')?.getBoundingClientRect().bottom||hud.top;
      const safeTop=Math.min(Math.max(pad,Math.max(statBottom,topRightBottom)-hud.top+gap),Math.max(pad,hud.height-h-pad));
      panel.classList.add('tool-opts-reverse');
      y=clamp(dockCenter-h/2,safeTop,Math.max(safeTop,hud.height-h-pad));
    }else y=clamp(centerY-bh/2,pad,Math.max(pad,hud.height-h-pad));
  }
  panel.style.left=x+'px';panel.style.top=y+'px';
}
let toolOptionsMotion=0,toolOptionsClosing=false;
function toolOptionDirection(panel){
  const mobile=panel.classList.contains('tool-opts-mobile'),left=panel.classList.contains('tool-opts-left');
  return {dx:mobile?0:left?10:-10,dy:mobile?10:0,origin:mobile?'50% 100%':left?'100% 50%':'0% 50%'};
}
function stopToolOptionMotion(){
  for(const el of [$('brushSeg'),$('roomPicker')])el.getAnimations?.().forEach(a=>a.cancel());
}
function animateToolOptions(){
  const panel=$('toolOpts'),brush=$('brushSeg'),picker=$('roomPicker');
  ++toolOptionsMotion;toolOptionsClosing=false;panel.inert=false;
  stopToolOptionMotion();
  if(panel.hidden||restReducedMotion.matches||!brush.animate)return;
  const {dx,dy,origin}=toolOptionDirection(panel);
  for(const el of [brush,picker]){
    if(el.hidden)continue;
    el.style.transformOrigin=origin;
    el.animate([
      {opacity:0,transform:'translate('+dx+'px,'+dy+'px) scale(.94)'},
      {opacity:1,transform:'translate('+(-dx*.08)+'px,'+(-dy*.08)+'px) scale(1.012)',offset:.78,easing:'ease-out'},
      {opacity:1,transform:'translate(0,0) scale(1)'}
    ],{duration:420,easing:'cubic-bezier(.22,.65,.32,1)'});
  }
}
function closeToolOptions(){
  const panel=$('toolOpts'),brush=$('brushSeg'),picker=$('roomPicker');
  if(panel.hidden||toolOptionsClosing)return;
  const token=++toolOptionsMotion;
  toolOptionsClosing=true;panel.inert=true;
  const finish=()=>{
    if(token!==toolOptionsMotion)return;
    panel.hidden=true;picker.hidden=true;toolOptionsClosing=false;
    stopToolOptionMotion();
  };
  if(restReducedMotion.matches||!brush.animate||$('hud').hidden){finish();return;}
  const {dx,dy,origin}=toolOptionDirection(panel);
  const animations=[];
  for(const el of [brush,picker]){
    if(el.hidden)continue;
    // Continua da aparência atual, inclusive quando o usuário fecha durante a entrada.
    const cs=getComputedStyle(el),from={opacity:cs.opacity,transform:cs.transform};
    el.getAnimations().forEach(a=>a.cancel());
    el.style.transformOrigin=origin;
    animations.push(el.animate([from,{opacity:0,transform:'translate('+dx+'px,'+dy+'px) scale(.95)'}],
      {duration:280,easing:'cubic-bezier(.4,0,.55,1)',fill:'forwards'}));
  }
  Promise.allSettled(animations.map(a=>a.finished)).then(finish);
}
function selectTool(id) {
  if(isObservationMode())id='hand';
  if(id==='leaf')id='hand';
  resetHandTaps();
  if(id==='inspect'&&S.tool==='inspect')id='hand';
  if(S.tool!==id&&nestInspect)hideInspect();
  const again=S.tool===id,panel=$('toolOpts'),picker=$('roomPicker');
  const wasHidden=panel.hidden||toolOptionsClosing,wasPickerHidden=picker.hidden;
  S.tool=id;refreshTools();
  if(['dig','room','fill'].includes(id)){
    picker.hidden=id!=='room'||(again&&!wasPickerHidden);
    panel.hidden=false;
    if(wasHidden){++toolOptionsMotion;toolOptionsClosing=false;panel.inert=false;stopToolOptionMotion();}
    positionToolOptions();
    if(wasHidden||!again||wasPickerHidden!==picker.hidden){animateToolOptions();sfx('toolBubble');}
  }else closeToolOptions();
  S._lastTool=id;
  closeQuickMenu();
}
function toggleBrush() { S.brush = S.brush === 1 ? 2 : 1; refreshTools(); }
function refreshTools() {
  refreshTerrainHistory();
  for (const t of TOOLS) {
    if (t.id === 'sep') continue;
    const b = $('tool-' + t.id); if (!b) continue;
    b.classList.toggle('on', t.id === S.tool);b.setAttribute('aria-pressed',String(t.id===S.tool));
    if (t.id === 'room') {
      let sw = b.querySelector('.swatch'); if (!sw) { sw = document.createElement('i'); sw.className = 'swatch'; b.append(sw); }
      const room=roomChoice();
      // O fundo do botão ativo identifica a câmara; a picareta mantém a cor original.
      const tint=rgb(room.id===ROOM_TRASH?[137,151,96]:room.color);
      b.style.setProperty('--room-button-color',tint);
      sw.style.background=tint;
      b.setAttribute('aria-label','Câmara: '+room.name);
      b.title=room.name+' · '+t.tip;
    }
  }
  for (const b of $('roomPicker').querySelectorAll('button')) b.classList.toggle('on', +b.dataset.room === S.roomType);
  for (const b of $('brushSeg').querySelectorAll('button[data-brush]')) { const on = +b.dataset.brush === S.brush; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
}
// ---------- menu compacto (funções secundárias) ----------
// Notificações por colônia: apenas lotes de novidades, nunca status da conta.
// Campos escalares opcionais, salvos junto à colônia (saves anteriores começam em zero).
const MENU_ACH_BATCH=3,MENU_REPORT_BATCH=5,MENU_REPORT_INTERVAL=DAY*2;
function initMenuNotices(){
  if(!Number.isFinite(colony.menuAchUnread))colony.menuAchUnread=0;
  if(!Number.isFinite(colony.menuReportUnread))colony.menuReportUnread=0;
  if(!Number.isFinite(colony.menuReportReadAt))colony.menuReportReadAt=colony.time;
}
function menuNoticeFlags(){
  if (S.mode !== 'play') return {};
  initMenuNotices();
  return {
    naturalize: colony.natHint===1,
    history: colony.historyUnread > 0,
    achievements: colony.menuAchUnread >= MENU_ACH_BATCH,
    report: !isObservationMode() && colony.menuReportUnread >= MENU_REPORT_BATCH &&
      colony.time - colony.menuReportReadAt >= MENU_REPORT_INTERVAL
  };
}
function refreshMenuNotices(){
  const btn=$('btnMenu');if(!btn)return;
  const flags=menuNoticeFlags(), any=Object.values(flags).some(Boolean);
  btn.classList.toggle('menu-alert',any);
  btn.classList.toggle('nat-alert',!!flags.naturalize);
  const label=flags.naturalize?'Abrir menu. Há uma sugestão para o formigueiro.':any?'Abrir menu: novidades na colônia':'Abrir menu';
  if(btn.getAttribute('aria-label')!==label)btn.setAttribute('aria-label',label);
  btn.title=any?'Menu · novidades na colônia':'Menu';
  const suggestion=$('quickMenu').querySelector('[data-q="naturalize"]');
  if(suggestion){
    suggestion.querySelector('.menu-notice-dot').hidden=!flags.naturalize;
    hudText('qmNaturalStatus',flags.naturalize?'Sugestão para o seu ninho':'Reorganizar câmaras e túneis');
  }
  for (const [id, group] of Object.entries(QUICK_GROUPS)) {
    const dot = $('quickMenu').querySelector(`[data-q="${id}"] .menu-notice-dot`);
    if (dot) dot.hidden = !group.tabs.some(([key]) => flags[key]);
  }
  for (const tab of $('sheet').querySelectorAll('.quick-tabs button')) {
    tab.querySelector('.menu-notice-dot').hidden = !flags[tab.dataset.tab];
  }
}
function readMenuNotice(kind){
  initMenuNotices();
  if(kind==='naturalize'){
    colony.natHint=2;
    toastQ=toastQ.filter(q=>q.kind!=='nat-hint');
    for(const m of $('toast').querySelectorAll('.nat-hint'))m.remove();
  }
  else if(kind==='achievements')colony.menuAchUnread=0;
  else if(kind==='report'){colony.menuReportUnread=0;colony.menuReportReadAt=colony.time;}
  refreshMenuNotices();saveSoon();
}
function isObservationMode(){return S.mode==='play'&&colony.observationMode===true;}
function syncObservationUI(){
  const active=isObservationMode();
  document.body.classList.toggle('observation-active',active);
  const indicator=$('observationIndicator');if(indicator)indicator.hidden=!active;
  const stats=$('observationStats');if(stats)stats.hidden=!active;
  if(active)refreshObservationStats(true);
  statsFade();
  const label=$('qmObserveStatus');if(label)label.textContent=active?'Ativo · retomar controle':'As formigas cuidam do ninho';
  $('btnRevoada').hidden=active||!reproductiveReady();
}
function setObservationMode(enabled){
  if(S.mode!=='play'||S.restoreBusy)return;
  const active=enabled===true;if(active===isObservationMode())return;
  finishTerrainStroke();COLONY_CARE.stopClean(false);
  if(active)colony.observationStartedAt=colony.time;
  else{
    const elapsed=Math.max(0,colony.time-(Number(colony.observationStartedAt)||colony.time));
    // Expedições não iniciadas não expiram só por passar tempo contemplando.
    for(const row of colony.journeyEntrances||[])if(Array.isArray(row)&&Number.isFinite(row[1]))row[1]+=elapsed;
    delete colony.observationStartedAt;
  }
  colony.observationMode=active;colony.assignT=0;
  colony.buildRequest=null;
  if(active)colony.autoT=Math.min(colony.autoT??DAY*.9,DAY*.65/Math.min(5,Math.max(1,Math.sqrt(ants.length/250))));
  if(!active&&typeof MF_AUSENCIA!=='undefined')MF_AUSENCIA.aoVivo();
  selectTool('hand');hideInspect();resetEventMarkers();setTempoMenu(false);closeHudStat(false);
  S.eventCamera=null;S.handPulse=null;S.invalidToolTap=null;S.hover=null;S.lastPaint=null;
  resetZoom();setPlaySpeed(1);toastQ.length=0;$('toast').replaceChildren();
  if(active){S.paused=false;S.modalPaused=false;syncPauseButton();}
  syncObservationUI();refreshMenuNotices();saveGame();
}
function openObservation(){
  if(S.timelapse)MF_AUSENCIA.aoVivo();
  const active=isObservationMode();
  openModal(`<div class="modal-heading observation-heading"><span class="modal-heading-icon">${mi('eye')}</span><div><h2>Modo Observação</h2><p class="small-note">${curto('Veja como as formigas organizam o ninho.','Só olhar o ninho.')}</p></div></div>
    <div class="observe-state ${active?'is-active':''}"><span class="observe-dot ${active?'on':''}"></span><b>${active?'Observação ativa':'Modo normal'}</b></div>
    <p class="observe-intro">${active?'Pause ou acelere aqui.':curto('As formigas cuidam do ninho enquanto você observa.','Elas cuidam de tudo sozinhas.')}</p>
    <div class="observe-benefits">
      <div><span class="observe-benefit-icon">${statSvg('ant')}</span><span><b>Cuidado automático</b><small class="so-pc">As formigas fazem as tarefas.</small></span></div>
      <div><span class="observe-benefit-icon">${mi('disk')}</span><span><b>Progresso salvo</b><small>${curto('Ao voltar, você continua neste modo.','Você volta neste modo.')}</small></span></div>
    </div>
    <div class="observe-safety">${settingsIcon('shield')}<span>${curto('Pode haver ataques e perdas. A colônia continua existindo.','Pode haver ataques e perdas.')}</span></div>
    ${active?'<div class="observe-controls"><button type="button" id="observePause">'+observationPauseLabel()+'</button><button type="button" id="observeSpeed">'+svg('play')+'<span>Velocidade '+S.speed+'×</span></button></div>':''}
    <div class="actions observe-actions"><button type="button" class="primary" id="observeToggle">${mi(active?'back':'eye')}${active?'Retomar o controle':'Iniciar observação'}</button></div>
    <details class="observe-more"><summary>O que acontece quando eu saio?</summary><p>As formigas continuam vivendo, por até 6 dias do jogo. Quando você volta, vê tudo o que mudou. Com pressa? Toque em <b>Ver ao vivo</b>.</p></details>`,()=>{
    $('observeToggle').onclick=()=>{audioInit();sfx('uiDrop');setObservationMode(!active);closeModal();};
    if(active){
      $('observePause').onclick=()=>{
        // A janela já suspendeu a simulação. Mude apenas o estado ao fechar.
        S.modalPaused=!S.modalPaused;
        simAccumulator=0;
        syncPauseButton();
        $('observePause').innerHTML=observationPauseLabel();
        sfx('uiDrop');
      };
      $('observeSpeed').onclick=()=>{setPlaySpeed(S.speed===1?2:S.speed===2?4:1);sfx('click');};
    }
  });
}
// As abas usam as telas originais. Voltar sai do grupo sem refazer o caminho entre abas.
const QUICK_GROUPS = {
  journal: {
    title: 'Diário da colônia', icon: 'diary',
    tabs: [
      ['album', 'Álbum', () => MF_FOTO.abrirAlbum()],
      ['history', 'História e projetos', () => COLONY_HISTORY.open()]
    ]
  },
  progress: {
    title: 'Progresso da colônia', icon: 'chart',
    tabs: [
      ['achievements', 'Conquistas', openAchievements],
      ['diary', 'Descobertas', openDiary],
      ['report', 'Relatório', () => openReport()]
    ]
  },
  account: {
    title: 'Conta e salvamento', icon: 'antHead',
    tabs: [
      ...(CLOUD.enabled ? [['profile', 'Conta e nuvem', openAccount]] : []),
      ['saves', 'Importar e exportar', openSaveTransfer]
    ]
  }
};
const quickNoticeDot = '<i class="menu-notice-dot" role="img" aria-label="Novidades" hidden></i>';
function quickNavKeys(event, keys) {
  if (!keys.includes(event.key)) return;
  const buttons = [...event.currentTarget.querySelectorAll('button')];
  const index = buttons.indexOf(event.target);
  if (index < 0) return;
  event.preventDefault();
  const delta = event.key === keys[0] ? -1 : 1;
  buttons[(index + delta + buttons.length) % buttons.length].focus();
}
function installQuickTabs(groupId, active) {
  if (modalParent !== returnToQuickMenu) return;
  const sheet = $('sheet'), head = sheet.querySelector('.cozy-modal-head, .rp-head');
  const { title, tabs } = QUICK_GROUPS[groupId];
  sheet.scrollTop = 0;
  if (tabs.length < 2 || !head) return;
  head.querySelector('h2').textContent = title;
  const nav = document.createElement('nav');
  nav.className = 'quick-tabs';
  nav.dataset.group = groupId;
  nav.setAttribute('aria-label', title);
  for (const [id, label, open] of tabs) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.tab = id;
    button.innerHTML = label + quickNoticeDot;
    if (id === active) button.setAttribute('aria-current', 'page');
    else button.onclick = () => {
      if (sheet.inert || S.restoreBusy) return;
      sfx('uiPaper');
      openSubmenu(open, returnToQuickMenu);
    };
    nav.append(button);
  }
  nav.onkeydown = event => quickNavKeys(event, ['ArrowLeft', 'ArrowRight']);
  head.append(nav);
  refreshMenuNotices();
  nav.querySelector('[aria-current]').focus({preventScroll:true});
}
function buildQuickMenu() {
  const row = (id, icon, label, extra = '') =>
    `<button type="button" role="menuitem" data-q="${id}">${icon === 'observe' ? mi('eye') : svg(icon)}<span><b>${label}</b>${extra}</span>${(QUICK_GROUPS[id] || id==='naturalize') ? quickNoticeDot : ''}</button>`;
  const group = (id, extra) => row(id, QUICK_GROUPS[id].icon, QUICK_GROUPS[id].title, extra);
  $('quickMenu').innerHTML = `
    <div class="quick-head">
      <b>Menu</b>
      <button type="button" class="cozy-close" id="quickPhoto" title="Tirar foto" aria-label="Tirar foto">${svg('camera')}</button>
      <button type="button" class="cozy-close" id="quickClose" title="Fechar" aria-label="Fechar">${cozyCloseSVG}</button>
    </div>
    <div class="quick-lista">
      ${row('observe','observe','Modo Observação','<small id="qmObserveStatus"></small>')}
      ${row('naturalize','dig','Naturalizar formigueiro','<small id="qmNaturalStatus"></small>')}
      ${row('acomp','star','Formigas acompanhadas','<small id="qmAcomp"></small>')}
      ${group('journal','<small>Fotos, memórias e projetos</small>')}
      ${group('progress','<small>Conquistas, descobertas e estatísticas</small>')}
      <hr>
      ${group('account','<small id="qmSync"></small>')}
      ${row('share','share','Compartilhar seu formigueiro')}
      ${row('cfg','gear','Configurações')}
    </div>
    <div class="quick-pe">${row('home','home','Menu principal','<small>Salvar e voltar aos formigueiros</small>')}</div>`;
  $('quickMenu').querySelector('[data-q="naturalize"]').setAttribute('aria-haspopup','dialog');
  $('quickClose').onclick = closeQuickMenu;
  $('quickMenu').onkeydown = event => quickNavKeys(event, ['ArrowUp', 'ArrowDown']);
  $('quickPhoto').onclick = () => {
    closeQuickMenu(); sfx('click');
    setTimeout(() => {
      if ($('modal').hidden && !$('quickMenu').classList.contains('open')) MF_FOTO.abrir();
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 330);
  };
  const actions = {observe:openObservation, naturalize:() => MF_NATURALIZAR.confirmar(), acomp:() => MF_ACOMP.abrirLista(), share:() => VISITA.openShare(), cfg:openSettings};
  for (const button of $('quickMenu').querySelectorAll('[data-q]')) button.onclick = () => {
    const id = button.dataset.q;
    lastQuickItem = button;
    closeQuickMenu(); sfx('click');
    if (id === 'home') return goMenu();
    const open = QUICK_GROUPS[id]?.tabs[0][2] || actions[id];
    openSubmenu(open, returnToQuickMenu);
  };
}
function toggleQuickMenu() { $('btnMenu').getAttribute('aria-expanded')==='true' ? closeQuickMenu() : openQuickMenu(); }
let quickCloseTimer=null, lastQuickItem=null;
function openQuickMenu(returning = false) {
  if(S.naturalizing)return;
  if(S.timelapse)MF_AUSENCIA.aoVivo();
  clearTimeout(quickCloseTimer);quickCloseTimer=null;
  audioInit();sfx('uiDrop');refreshAccountBtn();MF_ACOMP.atualizarMenu();syncObservationUI();refreshMenuNotices();
  const m=$('quickMenu'),wasHidden=m.hidden;
  m.hidden=false;m.inert=false;
  $('btnMenu').setAttribute('aria-expanded','true');$('btnMenu').classList.add('on');
  if(wasHidden){m.classList.remove('open');void m.offsetWidth;}
  m.classList.add('open');
  if (!returning) m.querySelector('.quick-lista').scrollTop = 0;
  const focus = returning && lastQuickItem ? lastQuickItem : m.querySelector('.quick-lista [data-q]');
  if (returning || matchMedia('(pointer:fine)').matches) focus.focus({preventScroll:true});
}
function closeQuickMenu() {
  const m = $('quickMenu'); if (m.hidden || $('btnMenu').getAttribute('aria-expanded') !== 'true') return;
  audioInit(); sfx('menuWood');
  m.classList.remove('open'); m.inert=true; $('btnMenu').setAttribute('aria-expanded', 'false'); $('btnMenu').classList.remove('on');
  clearTimeout(quickCloseTimer);quickCloseTimer=setTimeout(() => { if ($('btnMenu').getAttribute('aria-expanded')!=='true') m.hidden = true;quickCloseTimer=null; }, matchMedia('(prefers-reduced-motion: reduce)').matches?0:330);
}
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('#quickMenu, #btnMenu')) closeQuickMenu();
  if (!e.target.closest('#tempoMenu, #btnTempo')) setTempoMenu(false);
  if (!e.target.closest('#hudStatPanel,.stats [data-stat],#observationStats [data-stat]')) closeHudStat();
});
addEventListener('keydown', e => { if (e.key === 'Escape') { closeQuickMenu(); setTempoMenu(false); closeHudStat(); } });
function playerPaused(){return S.paused&&!S.modalPaused;}
function observationPauseLabel(){
  const paused=playerPaused();
  return svg(paused?'play':'pause')+'<span>'+(paused?'Continuar':'Pausar')+'</span>';
}
function syncObservationStatus(){
  if(!isObservationMode())return;
  const indicator=$('observationIndicator'),paused=playerPaused();
  const label=S.timelapse?'Atualizando…':paused?'Pausado':'Observando '+S.speed+'×';
  hudText('obsModeLabel',label);
  indicator.setAttribute('aria-label',label);
  indicator.classList.toggle('is-paused',paused||S.timelapse);
}
// Um botão só mostra o estado (rodando ou em pausa) e a velocidade; as escolhas ficam no menu dele.
function syncTempoButton(){
  const b=$('btnTempo'),paused=playerPaused(),state=paused?'Pausado':S.speed+'×';
  b.querySelector('.tempo-ic').innerHTML=svg(paused?'pause':'play');
  b.querySelector('b').textContent=S.speed+'×';
  b.classList.toggle('em-pausa',paused);
  b.title='Tempo: '+state;
  b.setAttribute('aria-label',b.title);
}
function setTempoMenu(open,som){
  const b=$('btnTempo'),m=$('tempoMenu');
  if((b.getAttribute('aria-expanded')==='true')===open)return;
  if(som)sfx(open?'uiDrop':'menuWood');
  const dentro=m.contains(document.activeElement);
  m.classList.toggle('open',open);m.inert=!open;b.setAttribute('aria-expanded',String(open));
  if(!open&&dentro)b.focus({preventScroll:true});
}
function setPlaySpeed(speed){
  if(S.timelapse)MF_AUSENCIA.aoVivo();
  S.speed=speed;
  simAccumulator=0;
  for(const b of $('tempoMenu').querySelectorAll('[data-vel]'))b.setAttribute('aria-pressed',String(+b.dataset.vel===speed));
  syncTempoButton();
  const observationButton=$('observeSpeed');
  if(observationButton)observationButton.querySelector('span').textContent='Velocidade '+speed+'×';
  syncObservationStatus();
}
function syncPauseButton() {
  const button=$('btnPause'),paused=playerPaused(),label=paused?'Continuar':'Pausar';
  button.innerHTML=svg(paused?'play':'pause')+'<span>'+label+'</span>';
  button.setAttribute('aria-label',label);
  button.title=label+' (espaço)';
  syncTempoButton();
  syncObservationStatus();
}
function togglePause() {
  if(S.timelapse)MF_AUSENCIA.aoVivo();
  simAccumulator=0;
  audioInit();sfx('uiDrop');
  S.paused=!S.paused;
  syncPauseButton();
}
function hudText(id,value){const el=$(id),next=String(value);if(el.textContent!==next)el.textContent=next;}
function observationValues(snapshot, population, moisture, food, capacity, reserve){
  const weather=snapshot.weather||'Clima';
  const glyph=({'Chuva':'rain','Tempestade':'rain','Seca':'sun','Ventania':'wind','Noite calma':'moon','Tempo firme':'sun'})[weather]||'sun';
  const pct=capacity>0?Math.max(0,Math.min(100,food/capacity*100)):0;
  const useReserve=capacity===0||(food<.01&&reserve>0);
  return {season:snapshot.season.name,seasonId:snapshot.season.id,weather,glyph,temperature:Math.round(snapshot.temp)+'°C',population:Math.max(0,population),moisture:Math.round(moisture)+'%',foodLabel:useReserve?'Reserva':'Alimento',food:useReserve?Math.round(Math.max(0,reserve)*10)/10+' un.':pct>0&&pct<1?'<1%':Math.round(pct)+'%',foodTitle:useReserve?'Reserva nutritiva disponível':'Ocupação do jardim de fungos (alimento da colônia)'};
}
let observeStatsAt=0;
function refreshObservationStats(force=false){
  if(!isObservationMode())return;
  const now=performance.now();if(!force&&now<observeStatsAt)return;observeStatsAt=now+500;
  const snapshot=ECO.snapshot();
  const x=observationValues(snapshot,ants.filter(a=>!a.dead).length,colony.moist,fungusTotal(),world.stats.gardenCells.length,Number(colony.reserve)||0);
  syncObservationStatus();
  const icons={rain:'<path d="M7 15h10a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.2A3.5 3.5 0 0 0 7 15Zm2 3-1 3m5-3-1 3m5-3-1 3"/>',wind:'<path d="M3 8h13a3 3 0 1 0-3-3M3 12h17M3 16h10a3 3 0 1 1-3 3"/>'};
  const icon=(id,key,html)=>{const node=$(id).querySelector('i');if(node.dataset.icon!==key){node.dataset.icon=key;node.innerHTML=html;}};
  icon('obsSeason',x.seasonId,seasonSvg(x.seasonId));$('obsSeason').dataset.season=x.seasonId;
  icon('obsWeather',x.glyph,icons[x.glyph]?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icons[x.glyph]+'</svg>':statSvg(x.glyph));
  icon('obsPop','ant',statSvg('ant'));icon('obsMoist','drop',statSvg('drop'));icon('obsFood','fungus',statSvg('fungus'));
  hudText('obsSeasonValue',x.season);hudText('obsWeatherLabel',x.weather);hudText('obsWeatherValue',x.temperature);hudText('obsPopValue',x.population.toLocaleString('pt-BR'));hudText('obsMoistValue',x.moisture);hudText('obsFoodLabel',x.foodLabel);hudText('obsFoodValue',x.food);
  if(!force)statsFade();
  $('obsFood').title=x.foodTitle;$('obsMoist').title='Umidade do ninho';$('obsWeather').title='Clima e temperatura na superfície';
}
function updateHUD() {
  refreshObservationStats();
  updateTaskBadge();
  const f = fungusTotal(), gc = world.stats.gardenCells.length;
  hudText('vDay',Math.floor(colony.time / DAY) + 1);
  const dayIc = dayFactor() > 0.45 ? 'sun' : 'moon', di = $('stDay').querySelector('i');
  if (di.dataset.ic !== dayIc) { di.dataset.ic = dayIc; di.innerHTML = statSvg(dayIc); }
  const si = ECO.seasonInfo(), se = $('stSeason'), sic = se.querySelector('i');
  if (sic.dataset.ic !== si.season.id) { sic.dataset.ic = si.season.id; sic.innerHTML = seasonSvg(si.season.id); $('vSeason').textContent = si.season.name; se.className = 'stat season s-' + si.season.id; }
  hudText('vSeason',si.season.name);
  se.title = si.season.name+' · '+seasonCountdown(si);
  hudText('vPop',ants.length);
  const pct=gc?f/gc*100:0;
  hudText('vFungus',gc ? (pct>0&&pct<1?'<1%':Math.round(pct)+'%') : '—');
  const hudNow=performance.now();
  if(hudNow>=(S.hudDetailAt||0)||S.hudDetailOwner!==colony){
    S.hudDetailAt=hudNow+1000;S.hudDetailOwner=colony;
    let gardeners=0;for(const a of ants)if(a.job==='garden'&&!a.dead)gardeners++;
    $('stFungus').title=gc?(`Jardim de fungos: ${f.toFixed(2)} de ${gc} unidades · ${gardeners} jardineiras`):'Construa um jardim de fungos';
    if(!isObservationMode())statsFade();
  }
  hudText('vLeaves',(colony.leaves||0)+(colony.leafCulture?.length||0));
  hudText('vMoist',Math.round(colony.moist) + '%');
  hudText('vBrood',brood.length);
  $('stFungus').classList.toggle('warn', (gc && f < 1.5) || colony.starveT > 0);
  $('stMoist').classList.toggle('warn', colony.moist < 22 || colony.moist > 95);
  for(const el of document.querySelectorAll('.stats [data-stat],#observationStats [data-stat]')){
    const value=el.querySelector('b')?.textContent||'';
    const label=(el.id==='obsFood'?'Alimentação':HUD_STAT_LABELS[el.dataset.stat])+': '+value+'. Ver explicação.';
    if(el.getAttribute('aria-label')!==label)el.setAttribute('aria-label',label);
  }
  refreshHudStat();
  if(hudNow>=(S.extraHudAt||0)){S.extraHudAt=hudNow+1000;updateGoals();refreshMenuNotices();updateDiaryMilestones();COLONY_CARE.tips();MF_NATURALIZAR.sugerir();}
  if(nestInspect)refreshNestInspect();
  if (S.follow) { if (!(ants.includes(S.follow)||reproductives.includes(S.follow))) { const lost=S.follow;hideInspect(); toast(lost.departed?`${esc(lost.name)} partiu na revoada.`:`${esc(lost.name)} morreu (${esc(lost.cause || 'causa desconhecida')}).`); } else if(S.acompLeve!==S.follow) showInspect(S.follow); }
}
// a barra de indicadores rola na horizontal; o esmaecido só aparece onde há mais conteúdo
function statsFade() {
  const el = isObservationMode() ? $('observationStats') : document.querySelector('.stats');
  if (!el || !el.clientWidth) return;
  const over = el.scrollWidth > el.clientWidth + 2;
  const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 3, atStart = el.scrollLeft <= 2;
  el.classList.toggle('fade-end', over && !atEnd);
  el.classList.toggle('fade-start', over && !atStart);
}
function updateGoals() {
  const fresh=[];
  for (const g of GOALS) {
    const done = colony.goalsDone.includes(g.id);
    if (!done && g.check()) { colony.goalsDone.push(g.id); fresh.push(g); }
  }
  // Cadência: no máximo um aviso de conquista a cada ~quarto de dia; o que chegar nesse intervalo é agrupado.
  if(colony.time<goalLastAt){goalHold=[];goalLastAt=-1e9;} // outro save/colônia
  goalHold.push(...fresh);
  if(goalHold.length&&(isObservationMode()||colony.time-goalLastAt>DAY*.25)){
    const batch=goalHold.splice(0);goalLastAt=colony.time;
    if(batch.length===1)onGoal(batch[0]);
    else flushGoals(batch);
  }
  $('btnRevoada').hidden = isObservationMode()||!reproductiveReady();
}
let goalHold=[],goalLastAt=-1e9;
function flushGoals(fresh){
  {
    // Várias de uma vez: registradas em silêncio, um único aviso e um único bônus de folhas.
    for(const g of fresh)onGoal(g,true);
    toast('<div class="achievement-toast">'+achievementBadge()+'<div class="achievement-copy"><small>Conquistas desbloqueadas</small><b>'+fresh.length+' marcos alcançados</b><span class="achievement-fact">Veja em Conquistas, no menu</span></div></div>','achievement',5);
    piles.push({ x: clamp((world.entrances[0] ?? GW / 2) + Math.round(rr(-12, 12)), 3, GW - 4), n: 5 });
  }
}
// Os objetivos aparecem na janela do sino, junto dos avisos.
function goalListHTML(){
  let html = '', shown = 0, firstOpen = true;
  const done = GOALS.filter(g => colony.goalsDone.includes(g.id));
  const lastDone = done.slice(-1);
  for (const g of lastDone) html += `<li class="done"><span class="goal-achievement-icon">${svg('achievement')}</span><span>${g.text}</span></li>`;
  for (const g of GOALS) {
    if (colony.goalsDone.includes(g.id) || shown >= 3) continue;
    html += `<li class="${firstOpen ? 'current' : ''}"><span class="box"></span><span>${g.text}<span class="prog">${g.prog()}</span></span></li>`;
    shown++; firstOpen = false;
  }
  if (!shown) html += `<li class="current"><span class="box"></span><span>Você atingiu todos os marcos. Pode continuar a explorar o ninho e acompanhar as revoadas.</span></li>`;
  return {html, progress: done.length + '/' + GOALS.length};
}
// As conquistas usam os marcos já persistidos no save, sem duplicar a progressão.
const ACHIEVEMENT_TITLES = {
  dig:'Primeiros túneis', garden:'Jardineira da colônia', nursery:'Uma nova geração',
  pop20:'Primeiras vinte', olheiro:'Novos caminhos', trash:'Ninho organizado',
  deep:'Um metro abaixo', find:'Tesouros do solo', defend:'Defesa da colônia',
  pop60:'Colônia em crescimento', deep3:'Explorando as profundezas', pop120:'Colônia madura',
  pop180:'Uma grande família', day15:'Quinze dias de história', birth250:'250 novas vidas',
  raid5:'Fortaleza subterrânea', bird10:'Protetor do jardim', flight5:'Novos horizontes',
  pop250:'250 formigas', day40:'Quarenta dias de história', birth1000:'Mil novas vidas',
  day80:'Oitenta dias de história', day120:'Um legado vivo', isolar_residuos:'Higiene subterrânea'
};
function achievementTitle(g){return g.title || ACHIEVEMENT_TITLES[g.id] || g.text.replace(/<[^>]+>/g,'');}
function achievementBadge(){return '<span class="achievement-badge" aria-hidden="true">'+svg('achievement')+'</span>';}
function openAchievements(){
  readMenuNotice('achievements');
  const done=new Set(colony.goalsDone), completed=GOALS.filter(g=>done.has(g.id)), pending=GOALS.filter(g=>!done.has(g.id));
  const entry=(g,unlocked)=>`<div class="achievement-entry ${unlocked?'unlocked':'locked'}">${unlocked?achievementBadge():'<span class="achievement-badge" aria-hidden="true">'+svg('objectives')+'</span>'}<div class="achievement-copy"><small>${unlocked?'Desbloqueada':'A conquistar'}${g.category?' · '+esc(g.category):''}</small><b>${esc(achievementTitle(g))}</b><span>${g.text}</span>${unlocked?'':`<small>${g.prog()}</small>`}</div></div>`;
  openModal(`<div class="achievement-heading">${achievementBadge()}<div><h2>Conquistas</h2><p class="small-note">${completed.length} de ${GOALS.length} desbloqueadas</p></div></div><progress class="achievement-progress" aria-label="Conquistas desbloqueadas" value="${completed.length}" max="${GOALS.length}"></progress><div class="achievement-gallery">${completed.length?'<h3>Desbloqueadas</h3>'+completed.map(g=>entry(g,true)).join(''):'<p class="small-note">Complete os objetivos da colônia para conquistar seus primeiros escudos.</p>'}${pending.length?'<h3>A conquistar</h3>'+pending.map(g=>entry(g,false)).join(''):''}</div><div class="actions"><button class="primary" id="mClose">Fechar</button></div>`,()=>{installQuickTabs('progress', 'achievements');});
}
function onGoal(g, quiet=false) {
  initMenuNotices();colony.menuAchUnread++;
  saveSoon();
  const freshFact=g.fact && FACTS[g.fact] && !colony.found.includes(g.fact);
  if (g.fact) unlockFact(g.fact,false);
  if(quiet)return;
  toast(`<div class="achievement-toast">${achievementBadge()}<div class="achievement-copy"><small>Conquista desbloqueada</small><b>${esc(achievementTitle(g))}</b>${freshFact?'<span class="achievement-fact">'+svg('diary')+' Nova descoberta</span>':''}</div></div>`,'achievement',4.5,null,null,freshFact?g.fact:null);
  if(g.bonus!==false)piles.push({ x: clamp((world.entrances[0] ?? GW / 2) + Math.round(rr(-12, 12)), 3, GW - 4), n: 5 });
}
// Ficha individual: ícones vetoriais, estrutura estável e valores atualizados sem remontar o card.
const inspectIcons={
  royalHand:'<path d="M3 13h3l4 3h4a2 2 0 0 0 0-4h-3l-2-2H6l-3 2v5l6 4h6l6-4a2 2 0 0 0-2-3l-3 2"/><path d="M15 9c-1-1-5-3-5-5a2.5 2.5 0 0 1 5-1 2.5 2.5 0 0 1 5 1c0 2-4 4-5 5Z"/>',
  time:'<path d="M6 3h12M6 21h12M7 3v3c0 3 3 4.5 5 6-2 1.5-5 3-5 6v3M17 3v3c0 3-3 4.5-5 6 2 1.5 5 3 5 6v3"/>',
  chat:'<path d="M20 11c0 4-3.6 7-8 7H8l-4 3 1-5a6.5 6.5 0 0 1-1-5c0-4 3.5-7 8-7s8 3 8 7Z"/><path d="M8 11h.1M12 11h.1M16 11h.1"/>',
  energy:'<path d="m13 2-9 12h7l-1 8 10-13h-8z" fill="currentColor" stroke="none"/>',
  nutrition:'<path d="M12 7c-3-3-9-1-9 5 0 5 3 9 6 9 1 0 2-1 3-1s2 1 3 1c3 0 6-4 6-9 0-6-6-8-9-5Z"/><path d="M12 7c0-3 2-5 5-5"/>',
  hygiene:'<path d="M12 3c0 5-3 8-8 9 5 1 8 4 8 9 1-5 4-8 9-9-5-1-8-4-9-9Z" fill="currentColor" stroke="none"/><path d="M20 2v5M17.5 4.5h5"/>',
  sleep:'<path d="M3 4h8L3 12h8M14 14h7l-7 7h7"/>',
  wings:'<path d="M12 10C5 1 1 5 4 11l6 4M12 10c7-9 11-5 8 1l-6 4M12 9v11M9 6l3 3 3-3"/>',
  shield:'<path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>'
};
const inspectIcon=k=>Object.prototype.hasOwnProperty.call(EVENT_GLYPHS,k)&&EVENT_GLYPHS[k]?eventGlyph(k):Object.prototype.hasOwnProperty.call(inspectIcons,k)&&inspectIcons[k]?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+inspectIcons[k]+'</svg>':k==='crown'?mi('crown'):k==='ant'?mi('ant'):k==='dig'?svg('dig'):Object.prototype.hasOwnProperty.call(STAT_ICON,k)&&STAT_ICON[k]?statSvg(k):eventGlyph('insect');
let inspectCloseTimer=null,nestInspect=null;
let nestInspectSerial=0;
const inspectMetrics=[['energy','Energia'],['nutrition','Nutrição'],['drop','Hidratação'],['hygiene','Higiene']];
// Inspeção contextual: usa os mesmos dados e desenhos que a simulação.
// Match the drawn silhouette (including tips and petals), with a modest touch margin.
function gardenMaterialAt(w){
  const i=cellAt(w.x,w.y);if(i<0||i>=NCELL)return null;
  if(world.cell[i]!==DUG&&world.cell[i+GW]!==DUG&&world.cell[i-1]!==DUG&&world.cell[i+1]!==DUG)return null;
  const items=gardenSubstrateLayout(),pad=clamp(10/Math.max(.2,scale()),1,5);
  let best=null,score=Infinity;
  for(let k=items.length-1;k>=0;k--){
    const item=items[k],{x,y}=substratePosition(item.i,item.seed);
    const size=(Number.isFinite(item.art?.[1])?clamp(item.art[1],.7,2):1.15)*Math.max(.54,Math.sqrt(clamp(item.amount/2.4,.02,1))),h=(item.seed-.5)*1.6,c=Math.cos(h),ss=Math.sin(h),dx=w.x-x,dy=w.y-y;
    const lx=dx*c+dy*ss,ly=-dx*ss+dy*c,kind=item.art?.[2]||'leaf',isLeaf=kind==='leaf'||kind==='petal';
    const rx=(isLeaf?6:5)*size,ry=(isLeaf?4.6:4)*size;
    const exact=(lx/rx)**2+(ly/ry)**2,padded=(lx/(rx+pad))**2+(ly/(ry+pad))**2;
    if(padded>1)continue;
    const o={kind:item.kind,ref:item.ref,i:item.i,d:Math.hypot(dx,dy),stockArt:item.kind==='stock'?item.art:null};
    // Prefer the topmost actual silhouette over the enlarged touch margin.
    if(exact<=1)return o;
    if(padded<score){score=padded;best=o;}
  }return best;
}
function nestObjectAt(w,broodOnly=false,excludeBrood=false){
  const i=cellAt(w.x,w.y),tol=clamp(12/scale(),3,12);if(i<0||i>=NCELL||world.cell[i]!==DUG)return null;
  let best=null;
  const offer=(o,x,y,r)=>{const d=Math.hypot(w.x-x,w.y-y);if(d<=r+tol&&(!best||d<best.d))best={...o,d};};
  if(!excludeBrood)for(const b of brood)if(!b.dead&&!b.carried)offer({kind:'brood',ref:b,i:b.ci},b.x,b.y,3);
  if(!excludeBrood)for(const a of reproductives)if(a.state==='pupa')offer({kind:'reproPupa',ref:a,i:a.ci},a.x,a.y,4);
  if(broodOnly)return best;
  const material=gardenMaterialAt(w);
  if(material)return material;
  if(best&&['leaf','stock'].includes(best.kind))return best;
  if(world.water[i]>.12&&(!best||best.d>3))return {kind:'water',i,d:3};
  if(best&&best.d<=Math.max(4,tol*.65))return best;
  if(world.junk[i]>0)return {kind:'junk',i,d:Math.min(best?.d??Infinity,5)};
  if(world.fungus[i]>=.04||world.infect[i]>0||world.room[i]===ROOM_GARDEN)return {kind:'fungus',i,d:Math.min(best?.d??Infinity,5)};
  if(world.water[i]>.05)return {kind:'water',i,d:5};
  return best;
}
const nestTime=sec=>{if(sec<=0)return 'Agora';const h=sec/DAY*24;return h<1?'Em instantes':h<20?'~'+Math.ceil(h)+' h de jogo':'~'+Math.round(h/24*2)/2+' '+(h/24<=1.25?'dia':'dias')+' de jogo';};
function openLeafInspect(p,L){
  const occupied=ECO.leafOccupancy(p,L);
  if(occupied?.ref&&occupied.kind!=='aphids'){openNestInspect({kind:'eco',ref:occupied.ref});return;}
  openNestInspect({kind:'plantLeaf',ref:L,plant:p});
}
function nestInfo(o){
  if(!o)return null;
  if(o.kind==='plantLeaf'){
    const p=o.plant,L=o.ref;if(!ECO.visibleLeaf(p,L)||!p.leaves.includes(L))return null;
    const occupied=ECO.leafOccupancy(p,L);
    return {title:L.petal?'Pétala':'Folha',icon:'leaf',role:'Vegetação da superfície',action:occupied?'Habitat protegido':'Disponível para corte',desc:occupied?.kind==='aphids'?'Há pulgões nesta folha. Atraia joaninhas para reduzir a quantidade de pulgões.':occupied?'Há um animal nesta folha. Deixe a folha no lugar.':'Ajude as cortadeiras a remover a folha.',detail:occupied?.kind==='aphids'?occupied.count+' pulgão(ões) nesta folha':'Material da própria planta',metrics:[['Integridade',L.hp*100,'hygiene']],art:L.petal?'petal':'leaf',col:plantLeafDisplayColor(L),cutLeaf:occupied?null:L,plant:p,occupied};
  }
  if(o.kind==='eco')return ECO.observeInfo(o.ref);
  if(o.kind==='rock'){if(world.cell[o.i]!==ROCK)return null;return {title:'Pedra',icon:'dig',role:'Terreno',action:'Obstáculo natural',desc:'Há uma rocha aqui. Cave ao redor dela.',detail:depthCm(cy(o.i))+' cm de profundidade',metrics:[],art:'room'};}
  if(o.kind==='resource'){const p=o.ref,live=carcasses.includes(p)&&p.amount>0&&['falling','rest'].includes(p.state)||piles.includes(p)&&p.n>0||(colony.sprouts||[]).includes(p)&&!p.done;if(!live||p.done)return null;const remains=carcasses.includes(p);return {title:remains?'Restos de '+p.kind:p.kind==='semente'||(colony.sprouts||[]).includes(p)?'Semente':p.kind==='fruta'?'Fruto':p.kind==='petala'?'Pétalas':'Folhas',icon:'leaf',role:'Recurso da superfície',action:p.prepared?'Preparada para coleta':'Disponível para coleta',desc:p.prepared?'O pedaço está pronto para ir ao jardim.':'As formigas podem usar este material no jardim.',detail:remains?'Restam '+p.amount+' unidades':'Material orgânico',metrics:remains?[['Restante',p.amount/Math.max(1,p.max)*100,'nutrition']]:[],art:remains?'morsel':p.kind==='semente'||(colony.sprouts||[]).includes(p)?'seed':p.kind==='fruta'?'fruit':p.kind==='petala'?'petal':'leaf',col:p.col};}
  if(o.kind==='bird'){const p=o.ref;if(!birds.includes(p))return null;return {title:p.kind==='sabia'?'Sabiá-laranjeira':'Bem-te-vi',icon:'bird',role:p.kind==='sabia'?'Dispersor de sementes':'Visitante da superfície',action:p.state==='leave'?'Indo embora':p.state==='fly'?'Voando':p.state==='peck'?'Bicando o chão':'Procurando alimento',desc:p.kind==='sabia'?'Come frutos e espalha sementes pelo terreno.':'A ave caça formigas. Saia da lupa e toque nela para afastá-la.',detail:'Predador natural',metrics:[],art:'bird',subject:p};}
  if(o.kind==='invader'){const p=o.ref;if(!invaders.includes(p)||p.dead)return null;return {title:'Formiga-de-correição',icon:'ant',role:'Invasora (Eciton)',action:p.state==='flee'?'Recuando':p.carry?'Levando uma cria':'Invadindo o ninho',desc:'Caça em grupo e segue o cheiro. Pode atacar operárias e levar crias.',detail:'Ameaça à colônia',metrics:[['Saúde',p.hp/2.2*100,'energy']],art:'invader',subject:p};}
  const b=o.ref;if((o.kind==='brood'||o.kind==='reproPupa')&&b&&Number.isInteger(b.ci))o.i=b.ci;
  const i=o.i,depth=depthCm(cy(i)),loc=depth+' cm · '+ECO.temperatureAt(i).toFixed(1).replace('.',',')+' °C (solo)';
  if(i<0||i>=NCELL||world.cell[i]!==DUG)return null;
  if(o.kind==='brood'){
    if(!brood.includes(b)||b.dead)return null;
    o.i=b.ci;
    const names={egg:'Ovo',larva:'Larva',pupa:'Pupa'},duration=broodDuration(b),speed=broodSpeed(b);
    const stalled=b.carried||b.type==='larva'&&(b.hunger>=1.2||b.t>=duration&&b.fed<2)||b.type==='pupa'&&ants.length>=MAX_ANTS;
    const left=Math.max(0,(duration-b.t)/speed,b.type==='pupa'?((colony.nextEmergenceAt||0)-colony.time):0);
    return {title:names[b.type],icon:'egg',role:'Desenvolvimento da cria',action:b.carried?'Sendo transportada':stalled?(b.type==='pupa'?'Aguardando espaço na colônia':'Aguardando alimentação'):b.type==='egg'?'Em incubação':b.type==='larva'?'Crescendo':'Formando a adulta',desc:b.type==='egg'?'O ovo dará origem a uma larva.':b.type==='larva'?earlyBroodCare()?'No início, a rainha usa suas reservas para alimentar as larvas.':'As babás alimentam a larva até ela virar pupa.':'Última fase antes da vida adulta.',detail:loc+' · '+(stalled?'Tempo depende das condições':nestTime(left)+' para '+(b.type==='egg'?'eclodir':b.type==='larva'?'virar pupa':'emergir')),metrics:[['Desenvolvimento',b.t/duration*100,'energy'],['Saúde',b.hp*100,'hygiene'],...(b.type==='larva'?[['Nutrição',(1-b.hunger/2)*100,'nutrition']]:[])],art:b.type};
  }
  if(o.kind==='reproPupa'){
    if(!reproductives.includes(b)||b.state!=='pupa')return null;
    return {title:'Pupa reprodutiva',icon:'egg',role:b.sex==='M'?'Futuro bitu':'Futura içá',action:'Metamorfose',desc:'O corpo e as asas se desenvolvem para a próxima revoada.',detail:loc+' · '+nestTime(b.hatchAt-colony.time)+' para emergir',metrics:[['Desenvolvimento',clamp((colony.time-b.pupaAt)/Math.max(1,b.hatchAt-b.pupaAt),0,1)*100,'energy']],art:'pupa'};
  }
  if(o.kind==='leaf'){
    if(!(colony.leafCulture||[]).includes(b))return null;
    const ready=b[0]<=colony.time,kind=b[6]||'leaf',fragment=!!b[10]||kind==='morsel';
    return {title:fragment?'Fragmento de alimento':({leaf:'Folha do jardim',petal:'Pétala',seed:'Semente',fruit:'Fruto'})[kind]||'Substrato',icon:'leaf',role:'Substrato do jardim',action:gardenHelpPending(b)?'Aguardando jardineira':ready?'Disponível para cultivo':'Em preparação',desc:'As jardineiras preparam o material para o fungo. O tempo varia com o espaço e os cuidados.',detail:loc+' · '+(ready?'Aguardando processamento':nestTime(b[0]-colony.time)+' para iniciar cultivo'),metrics:[['Processado',(1-b[1]/2.4)*100,'nutrition']],art:kind,col:b[4]};
  }
  if(o.kind==='stock'){if((colony.leaves||0)<=b)return null;const art=colony.leafStockArt?.[b],kind=art?.[2]||'leaf';return {title:art?.[6]===1||kind==='morsel'?'Fragmento de alimento':({leaf:'Folha em reserva',petal:'Pétala em reserva',seed:'Semente em reserva',fruit:'Fruto em reserva'})[kind]||'Substrato em reserva',icon:'leaf',role:'Estoque do jardim',action:'Aguardando uma jardineira',desc:'Primeiro, as formigas levam o material ao jardim. Depois, as jardineiras o preparam.',detail:loc,metrics:[['Processado',0,'nutrition']],art:kind,col:art?.[0]};}
  if(o.kind==='fungus'){
    const f=world.fungus[i];if(f<.04&&!world.infect[i])return null;
    return {title:world.infect[i]>0?'Jardim contaminado':'Fungo cultivado',icon:'fungus',role:world.infect[i]>0?'Fungo parasita no cultivo':'Leucoagaricus gongylophorus',action:world.infect[i]>0?'Contaminado':'Jardim de alimento',desc:'As saúvas cultivam o fungo em pedaços de plantas. Ele alimenta a colônia.',detail:loc,metrics:[['Preenchimento local',f*100,'nutrition'],['Contaminação',world.infect[i]/255*100,'energy'],['Umidade da colônia',colony.moist,'drop']],art:'fungus'};
  }
  if(o.kind==='junk'){
    if(!world.junk[i])return null;
    return {title:'Resíduos orgânicos',icon:'dig',role:'Lixo da colônia',action:'Material descartado',desc:'As formigas separam os resíduos do jardim para manter o ninho limpo.',detail:loc+' · '+world.junk[i]+' unidade(s) acumulada(s)',metrics:[['Ocupação local',world.junk[i]/4*100,'energy']],art:'junk'};
  }
  if(o.kind==='water'){
    if(world.water[i]<.03)return null;
    return {title:'Água acumulada',icon:'drop',role:'Umidade do solo',action:world.water[i]>.4?'Risco de alagamento':'Infiltração',desc:'A água atrasa as operárias e pode atingir as crias nas câmaras baixas.',detail:loc,metrics:[['Água na célula',world.water[i]*100,'drop']],art:'water'};
  }
  const room=world.room[i],r=ROOMS[room];
  return {title:r?.name||'Galeria',icon:room===ROOM_GARDEN?'fungus':room===ROOM_NURSERY?'egg':room===ROOM_ROYAL?'crown':'dig',role:'Estrutura do formigueiro',action:room?'Câmara construída':'Passagem subterrânea',desc:r?.tip||'As formigas usam o túnel para levar alimento e crias entre as câmaras.',detail:loc,metrics:[['Umidade da colônia',colony.moist,'drop']],art:'room'};
}
// Enquadra qualquer retrato: mede a silhueta desenhada e centraliza no círculo da ficha.
const portraitFits=new Map(),portraitProbe=makeCanvas(160,160);
function fitPortrait(g,key,draw,maxK=3.2){
  const now=performance.now();let f=portraitFits.get(key);
  if(!f||now-f.t>1400){
    const m=portraitProbe.getContext('2d',{willReadFrequently:true});m.setTransform(1,0,0,1,0,0);m.clearRect(0,0,160,160);
    m.save();try{draw(m);}finally{m.restore();}
    const px=m.getImageData(0,0,160,160).data;let x0=160,y0=160,x1=-1,y1=-1;
    for(let y=0;y<160;y++)for(let x=0;x<160;x++)if(px[(y*160+x)*4+3]>24){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
    if(x1<0){portraitFits.delete(key);return false;}
    f={k:clamp(108/Math.max(x1-x0+1,(y1-y0+1)*1.08),.45,maxK),cx:(x0+x1+1)/2,cy:(y0+y1+1)/2};
    f.t=now;if(portraitFits.size>=40)portraitFits.clear();portraitFits.set(key,f);
  }
  g.save();g.beginPath();g.arc(80,80,78,0,TAU);g.clip();g.translate(80,80);g.scale(f.k,f.k);g.translate(-f.cx,-f.cy);try{draw(g);}finally{g.restore();}return true;
}
function drawNestPortrait(canvas,d){
  const g=canvas.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,160,160);
  // O fundo pertence ao CSS; assim é possível detectar um retrato sem pixels.
  if(d.art==='eco')return fitPortrait(g,d.subject,m=>ECO.observePortrait(m,d.subject,S.t));
  if(d.art==='bird'){const b=d.subject;return fitPortrait(g,b,m=>{m.save();m.translate(80,100);m.scale(3.2/birdDrawScale(b),3.2/birdDrawScale(b));drawBird(m,{...b,x:0,y:0,dir:1,alpha:1,state:'rest'},S.t);m.restore();});}
  if(d.art==='invader'){const a=d.subject;return fitPortrait(g,'invader',m=>drawAnt(m,80,84,0,9,S.t*10,true,a.carry&&['egg','larva','pupa'].includes(a.carry)?a.carry:null,'army',S.t,{}));}
  if(['egg','larva','pupa'].includes(d.art))return fitPortrait(g,'brood-'+d.art,m=>drawBroodShape(m,d.art,80,80,d.art==='egg'?22:14,S.t,false),1.9);
  else if(d.art==='fungus'&&ART.fungus?.length)g.drawImage(ART.fungus[0],18,18,124,124);
  else if(d.art==='leaf'||d.art==='petal'){g.save();g.translate(30,80);g.scale(10,10);(d.art==='petal'?drawPetalFragment:drawLeafFragment)(g,d.col||(d.art==='petal'?'#e98aa0':'#6f9a3c'));g.restore();}
  else if(['seed','fruit','morsel'].includes(d.art)){g.save();g.translate(65,80);g.scale(10,10);drawCargo(g,d.art,0,0,0,{leafCol:d.col});g.restore();}
  else if(d.art==='junk'){g.save();g.translate(80,84);drawJunkArt(g);g.restore();}
  else if(d.art==='water'){g.save();g.translate(80,82);drawWaterArt(g,S.t);g.restore();}
  else{g.save();g.translate(80,80);drawChamberArt(g,d.icon,S.t);g.restore();}
  return true;
}
// A ficha nunca fica vazia se um desenho estiver indisponível.
const portraitChecks=new WeakMap();
function portraitHasArt(canvas,hasPaper=false){
  const g=canvas.getContext('2d'),{width:w,height:h}=canvas,px=g.getImageData(0,0,w,h).data;
  // Ignora a borda circular e o fundo creme que antThumb ainda desenha.
  for(let y=12;y<h-12;y+=2)for(let x=12;x<w-12;x+=2){
    if(Math.hypot(x-w/2,y-h/2)>Math.min(w,h)*.40)continue;
    const i=(y*w+x)*4;if(px[i+3]<45)continue;
    if(!hasPaper||Math.abs(px[i]-240)+Math.abs(px[i+1]-226)+Math.abs(px[i+2]-194)>25)return true;
  }
  return false;
}
function showPortrait(canvas,icon,key,draw,hasPaper=false){
  let fallback=canvas.parentElement.querySelector('.inspect-portrait-fallback');
  if(!fallback){fallback=document.createElement('span');fallback.className='inspect-portrait-fallback';fallback.hidden=true;fallback.setAttribute('aria-hidden','true');canvas.after(fallback);}
  const now=performance.now(),previous=portraitChecks.get(canvas);
  let ok=false;
  try{
    ok=draw()!==false;
    // Leitura de pixels limitada: primeira exibição, mudança de alvo ou a cada 1,4 s.
    if(ok){if(!previous||previous.key!==key||now-previous.at>=1400){ok=portraitHasArt(canvas,hasPaper);portraitChecks.set(canvas,{key,at:now,ok});}else ok=previous.ok;}
  }catch{canvas.width=160;portraitFits.delete(key);portraitChecks.delete(canvas);}
  const name=icon||'insect';
  if(!ok&&fallback.dataset.icon!==name){fallback.innerHTML=inspectIcon(name);fallback.dataset.icon=name;}
  fallback.hidden=ok;canvas.style.visibility=ok?'':'hidden';
}
function refreshPortrait(canvas,d){
  showPortrait(canvas,d.icon,d.subject||d.art,()=>drawNestPortrait(canvas,d));
}
function openNestInspect(o){
  if(!isObservationMode()&&S.tool!=='inspect'){
    if(['leaf','stock'].includes(o?.kind)){
      const care=COLONY_CARE.action(o);
      if(care){if(!COLONY_CARE.open(care))toast('O material mudou de posição. Toque nele novamente.','',3);return;}
      // Non-cuttable fragments retain their information and help panel.
    }else if(['room','fungus','brood','reproPupa','junk','water'].includes(o?.kind)){
      const care=COLONY_CARE.action(o);if(care&&COLONY_CARE.open(care))return;if(!['brood','reproPupa'].includes(o.kind))return;
    }
  }
  const d=nestInfo(o);if(!d)return;
  const el=$('inspect'),same=nestInspect&&nestInspect.kind===o.kind&&nestInspect.ref===o.ref&&nestInspect.i===o.i&&!el.hidden;
  if(same){refreshNestInspect();return;}
  S.follow=null;nestInspect=o;clearTimeout(inspectCloseTimer);inspectCloseTimer=null;el.inert=false;el.classList.remove('inspect-exit','inspect-enter','inspect-royal');el.dataset.id='nest-'+(++nestInspectSerial);
  el.innerHTML='<div class="inspect-portrait"><canvas width="160" height="160"></canvas><span class="inspect-emblem" data-n="emblem"></span></div><div class="inspect-main"><div class="inspect-title"><b data-n="title"></b><span class="inspect-title-icon" data-n="icon"></span></div><div class="inspect-line" data-n="role"></div><div class="inspect-action" data-n="action"></div><div class="inspect-line" data-n="detail"></div><div class="inspect-line" data-n="desc"></div></div><div class="inspect-metrics" data-n="metrics"></div><button class="cozy-close" id="inspClose" aria-label="Fechar ficha" title="Fechar">'+cozyCloseSVG+'</button>';
  el.hidden=false;void el.offsetWidth;el.classList.add('inspect-enter');$('inspClose').onclick=()=>hideInspect(true);
  audioInit();sfx('antWhistle');refreshNestInspect();
}
function refreshNestInspect(){
  if(nestInspect?.kind==='stock'&&nestInspect.stockArt){const k=(colony.leafStockArt||[]).indexOf(nestInspect.stockArt);if(k<0){hideInspect();return;}nestInspect.ref=k;const item=gardenSubstrateLayout(true).find(p=>p.kind==='stock'&&p.ref===k);if(item)nestInspect.i=item.i;}
  const d=nestInfo(nestInspect);if(!d){hideInspect();return;}
  const el=$('inspect'),node=k=>el.querySelector('[data-n="'+k+'"]');
  for(const key of ['title','role','action','detail','desc'])node(key).textContent=d[key];
  for(const key of ['emblem','icon'])if(node(key).dataset.icon!==d.icon){node(key).innerHTML=inspectIcon(d.icon);node(key).dataset.icon=d.icon;}
  const m=node('metrics'),signature=d.metrics.map(a=>a[0]).join('|');
  if(m.dataset.signature!==signature){m.dataset.signature=signature;m.innerHTML=d.metrics.map(([label,value,color])=>'<div class="inspect-meter meter-'+color+'"><div class="inspect-meter-label">'+inspectIcon(color)+'<span>'+esc(label)+'</span><b></b></div><div class="inspect-track" role="progressbar" aria-label="'+esc(label)+'" aria-valuemin="0" aria-valuemax="100"><span></span></div></div>').join('');}
  d.metrics.forEach(([label,value],i)=>{const n=m.children[i],v=Math.round(clamp(Number(value)||0,0,100));n.querySelector('b').textContent=v+'%';const bar=n.querySelector('.inspect-track');bar.setAttribute('aria-valuenow',v);bar.firstElementChild.style.width=v+'%';});
  refreshPortrait(el.querySelector('canvas'),d);
  if(isObservationMode()){el.querySelector('.inspect-action-row')?.remove();return;}
  let actions=el.querySelector('.inspect-action-row');if(!actions){actions=document.createElement('div');actions.className='inspect-action-row';node('desc').after(actions);}
  const actionIcon=(button,icon,label)=>{const key=icon+'|'+label;if(button.dataset.actionLabel!==key){button.dataset.actionLabel=key;button.innerHTML=inspectIcon(icon)+'<span>'+esc(label)+'</span>';}};
  const care=COLONY_CARE.action(nestInspect);let drain=el.querySelector('.inspect-drain-action');
  const waterAction=nestInspect?.kind!=='water'&&COLONY_CARE.action({kind:'water',i:nestInspect?.i});
  if(waterAction){if(!drain){drain=document.createElement('button');drain.className='inspect-plant-action inspect-drain-action';actionIcon(drain,'ant','Ajudar a retirar água');drain.classList.add('water-help');actions.append(drain);}drain.onclick=()=>{hideInspect();COLONY_CARE.open(waterAction);};}else drain?.remove();
  let careBtn=el.querySelector('.inspect-care-action');
  if(care){if(!careBtn){careBtn=document.createElement('button');careBtn.className='inspect-plant-action inspect-care-action';actions.append(careBtn);}actionIcon(careBtn,({water:'ant',pile:'leaf',brood:'egg',reproPupa:'egg',garden:'fungus',fungusTend:'fungus',purify:'fungus',gardenLeaf:'leaf',stockCut:'leaf',clean:'trash'})[care.kind]||'ant',care.label);careBtn.classList.toggle('water-help',care.kind==='water');careBtn.onclick=()=>{const next=COLONY_CARE.action(nestInspect);if(next){if(COLONY_CARE.open(next))hideInspect();else toast('O material mudou de posição. Toque nele novamente.','',3);}};}
  else careBtn?.remove();
  const resource=nestInspect?.kind==='resource'?nestInspect.ref:null;let collect=el.querySelector('.inspect-collect-action');
  if(resource&&piles.includes(resource)&&resource.n>0&&(!resource.kind||resource.kind==='petala'||resource.kind==='fruta'||resource.kind==='semente')){if(!collect){collect=document.createElement('button');collect.className='inspect-plant-action inspect-collect-action';actionIcon(collect,'ant','Chamar ajuda');actions.prepend(collect);}collect.onclick=()=>{if(collectTappedResource(resource)){sfx('antWhistle');markCollectionAttention(resource);saveSoon();hideInspect();}};}else if(['leaf','stock'].includes(nestInspect?.kind)&&['leaf','petal','fruit','seed'].includes(d.art)){
    if(!collect){collect=document.createElement('button');collect.className='inspect-plant-action inspect-collect-action';actions.prepend(collect);}
    const pending=nestInspect.kind==='leaf'&&gardenHelpPending(nestInspect.ref);
    actionIcon(collect,'ant',pending?'Ajuda solicitada':'Chamar ajuda');collect.disabled=pending;
    collect.onclick=()=>{if(requestGardenHelp(nestInspect)){sfx('antWhistle');hideInspect();toast('As jardineiras vão ajudar com este material.','',4);}else toast('Confira se o caminho até o jardim está aberto e tente de novo.','',4);};
  }else collect?.remove();
  if(collect&&resource)collect.disabled=false;
  let cut=el.querySelector('.inspect-cut-action');
  if(d.cutLeaf){
    if(!cut){cut=document.createElement('button');cut.className='inspect-plant-action inspect-cut-action';actionIcon(cut,'leaf','Ajudar a remover '+(d.cutLeaf.petal?'pétala':'folha'));actions.append(cut);}
    cut.onclick=()=>{const p=d.plant,L=d.cutLeaf;if(ECO.cuttableLeaf(p,L)){hideInspect();COLONY_CARE.open({kind:'plantLeaf',plant:p,ref:L});}};
  }else cut?.remove();
  let btn=el.querySelector('.inspect-plant-action:not(.inspect-cut-action):not(.inspect-care-action):not(.inspect-collect-action):not(.inspect-drain-action)');if(d.plant&&d.occupied?.kind==='aphids'){
    if(!btn){btn=document.createElement('button');btn.className='inspect-plant-action';actions.append(btn);}
    const attraction=ECO.attractionInfo(d.plant),label=attraction.active?'Aguardando visita':attraction.cooldown>0?'Atração em recarga':ECO.winterActive()?'Indisponível no inverno':'Atrair joaninhas';if(btn.dataset.attraction!==label){actionIcon(btn,'ladybug',label);btn.dataset.attraction=label;}btn.disabled=attraction.active||attraction.cooldown>0||!attraction.count||ECO.winterActive();btn.onclick=()=>{if(ECO.attractLadybugs(d.plant)){sfx('uiDrop');toast('Planta pronta para receber joaninhas.','',4,null,'ladybug');refreshNestInspect();}};
  }else if(d.occupied?.ref){
    if(!btn){btn=document.createElement('button');btn.className='inspect-plant-action';actions.append(btn);}
    btn.disabled=false;delete btn.dataset.attraction;actionIcon(btn,d.occupied.kind==='ladybug'?'ladybug':'egg','Observar');btn.onclick=()=>openNestInspect({kind:'eco',ref:d.occupied.ref});
  }else btn?.remove();
}
// O que a formiga está fazendo agora, em uma frase (ficha e rotina das acompanhadas).
function antVerb(a){
  const royal=a.caste==='queen',repro=a.caste==='bitu'||a.caste==='ica',sleeping=antSleeping(a),job=JOBS[a.job]||JOBS.idle,activity=socialLabel(a);
  const carry={water:'Carregando água para a câmara',seed:'Carregando uma semente',fruit:'Carregando um fruto',morsel:'Levando um fragmento de inseto',leaf:'Carregando uma folha',petal:'Carregando uma pétala',soil:'Levando terra para fora',fungus:'Alimentando a cria',waste:'Levando resíduos',egg:'Carregando um ovo',larva:'Carregando uma larva',pupa:'Carregando uma pupa'}[a.carry];
  return a.webTrap?'Aguardando resgate':repro?(a.state==='emerging'?'Expandindo as asas':a.state==='maturing'?'Preparando-se para a revoada':a.state==='ready'?'Aguardando a revoada':a.state==='departing'?'Caminhando para a saída':'Em voo nupcial'):sleeping?(royal?'Dormindo':a.reserveHidden?'Descansando em reserva':'Descansando'):a.guardReserve?'Indo ao posto de repouso':activity||(a.restVisit?.manual?'Indo descansar':null)||carry||(a.waterTrip?'Indo buscar água':null)||(royal?(a.royalActivity||job.verb):job.verb);
}
function showInspect(a) {
  nestInspect=null;
  const el=$('inspect'),now=performance.now(),fresh=el.hidden||el.classList.contains('inspect-exit')||el.dataset.id!==String(a.id),royal=a.caste==='queen',repro=a.caste==='bitu'||a.caste==='ica',male=a.caste==='bitu';
  if(fresh){
    clearTimeout(inspectCloseTimer);inspectCloseTimer=null;el.classList.remove('inspect-exit');el.inert=false;
    el.classList.toggle('inspect-royal',royal);
    const roleIcon=royal?'crown':repro?'wings':a.caste==='sol'?'shield':a.job==='dig'?'dig':a.job==='nurse'?'egg':a.job==='garden'?'fungus':'leaf';
    el.innerHTML=`<div class="inspect-portrait"><canvas width="160" height="160" aria-hidden="true"></canvas><span class="inspect-emblem" aria-hidden="true">${inspectIcon(roleIcon)}</span></div>
      <div class="inspect-main"><div class="inspect-title"><b data-i="name"></b><span class="inspect-title-icon">${inspectIcon(royal?'crown':repro?'wings':'ant')}</span></div>
      <div class="inspect-line inspect-role"><span data-i="roleIcon">${inspectIcon(roleIcon)}</span><span data-i="role"></span></div>
      <div class="inspect-action" data-i="action"></div>
      <div class="inspect-meta"><span class="inspect-line">${inspectIcon('time')}<span data-i="age"></span></span><span class="inspect-line">${inspectIcon('dig')}<span data-i="depth"></span></span></div>
      <div class="inspect-line inspect-personality">${inspectIcon('chat')}<span data-i="profile"></span><span class="inspect-state" data-i="state"></span></div></div>
      <div class="inspect-metrics">${inspectMetrics.map(([key,label])=>`<div class="inspect-meter meter-${key}"><div class="inspect-meter-label">${inspectIcon(key)}<span>${label}</span><b data-value="${key}">0%</b></div><div class="inspect-track" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-meter="${key}"><span></span></div></div>`).join('')}</div>
      <button class="cozy-close" id="inspClose" aria-label="Fechar ficha da formiga" title="Fechar">${cozyCloseSVG}</button>
      <button type="button" class="cozy-close inspect-mais" aria-label="Mais detalhes" title="Mais detalhes" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 11v6"/><path d="M12 7h.01"/></svg></button>`;
    el.classList.remove('inspect-completa');
    el.querySelector('.inspect-mais').onclick=e=>{const on=el.classList.toggle('inspect-completa');e.currentTarget.setAttribute('aria-expanded',String(on));sfx('click');};
    el.dataset.id=String(a.id);el.hidden=false;el.classList.remove('inspect-enter');void el.offsetWidth;el.classList.add('inspect-enter');
    $('inspClose').onclick=()=>hideInspect(true);
    audioInit();sfx('antWhistle');
  }
  if(!fresh&&now-S.inspectT<200){antThumb(el.querySelector('canvas'),a);return;}
  S.inspectT=now;
  const cast=royal?'Rainha':male?'Bitu':repro?'Içá':a.caste==='sol'?'Soldado':a.caste==='min'?'Operária mínima':'Operária média';
  const job=JOBS[a.job]||JOBS.idle,brain=brainOf(a),sleeping=antSleeping(a);
  const carry={water:'Carregando água para a câmara',seed:'Carregando uma semente',fruit:'Carregando um fruto',morsel:'Levando um fragmento de inseto',leaf:'Carregando uma folha',petal:'Carregando uma pétala',soil:'Levando terra para fora',fungus:'Alimentando a cria',waste:'Levando resíduos',egg:'Carregando um ovo',larva:'Carregando uma larva',pupa:'Carregando uma pupa'}[a.carry];
  const state=a.webTrap?'Presa na teia':sleeping?(a.reserveHidden?'Em repouso · reserva':'Dormindo'):a.guardReserve?'Indo descansar':a.hitchHost?'Pegando carona':a.caste==='sol'&&a.state==='watch'?'Sentinela':a.caste==='sol'&&a.state==='post'?'Indo ao posto de vigia':a.caste==='sol'&&a.state==='patrol'?'Patrulhando':a.alarmT>0?'Em alerta':brain.energy<.4?'Cansada':brain.hunger>.7?'Com fome':'Ativa';
  const roleIcon=royal?'crown':repro?'wings':a.caste==='sol'?'shield':a.job==='dig'?'dig':a.job==='nurse'?'egg':a.job==='garden'?'fungus':'leaf';
  const activity=socialLabel(a),actionIcon=sleeping?'sleep':activity&&['groom','mutual','birth','newborn'].includes(a.socialActivity?.kind)?'hygiene':roleIcon;
  const put=(key,value)=>{const node=el.querySelector('[data-i="'+key+'"]');if(node.textContent!==value)node.textContent=value;};
  put('name',String(a.name||cast));put('role',cast+(repro?(male?' · Macho alado':' · Fêmea alada'):royal?'':' · '+job.name));
  put('age',(a.age/DAY).toFixed(1).replace('.',',')+' dias de vida');const depth=depthCm(cy(a.ci));put('depth',(depth?depth+' cm':'Na superfície')+' · '+ECO.temperatureAt(a.ci).toFixed(1).replace('.',',')+' °C');
  put('profile',repro?(male?'Reprodutivo alado':'Reprodutiva alada'):royal?(colony.founding?'Fundação':'Colônia estabelecida')+' · Corte: '+ants.filter(w=>w.royalVisit&&!w.dead).length:brainProfile(a)+(jobExperience(a)>0?' · Experiência '+jobExperience(a)+'/100':''));
  put('state',repro?(a.state==='emerging'?'Acabou de emergir':a.state==='maturing'?'Em preparação':a.state==='ready'?(male?'Pronto para a revoada':'Pronta para a revoada'):a.state==='departing'?'Indo à superfície':'Em voo'):royal?(sleeping?'Dormindo':a.royalActivity||'Em repouso'):activity||state);
  const ri=el.querySelector('[data-i="roleIcon"]'),em=el.querySelector('.inspect-emblem');if(ri.dataset.icon!==roleIcon){ri.innerHTML=inspectIcon(roleIcon);em.innerHTML=inspectIcon(roleIcon);ri.dataset.icon=roleIcon;}
  const action=el.querySelector('[data-i="action"]'),verb=a.webTrap?'Aguardando resgate':repro?(a.state==='emerging'?'Expandindo as asas':a.state==='maturing'?'Preparando-se para a revoada':a.state==='ready'?'Aguardando a revoada':a.state==='departing'?'Caminhando para a saída':'Em voo nupcial'):sleeping?(royal?'Dormindo':a.reserveHidden?'Descansando em reserva':'Descansando'):a.guardReserve?'Indo ao posto de repouso':activity||(a.restVisit?.manual?'Indo descansar':null)||carry||(a.waterTrip?'Indo buscar água':null)||(royal?(a.royalActivity||job.verb):job.verb);
  if(action.dataset.verb!==verb||action.dataset.icon!==actionIcon){action.replaceChildren();action.insertAdjacentHTML('beforeend',inspectIcon(actionIcon));const label=document.createElement('span');label.textContent=verb;action.append(label);action.dataset.verb=verb;action.dataset.icon=actionIcon;}
  const metrics=[brain.energy*100,royal?(colony.royalNutrition??85):(1-brain.hunger)*100,(brain.hydration??.85)*100,royal?(colony.royalHygiene??90):(brain.hygiene??.9)*100];
  inspectMetrics.forEach(([key],i)=>{const value=Math.round(clamp(Number.isFinite(metrics[i])?metrics[i]:0,0,100)),label=el.querySelector('[data-value="'+key+'"]'),bar=el.querySelector('[data-meter="'+key+'"]');if(label.textContent!==value+'%'){label.textContent=value+'%';bar.setAttribute('aria-valuenow',String(value));bar.firstElementChild.style.width=value+'%';} });
  window.MF_ACOMP?.botaoFicha(el,a);
  if(isObservationMode()){el.querySelector('.inspect-groom-action')?.remove();el.querySelector('.inspect-sleep-action')?.remove();el.classList.remove('inspect-two-care');const portrait=el.querySelector('canvas');showPortrait(portrait,royal?'crown':repro?'wings':roleIcon,a,()=>antThumb(portrait,a),true);return;}
  let hygiene=el.querySelector('.inspect-groom-action');const care=COLONY_CARE.action({kind:'ant',ref:a});
  if(royal||!a.dead){
    if(!hygiene){hygiene=document.createElement('button');hygiene.type='button';hygiene.className='inspect-plant-action inspect-groom-action'+(royal?' royal-hand-action':'');hygiene.innerHTML=inspectIcon('royalHand')+'<span></span>';el.querySelector('.inspect-metrics').append(hygiene);}
    hygiene.disabled=!care||!!a.carry;const label=royal?'Cuidar da rainha':'Ajudar na higiene';if(hygiene.querySelector('span').textContent!==label)hygiene.querySelector('span').textContent=label;
    hygiene.title=care?(royal?(care.kind==='royalGroom'?'Higiene da rainha':'Limpar a câmara real')+' · Cuidado opcional.':'Ajudar na higiene'):'Disponível quando a formiga precisar de limpeza e estiver segura.';
    hygiene.onclick=()=>COLONY_CARE.open(COLONY_CARE.action({kind:'ant',ref:a}));
  }else hygiene?.remove();
  let sleep=el.querySelector('.inspect-sleep-action');
  if(!a.dead){
    if(!sleep){sleep=document.createElement('button');sleep.type='button';sleep.className='inspect-plant-action inspect-sleep-action';sleep.innerHTML=inspectIcon('sleep')+'<span>Colocar para dormir</span>';el.querySelector('.inspect-metrics').append(sleep);}
    sleep.disabled=!manualSleepEligible(a);
    sleep.classList.toggle('sleep-pending',!!a.sleepAfterWork);
    sleep.querySelector('span').textContent=a.restVisit?.arrived?'Descansando':a.restVisit?.manual?'Indo descansar':a.sleepAfterWork?'Descanso programado':'Colocar para dormir';
    sleep.title=a.sleepAfterWork?'A formiga vai descansar depois da tarefa.':canQueueAntSleep(a)?'Programar descanso após entregar a folha.':'Colocar para dormir';
    sleep.onclick=()=>{if(requestAntSleep(a)){sfx('uiDrop');toast(a.sleepAfterWork?'A formiga vai descansar depois da tarefa.':'A formiga vai procurar um lugar para descansar.','good',5);saveSoon();}else toast('Cave uma área seca e livre para o descanso.','',4);};
  }else sleep?.remove();
  el.classList.toggle('inspect-two-care',!!(hygiene?.isConnected&&sleep?.isConnected));
  const portrait=el.querySelector('canvas');showPortrait(portrait,royal?'crown':repro?'wings':roleIcon,a,()=>antThumb(portrait,a),true);
}
function hideInspect(sound=false){
  const el=$('inspect');S.follow=null;nestInspect=null;
  if(el.hidden)return;
  if(S.mode!=='play'){
    clearTimeout(inspectCloseTimer);inspectCloseTimer=null;el.hidden=true;el.inert=false;el.dataset.id='';el.classList.remove('inspect-enter','inspect-exit');return;
  }
  if(el.classList.contains('inspect-exit'))return;
  if(sound){audioInit();sfx('antWhistleClose');}
  el.inert=true;el.classList.remove('inspect-enter');el.classList.add('inspect-exit');
  const finish=()=>{if(!el.classList.contains('inspect-exit'))return;el.hidden=true;el.inert=false;el.dataset.id='';el.classList.remove('inspect-exit');inspectCloseTimer=null;};
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)finish();
  else inspectCloseTimer=setTimeout(finish,250);
}

// Avisos em pilha: um na frente, os outros esperando atrás. A pessoa gira a pilha (setas, rodinha
// do mouse ou deslizar na vertical) e só o cartão da frente conta o tempo de leitura.
const PILHA_MAX=5;
let toastAtual=null,toastIdx=0;
function cartoesToast(){return [...$('toast').children].filter(m=>m._q&&!m.classList.contains('out'));}
function arrumarPilha(){
  const c=cartoesToast(),n=c.length,nav=$('toastNav');
  let i=c.indexOf(toastAtual);if(i<0)i=n?toastIdx%n:0;
  toastIdx=i;toastAtual=c[i]||null;
  const frente=toastAtual;let h=0;
  if(frente&&n>1){const s=frente.style,antes=s.height,tr=s.transition;s.transition='none';s.height='auto';h=frente.offsetHeight;s.height=antes||h+'px';void frente.offsetHeight;s.transition=tr;}
  c.forEach((m,k)=>{
    const pos=(k-i+n)%n;
    m.style.setProperty('--pos',Math.min(pos,3));m.dataset.pos=Math.min(pos,3);
    m.style.zIndex=10-pos;m.inert=pos>0;m.style.height=n>1?h+'px':'';
  });
  if(frente&&!frente._vista){frente._vista=true;if(frente._q.kind==='achievement'&&S.mode==='play')sfx('achievement');}
  nav.classList.toggle('open',n>1);nav.inert=n<2;
  if(n>1)nav.querySelector('span').textContent=(i+1)+' de '+n;
}
function girarPilha(d){
  const c=cartoesToast(),n=c.length;if(n<2)return;
  const sai=toastAtual,entra=c[(toastIdx+d+n)%n];
  toastAtual=entra;entra._resta=Math.max(entra._resta,8000);entra._girado=true;
  arrumarPilha();sfx('uiPaper');
  if(restReducedMotion.matches||!entra.animate)return;
  // Quem sai sobe e desce por trás; quem volta faz o caminho contrário.
  const m=d>0?sai:entra,p=d>0?Math.min(n-1,3):Math.min(1,n-1);
  const tras={translate:'0 '+(-9*p)+'px',scale:String(1-.045*p)},alto={translate:'0 -46px',scale:'.97',offset:.45},frente={translate:'0 0',scale:'1'};
  m.animate(d>0?[frente,alto,tras]:[tras,alto,frente],{duration:430,easing:'cubic-bezier(.3,.7,.3,1)'});
}
{
  const box=$('toast'),nav=$('toastNav');let roda=0,t0=performance.now();
  for(const b of nav.querySelectorAll('button'))b.onclick=()=>{audioInit();girarPilha(+b.dataset.gira);};
  const naRoda=e=>{if(cartoesToast().length<2)return;e.preventDefault();e.stopPropagation();const t=performance.now();if(t-roda<260||Math.abs(e.deltaY)<4)return;roda=t;girarPilha(e.deltaY>0?1:-1);};
  box.addEventListener('wheel',naRoda,{passive:false});nav.addEventListener('wheel',naRoda,{passive:false});
  const teclas=e=>{const d=['ArrowRight','ArrowDown'].includes(e.key)?1:['ArrowLeft','ArrowUp'].includes(e.key)?-1:0;if(!d||cartoesToast().length<2)return;e.preventDefault();e.stopPropagation();const noCartao=box.contains(document.activeElement);girarPilha(d);if(noCartao)(toastAtual.tabIndex>=0?toastAtual:toastAtual.querySelector('button'))?.focus({preventScroll:true});};
  box.addEventListener('keydown',teclas);nav.addEventListener('keydown',teclas);
  // Qualquer parte do jogo pode tirar um cartão; a pilha se rearruma sozinha.
  new MutationObserver(arrumarPilha).observe(box,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  if(typeof ResizeObserver==='function'){let w=0;new ResizeObserver(()=>{if(box.clientWidth!==w){w=box.clientWidth;arrumarPilha();}}).observe(box);}
  const temMouse=matchMedia('(hover:hover)');
  setInterval(()=>{
    const t=performance.now(),dt=Math.min(1000,t-t0);t0=t;
    const m=toastAtual;if(!m||!m.isConnected||m.classList.contains('out')||document.hidden||m._arrasta)return;
    if(temMouse.matches&&(box.matches(':hover')||nav.matches(':hover'))||box.querySelector(':focus-visible'))return;
    m._resta-=dt;if(m._resta<=0)m._expira();
  },250);
}
let toastQ = [];
function clearAchievementToasts(){
  toastQ=toastQ.filter(q=>q.kind!=='achievement'&&q.kind!=='discovery');
  for(const m of $('toast').querySelectorAll('.achievement,.discovery'))m.remove();
}
// Não perturbe: o que o jogo avisa sozinho vai direto para o sino. A resposta a um toque
// da pessoa (erro, confirmação) continua na tela, senão o botão pareceria não funcionar.
let ultimoGesto=-1e9;
for(const tipo of ['pointerdown','pointerup','keydown','click','change'])document.addEventListener(tipo,e=>{if(e.isTrusted)ultimoGesto=performance.now();},true);
document.addEventListener('pointermove',e=>{if(e.buttons)ultimoGesto=performance.now();},{capture:true,passive:true});
function respostaAoToque(kind,target,taskHint){
  if(kind==='nat-result')return true;
  if(target||taskHint||['achievement','discovery','water-care','nat-hint'].includes(kind))return false;
  return performance.now()-ultimoGesto<500;
}
// O botão já mostra se está ligado; o texto só explica o que ele faz.
const TEXTO_NAO_PERTURBE='As notificações não aparecem na tela. Ficam guardadas aqui.';
function setNaoPerturbe(ligado){
  S.naoPerturbe=ligado;savePrefs();
  if(ligado){
    for(const m of cartoesToast())if(m._q&&!respostaAoToque(m._q.kind,m._q.target,m._q.taskHint)){guardarAvisoPerdido(m._q,true);m.remove();}
    for(const q of toastQ.splice(0))guardarAvisoPerdido(q,true);
  }
  atualizarSinoAvisos();
}
function toast(html, kind = '', secs = 0, target = null, iconKey = null, factId = null, taskHint = null) {
  if(S.visita)return;
  // Durante o timelapse da ausência, os avisos viram o resumo final (o diário registra tudo).
  if(S.timelapse)return;
  // A sugestão de reforma e sua confirmação funcionam nos dois modos.
  if(isObservationMode() && kind!=='nat-hint' && kind!=='nat-result'){
    const plain=String(html).replace(/<[^>]+>/g,' ').trim();
    const natural=/começou (?:a|o) (?:primavera|verão|outono|inverno)|chuva|tempestade|granizo|arco-íris|seca|revoada|invasão|invasoras|ataques?|minhoca|borboleta|joaninha|sabiá|germinou|brotou|floração|flores e folhas|vento|desmoronamento|soterramento|perdas?|baix[a-z]+|morreu|morreram/i.test(plain);
    if(taskHint||iconKey==='tasks'||/toque|utilize|\bcave\b|ajude|replante|use regar|regue|plante|amplie|construa|crie |prioridade|divisão de tarefas|chamar|retorne|prepare|minigame/i.test(plain)||(!natural&&kind!=='alert'))return;
    if(kind==='achievement'||kind==='discovery')return;
    if(!/começou (?:a|o) (?:primavera|verão|outono|inverno)/i.test(plain)&&colony.time<(colony.observeNoticeAt||0))return;
    colony.observeNoticeAt=colony.time+12;taskHint=null;factId=null; // o alvo fica: o botão Ver leva a câmera até lá
  }
  // Separa palavras adjacentes a títulos em negrito sem alterar pontuação ou marcação.
  html=String(html).replace(/(<\/(?:b|strong)>)(?=[\p{L}\p{N}])/gu,'$1 ');
  if(iconKey==='tasks'&&taskHint){
    const hint=actionableTaskHint(taskHint);
    if(!hint){
      // Eventos climáticos ainda informam o acontecimento, sem ação impossível.
      if(typeof taskHint==='object'&&['cold','season'].includes(taskHint.icon)&&(/Frio intenso|inverno está chegando/.test(html))){
        iconKey=taskHint.icon;taskHint=null;
      }else return;
    }else taskHint=hint;
  }
  if(S.naoPerturbe&&S.mode==='play'&&!respostaAoToque(kind,target,taskHint)){
    guardarAvisoPerdido({html,kind,target,iconKey,factId,taskHint},true);
    return;
  }
  // Frase única e curta não leva ponto final.
  html=String(html);if(/^[^.!?…]{1,70}\.$/.test(html.replace(/<[^>]+>/g,'')))html=html.replace(/\.((?:<\/[^>]+>)*)$/,'$1');
  const box = $('toast');
  const directKey=directEventKey(target);
  if(directKey&&([...box.children].some(c=>!c.classList.contains('out')&&directEventKey(c._eventTarget)===directKey)||toastQ.some(q=>q.owner===colony&&directEventKey(q.target)===directKey)))return;
  if ([...box.children].some(c => c.dataset.html === html&&(!target||c._eventTarget===target)) || toastQ.some(q => q.html === html&&(!target||q.target===target))) return;
  const plain = html.replace(/<[^>]+>/g, '');
  const dur = kind==='achievement' ? 4.5 : Math.max(secs || 0, clamp(2.2 + plain.length * 0.06, 3.5, 9));
  // Muitas conquistas/descobertas de uma vez viram um único resumo, em vez de uma fila longa.
  if((kind==='achievement'||kind==='discovery')&&toastQ.filter(q=>q.kind===kind).length>=2){
    let sum=toastQ.find(q=>q.summaryOf===kind);
    if(!sum){sum={kind:'good',dur:6,summaryOf:kind,count:0,owner:null,simAt:colony.time};toastQ.push(sum);}
    sum.count++;
    sum.html=kind==='achievement'?'<b>Mais '+sum.count+' conquista'+(sum.count>1?'s':'')+'</b>Veja em Progresso da colônia.':'<b>Mais '+sum.count+' descoberta'+(sum.count>1?'s':'')+'</b>Leia em Progresso da colônia.';
    return;
  }
  const item = { html, kind, dur, target, iconKey, factId, taskHint, owner:target||iconKey==='tasks'?colony:null, simAt:colony.time, criado:performance.now() };
  if (kind === 'alert'||kind==='water-care') { const k = toastQ.findIndex(q => q.kind !== 'alert'); k < 0 ? toastQ.push(item) : toastQ.splice(k, 0, item); }
  else toastQ.push(item);
  while (toastQ.length > 5) { const k = toastQ.findIndex(q => q.kind !== 'alert' && q.kind !== 'achievement' && q.kind !== 'discovery'); if(k<0)break; toastQ.splice(k, 1); }
  // Fila nunca cresce sem limite: o alerta mais antigo sai primeiro (conquistas e descobertas ficam).
  while (toastQ.length > 8) { const k = toastQ.findIndex(q => q.kind !== 'achievement' && q.kind !== 'discovery'); if(k<0)break; toastQ.splice(k, 1); }
  pumpToasts();
}
const TIP_GLYPHS={
  cold:'<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M12 6.2 10 4.4M12 6.2l2-1.8M12 17.8l-2 1.8M12 17.8l2 1.8"/>',
  rain:'<path d="M7 14.5h10a3.6 3.6 0 0 0 .4-7.2A5 5 0 0 0 7.6 8a3.3 3.3 0 0 0-.6 6.5zM9 17.5l-1 2.5M13 17.5l-1 2.5M17 17.5l-1 2.5"/>',
  season:'<path d="M12 16.6c-2.5.3-4.4-.3-5.4-1.5l1.2-1.4c-2.2-.2-4-1.4-4.6-3.2l2-.5-.6-2.3c1.8.2 3.4 1 4.2 2.2l.4-3.6 1.2.8L12 3l1.6 4.1 1.2-.8.4 3.6c.8-1.2 2.4-2 4.2-2.2l-.6 2.3 2 .5c-.6 1.8-2.4 3-4.6 3.2l1.2 1.4c-1 1.2-2.9 1.8-5.4 1.5ZM12 16.6V21"/>',
};
const toastCloseSVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M7 7l10 10M17 7 7 17"/></svg>';
// Rótulo da ação direta de cada tipo de evento
function directEventKey(t){
  if(t?.royalCare)return 'royal';
  if(t?.broodCare)return 'brood:'+t.stage;
  if(t?.cleanEvent)return 'clean';
  if(t?.waterEvent)return 'water:'+t.waterEvent;
  if(t?.fungusCare)return 'fungus';
  if(t?.fieldEvent)return 'field:'+t.fieldEvent;
  if(t?.journeyEvent)return 'journey:'+t.ref?.[0];
  return null;
}
function eventAction(t){if(isObservationMode())return {label:'Ver'};return {label:t?.journeyEvent?'Explorar':t?.fieldEvent==='sign'?'Construir':directEventKey(t)?'Ajudar':'Ver'};}
// Um único caminho para botão, cartão, teclado e sinalizador. Os cuidados
// validam o alvo ao abrir e possuem sua própria câmera; não iniciam uma segunda navegação.
function performEventAction(t){
  if(isObservationMode())return false;
  if(S.mode!=='play'||!$('modal').hidden||COLONY_CARE.isCleaning()||COLONY_FIELDWORK.isActive())return false;
  const m=eventMarkerFor(t);if(!m||!Number.isFinite(m.x)||!Number.isFinite(m.y))return false;
  try{
    if(t.royalCare)return COLONY_CARE.open(COLONY_CARE.action({kind:'ant',ref:queen}));
    if(t.broodCare)return COLONY_CARE.open(COLONY_CARE.action({kind:'brood',ref:t.ref}));
    if(t.cleanEvent)return COLONY_CARE.startClean(t.eventCell);
    if(t.waterEvent)return COLONY_CARE.open(COLONY_CARE.waterEventAction(t));
    if(t.fungusCare){const a=COLONY_CARE.action({kind:'fungus',i:t.eventCell});return a?.kind==='purify'&&COLONY_CARE.open(a);}
    if(t.fieldEvent)return COLONY_FIELDWORK.activate(t);
    if(t.journeyEvent)return COLONY_JOURNEY.open(t);
    return navigateToEvent(m);
  }catch(error){
    if(COLONY_CARE.isCleaning())COLONY_CARE.recoverCare(error);
    else console.error('[Meu Formigueiro] Falha ao abrir evento:',error);
    return false;
  }
}
// tira do texto as instruções "toque nele/nela..." quando há um botão de ação
function stripTouchHint(html){
  const out=html.replace(/\s*(?:Localize-a e )?[Tt]oque (?:n[ao]s?|nel[ae]s?)\b[^.!]*[.!]?/g,'').trim();
  return out||html;
}
function eventToastIcon(kind,iconKey){
  if(iconKey==='achievement'||iconKey==='diary')return '<span class="event-toast-icon" aria-hidden="true">'+svg(iconKey)+'</span>';
  if(iconKey==='ant')return '<span class="event-toast-icon" aria-hidden="true">'+statSvg('ant')+'</span>';
  if(['leaf','egg','dig','trash','fungus','water','royalHand','recover'].includes(iconKey))return '<span class="event-toast-icon" aria-hidden="true">'+eventGlyph(iconKey)+'</span>';
  if(iconKey==='rest')return '<span class="event-toast-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4h8l-8 8h8M4 14h6l-6 6h6"/></svg></span>';
  if(iconKey==='ladybug')return '<span class="event-toast-icon" aria-hidden="true">'+eventGlyph('ladybug')+'</span>';
  if(iconKey==='tasks')return '<span class="event-toast-icon" aria-hidden="true">'+svg('tasks')+'</span>';
  if(TIP_GLYPHS[iconKey])return '<span class="event-toast-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+TIP_GLYPHS[iconKey]+'</svg></span>';
  const shape=kind==='alert'?'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.4M12 16.2h.01"/>':kind==='good'?'<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12 2.3 2.3 4.8-5"/>':'<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.8h.01"/>';
  return '<span class="event-toast-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+shape+'</svg></span>';
}
// Avisos que saíram da tela sozinhos (ninguém tocou nem dispensou) ficam guardados no sino do HUD.
// Somem da lista quando deixam de valer: o evento acabou, a dica já não serve ou passou meio dia de jogo.
let avisosPerdidos=[],avisoSeq=0;
function guardarAvisoPerdido(q,direto=false){
  if(!q||S.mode!=='play'||q.summaryOf||q.kind==='nat-hint')return;
  if(direto){
    // Conquistas e descobertas têm cartão próprio na tela; na lista viram título e texto.
    if(q.kind==='achievement'||q.kind==='discovery'){
      const t=document.createElement('div');t.innerHTML=q.html;
      q={...q,iconKey:q.kind==='achievement'?'achievement':'diary',html:'<b>'+esc(t.querySelector('small')?.textContent||'')+'</b>'+esc(t.querySelector('.achievement-copy b')?.textContent||'')};
    }
    if(avisosPerdidos.some(a=>a.owner===colony&&a.q.html===q.html))return;
    avisosPerdidos.unshift({id:++avisoSeq,q,at:colony.time,owner:colony});avisosPerdidos=avisosPerdidos.slice(0,30);atualizarSinoAvisos();
    return;
  }
  if(isObservationMode()||q.kind==='achievement'||q.kind==='discovery')return;
  // Só guarda o que pede atenção ou ação (eventos, alertas, dicas de tarefa, descobertas para ler); recados do sistema, como o resumo ao abrir o save, não entram.
  if(!(q.target||q.taskHint||q.factId||q.kind==='alert'||q.kind==='water-care'))return;
  if(document.hidden)return;
  if(avisosPerdidos.some(a=>a.q.html===q.html&&a.owner===colony))return;
  avisosPerdidos.unshift({id:++avisoSeq,q,at:colony.time,owner:colony});avisosPerdidos=avisosPerdidos.slice(0,30);atualizarSinoAvisos();
}
function avisoValido(a){
  if(a.owner!==colony)return false;
  if(a.q.kind==='achievement'||a.q.kind==='discovery')return true;
  if(colony.time-a.at>DAY*.5)return false;
  if(a.q.target&&!eventMarkerFor(a.q.target))return false;
  if(a.q.iconKey==='tasks'&&a.q.taskHint&&!actionableTaskHint(a.q.taskHint))return false;
  return true;
}
function atualizarSinoAvisos(){
  avisosPerdidos=avisosPerdidos.filter(avisoValido);
  const b=$('btnAvisos');if(!b)return;const n=avisosPerdidos.length;
  b.hidden=S.mode!=='play'||(isObservationMode()&&!S.naoPerturbe);b.classList.toggle('silencio',!!S.naoPerturbe);const badge=b.querySelector('.avisos-n');badge.hidden=!n;badge.textContent=n>9?'9+':String(n);b.classList.toggle('tem-avisos',n>0);
  b.title='Avisos e objetivos'+(S.naoPerturbe?' · Não perturbe':'');b.setAttribute('aria-label','Avisos e objetivos.'+(n?' '+n+(n>1?' avisos guardados.':' aviso guardado.'):'')+(S.naoPerturbe?' Não perturbe ligado.':''));
}
function abrirAvisosPerdidos(){
  atualizarSinoAvisos();
  const quando=a=>{const h=Math.max(0,Math.round((colony.time-a.at)/DAY*24));return h<1?'agora há pouco':'há '+h+(h>1?' horas':' hora')+' da colônia';};
  // Cada aviso mantém a cor e o botão que tinha na tela: Ver/Ajudar/Explorar, Ler (descoberta) ou Ver tarefas.
  const acaoDe=a=>{const q=a.q;
    if(q.target&&eventMarkerFor(q.target))return eventAction(q.target).label;
    if(q.factId&&FACTS[q.factId]&&colony.found.includes(q.factId))return 'Ler';
    if(q.iconKey==='tasks'&&q.taskHint)return 'Ver tarefas';
    if(q.kind==='achievement')return 'Ver';
    return '';};
  // Lista curta: os objetivos continuam à vista mesmo com muitos avisos guardados.
  let todos=false;
  const lista=()=>avisosPerdidos.slice(0,todos?30:3).map(a=>{const act=acaoDe(a);
    return '<li class="aviso-item k-'+(a.q.kind||'info')+'" data-aviso="'+a.id+'"><span class="aviso-ic">'+eventToastIcon(a.q.kind,a.q.iconKey)+'</span><div class="aviso-txt">'+a.q.html+'<small>'+quando(a)+'</small></div>'+(act?'<button type="button" class="aviso-acao" data-ir="'+a.id+'">'+esc(act)+'</button>':'')+'<button type="button" class="aviso-x" data-tirar="'+a.id+'" aria-label="Dispensar aviso">'+toastCloseSVG+'</button></li>';}).join('');
  const sino=$('btnAvisos').querySelector('svg').outerHTML,metas=isObservationMode()?null:goalListHTML();
  openModal('<div class="modal-heading"><span class="modal-heading-icon">'+sino+'</span><div><h2>'+(metas?'Avisos e objetivos':'Avisos')+'</h2></div></div>'
    +settingsToggle('avisosDnd','Não perturbe',TEXTO_NAO_PERTURBE,'moon',!!S.naoPerturbe)
    +'<section class="avisos-bloco"><header><h3>Avisos</h3><button type="button" id="avisosLimpar">Limpar tudo</button></header><ul class="avisos-lista"></ul><button type="button" id="avisosTodos" hidden></button><p class="avisos-vazio small-note" hidden>Nenhum aviso pendente.</p></section>'
    +(metas?'<section class="avisos-bloco"><header><h3>Objetivos</h3><small>'+metas.progress+'</small></header><ul class="objetivos-lista">'+metas.html+'</ul></section>':''),()=>{
    const ul=$('sheet').querySelector('.avisos-lista');
    const pinta=()=>{atualizarSinoAvisos();ul.innerHTML=lista();const vazio=!avisosPerdidos.length;ul.hidden=vazio;$('sheet').querySelector('.avisos-vazio').hidden=!vazio;$('avisosLimpar').hidden=vazio;const n=avisosPerdidos.length,b=$('avisosTodos');b.hidden=n<=3;b.textContent=todos?'Mostrar menos':'Ver todos ('+n+')';b.setAttribute('aria-expanded',String(todos));};
    // A lista cresce ou encolhe de forma fluida; os avisos que já estavam nela não se mexem.
    let saindo=false;
    const trocar=(some,muda)=>{
      if(saindo)return;saindo=true;
      const itens=[...ul.children],tinha=new Set(itens.map(li=>li.dataset.aviso)),vao=parseFloat(getComputedStyle(ul).rowGap)||0;
      const refaz=()=>{saindo=false;muda();if(!ul.isConnected)return;const de=ul.offsetHeight;pinta();
        moldarAltura(ul,de,ul.offsetHeight);surgir([...ul.children].filter(li=>!tinha.has(li.dataset.aviso)));};
      if(!some.length)return refaz();
      const resta=itens.length-some.length;
      if(some[0]===itens[resta]){some.forEach(li=>{li.inert=true;});moldarAltura(ul,ul.offsetHeight,resta?itens[resta].offsetTop-ul.offsetTop-vao:0,refaz);}
      else recolherItem(some[0],vao,refaz);
    };
    $('avisosTodos').onclick=()=>{sfx('uiPaper');trocar(todos?[...ul.children].slice(3):[],()=>{todos=!todos;});};
    $('avisosDnd').onchange=e=>{audioInit();sfx('uiDrop');setNaoPerturbe(e.target.checked);pinta();};
    pinta();
    ul.onclick=e=>{const x=e.target.closest('[data-tirar]'),ir=e.target.closest('[data-ir]');
      if(x){sfx('click');trocar([x.closest('li')],()=>{avisosPerdidos=avisosPerdidos.filter(a=>a.id!==+x.dataset.tirar);});return;}
      if(ir){const a=avisosPerdidos.find(a=>a.id===+ir.dataset.ir);if(!a)return;const q=a.q;avisosPerdidos=avisosPerdidos.filter(b=>b!==a);atualizarSinoAvisos();audioInit();sfx('uiDrop');
        if(q.target&&eventMarkerFor(q.target)){closeModal();setTimeout(()=>{if(!eventMarkerFor(q.target))return;if(isObservationMode())navigateToEvent(eventMarkerFor(q.target));else performEventAction(q.target);},360);}
        else if(q.kind==='achievement')openSubmenu(openAchievements,abrirAvisosPerdidos);
        else if(q.factId&&FACTS[q.factId])openSubmenu(()=>openDiscovery(q.factId),abrirAvisosPerdidos);
        else if(q.iconKey==='tasks'&&q.taskHint)openSubmenu(()=>openTasks(q.taskHint),abrirAvisosPerdidos);
        else pinta();}
    };
    $('avisosLimpar').onclick=()=>{sfx('click');trocar([...ul.children],()=>{avisosPerdidos=[];});};
  });
}
setInterval(atualizarSinoAvisos,1000);
// Janela, minijogo ou modo especial aberto: avisos do jogo (eventos, alertas, conquistas) esperam na fila
// e voltam quando a pessoa fecha, para nada cobrir o que ela está fazendo. Respostas da própria janela aparecem.
function telaOcupada(){
  try{return !$('modal').hidden||!$('quickMenu').hidden||!!document.querySelector('#pastimes:not([hidden]),.foto-visor')||COLONY_CARE.isCleaning()||COLONY_FIELDWORK.isActive();}catch(e){return false;}
}
let toastOverlayDesde=0;
function toastSegura(q){return !!(q&&((q.criado||0)<toastOverlayDesde||q.target||q.iconKey||q.taskHint||q.summaryOf||['achievement','discovery','alert','water-care'].includes(q.kind)));}
let toastOcupadaAntes=false;
setInterval(()=>{
  const oc=telaOcupada();
  if(oc&&!toastOcupadaAntes){
    toastOverlayDesde=performance.now();
    const box=$('toast');
    for(const m of cartoesToast().reverse())if(toastSegura(m._q)){toastQ.unshift(m._q);m.remove();}
  }
  if(!oc&&toastOcupadaAntes)pumpToasts();
  toastOcupadaAntes=oc;
},300);
function pumpToasts() {
  const box = $('toast');
  const segurar=telaOcupada();
  while (cartoesToast().length < PILHA_MAX && toastQ.length) {
    const k=toastQ.findIndex(q=>!segurar||!toastSegura(q));
    if(k<0)return;
    const q=toastQ.splice(k,1)[0];
    // Aviso que esperou demais (fora conquistas e descobertas) perdeu o momento: descarta.
    if(q.kind!=='achievement'&&q.kind!=='discovery'&&!q.summaryOf&&Number.isFinite(q.simAt)&&colony.time-q.simAt>DAY*.33)continue;
    if(q.owner&&q.owner!==colony)continue;
    if(directEventKey(q.target)&&!eventMarkerFor(q.target))continue;
    if(q.iconKey==='tasks'&&q.taskHint&&!actionableTaskHint(q.taskHint))continue;
    if(q.kind==='nat-hint' && (colony.natHint!==1 || S.mode!=='play'))continue;
    const tip=q.iconKey==='tasks'&&q.taskHint&&typeof q.taskHint==='object'&&q.taskHint.icon;
    let activateEvent=null;
    const m = document.createElement('div'); m._q = q; m.className = 'msg ' + q.kind + (tip?' tip-toast':''); m.innerHTML = q.kind==='achievement'||q.kind==='discovery'?q.html:'<div class="event-toast">'+eventToastIcon(q.kind,tip||q.iconKey)+'<div class="event-toast-copy">'+q.html+'</div>'+(tip?'<span class="toast-action">Ajustar</span><button type="button" class="toast-x" aria-label="Dispensar aviso">'+toastCloseSVG+'</button>':'')+'</div>'; m.dataset.html = q.html;
    if(q.iconKey==='tasks'&&q.taskHint){m._taskHint=q.taskHint;m._taskOwner=q.owner;}
    if(tip)m.querySelector('.toast-x').onclick=e=>{e.stopPropagation();m.classList.add('out');setTimeout(()=>{m.remove();pumpToasts();},420);};
    // Eventos com alvo: um botão que faz a ação (em vez de "toque nele...") e um × para dispensar.
    const act=!tip&&q.target&&q.owner===colony&&S.mode==='play'&&q.kind!=='achievement'&&q.kind!=='discovery'&&eventMarkerFor(q.target)?eventAction(q.target):null;
    if(act){
      const copy=m.querySelector('.event-toast-copy'),row=m.querySelector('.event-toast');
      if(copy&&row){
        copy.innerHTML=q.html;m.classList.add('tip-toast');
        const gk=birds.includes(q.target)?'bird':invaders.includes(q.target)?'invader':EVENT_GLYPHS[q.target?.kind]?q.target.kind:null;
        const ic=row.querySelector('.event-toast-icon');if(gk&&ic)ic.innerHTML=eventGlyph(gk);
        row.insertAdjacentHTML('beforeend','<button type="button" class="toast-action">'+act.label+'</button><button type="button" class="toast-x" aria-label="Dispensar aviso">'+toastCloseSVG+'</button>');
        const close=()=>{if(m.classList.contains('out'))return;m.classList.add('out');setTimeout(()=>{m.remove();pumpToasts();},420);};
        activateEvent=()=>{
          if(m.classList.contains('out')||q.owner!==colony||S.mode!=='play'||!$('modal').hidden||COLONY_CARE.isCleaning()||COLONY_FIELDWORK.isActive())return;
          if(!eventMarkerFor(q.target)){close();return;}
          if(isObservationMode()){if(navigateToEvent(eventMarkerFor(q.target)))close();return;}
          if(performEventAction(q.target))close();
        };
        m._closeEventToast=close;
        row.querySelector('.toast-x').onclick=e=>{e.stopPropagation();close();};
        row.querySelector('.toast-action').onclick=e=>{e.stopPropagation();activateEvent();};
      }
    }
    if(act)m._eventTarget=q.target;
    m.setAttribute('role','status');
    if(q.factId&&FACTS[q.factId]&&colony.found.includes(q.factId)&&S.mode==='play'){
      const read=e=>{
        e?.stopPropagation();
        if(m.classList.contains('out')||S.mode!=='play'||!$('modal').hidden||!colony.found.includes(q.factId))return;
        audioInit();sfx('uiDrop');
        openDiscovery(q.factId);
        m.classList.add('out');setTimeout(()=>{m.remove();pumpToasts();},450);
      };
      m.classList.add('locatable','readable-discovery');
      m.setAttribute('role','button');m.tabIndex=0;
      m.setAttribute('aria-label','Ler descoberta: '+FACTS[q.factId].t);
      m.onclick=read;
      m.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();read(e);}};
    }else if(q.iconKey==='tasks'&&q.owner===colony&&S.mode==='play'){
      const open=e=>{
        e?.stopPropagation();
        if(m.classList.contains('out')||S.mode!=='play'||q.owner!==colony||!$('modal').hidden||COLONY_CARE.isCleaning())return;
        audioInit();sfx('uiDrop');closeQuickMenu();
        openTasks(q.taskHint);
        m.classList.add('out');setTimeout(()=>{m.remove();pumpToasts();},450);
      };
      m.classList.add('locatable');m.setAttribute('role','button');m.tabIndex=0;
      m.setAttribute('aria-label',q.html.replace(/<[^>]+>/g,'')+' Abrir divisão de tarefas.');
      m.onclick=open;m.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(e);}};
    }else if(act&&q.target&&q.owner===colony&&S.mode==='play'){
      const locate=()=>activateEvent?.();
      m.classList.add('locatable');m._eventTarget=q.target;
      m.setAttribute('role','button');m.tabIndex=0;
      m.setAttribute('aria-label',q.html.replace(/<[^>]+>/g,'')+' '+act.label+'.');
      m.onclick=locate;
      m.onkeydown=e=>{if(e.target===m&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();locate();}};
    }
    // Deslize com o dedo ou mouse; o X discreto também funciona por teclado.
    const dismiss=(dx=0)=>{if(m.classList.contains('out'))return;m.classList.add('out');if(dx){m.classList.add('toast-swiping');m.style.transition='transform .2s ease, opacity .2s ease';m.style.transform='translateX('+Math.sign(dx)*(SW+80)+'px)';m.style.opacity='0';}setTimeout(()=>{m.remove();pumpToasts();},dx?220:450);};
    if(q.kind==='nat-hint'){
      const row=m.querySelector('.event-toast');
      const learn=document.createElement('button'),close=document.createElement('button');
      learn.type=close.type='button';learn.className='toast-action';learn.textContent='Saiba mais';
      learn.setAttribute('aria-label','Saiba mais sobre como naturalizar o formigueiro');
      learn.setAttribute('aria-haspopup','dialog');
      close.className='toast-x';close.setAttribute('aria-label','Dispensar sugestão');close.innerHTML=toastCloseSVG;
      row.append(learn,close);
      learn.onclick=()=>{
        if(S.mode!=='play'||colony.natHint!==1||S.naturalizing||telaOcupada())return;
        m.remove();
        lastQuickItem=$('quickMenu').querySelector('[data-q="naturalize"]');
        openSubmenu(MF_NATURALIZAR.confirmar,returnToQuickMenu);
      };
      close.onclick=()=>{readMenuNotice('naturalize');dismiss();};
    }
    if(!m.querySelector('.toast-x')){const x=document.createElement('button');x.type='button';x.className='toast-x toast-dismiss-simple';x.setAttribute('aria-label','Dispensar aviso');x.innerHTML=toastCloseSVG;x.onclick=e=>{e.stopPropagation();dismiss();};m.classList.add('dismissible-toast');m.append(x);}
    let drag=null,swiped=false;
    m.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button'))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,eixo:''};swiped=false;});
    m.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!swiped){
        const eixo=Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.3?'x':Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)*1.3&&cartoesToast().length>1?'y':'';
        if(eixo){swiped=true;drag.eixo=eixo;m._arrasta=true;m.classList.add('toast-dragging');try{m.setPointerCapture(e.pointerId);}catch{}}
      }
      if(!swiped)return;drag.dx=dx;drag.dy=dy;m.style.transition='none';
      if(drag.eixo==='y'){m.style.transform='translateY('+clamp(dy*.55,-40,40)+'px)';return;}
      m.style.transform='translateX('+dx+'px)';m.style.opacity=String(Math.max(.25,1-Math.abs(dx)/Math.max(100,m.clientWidth)));});
    const endSwipe=e=>{if(!drag||drag.id!==e.pointerId)return;const {dx,dy,eixo}=drag,solto=e.type==='pointerup';drag=null;m._arrasta=false;
      if(!swiped)return;
      if(eixo==='x'&&solto&&Math.abs(dx)>=Math.min(90,m.clientWidth*.27))dismiss(dx);
      else{m.style.transition='transform .18s ease,opacity .18s ease';m.style.transform='';m.style.opacity='';setTimeout(()=>{if(!m._arrasta&&!m.classList.contains('out'))m.style.transition='';},200);
        if(eixo==='y'&&solto&&Math.abs(dy)>=26)girarPilha(dy<0?1:-1);}
      setTimeout(()=>{swiped=false;},80);};
    m.addEventListener('pointerup',endSwipe);m.addEventListener('pointercancel',endSwipe);m.addEventListener('lostpointercapture',endSwipe);m.addEventListener('click',e=>{if(swiped||m.classList.contains('out')){e.preventDefault();e.stopImmediatePropagation();}},true);
    m._resta=q.dur*1000;
    m._expira=()=>{guardarAvisoPerdido(q);m.classList.add('out');setTimeout(()=>{m.remove();pumpToasts();},450);};
    // Alerta não espera a pilha toda: entra logo atrás do cartão da frente, que cede a vez mais cedo.
    const frente=toastAtual;
    if((q.kind==='alert'||q.kind==='water-care')&&frente?.isConnected&&!frente.classList.contains('out')){
      let ref=frente.nextElementSibling;while(ref&&ref._q?.kind==='alert'&&!ref.classList.contains('out'))ref=ref.nextElementSibling;
      box.insertBefore(m,ref);
      if(frente._q.kind!=='alert'&&!frente._girado)frente._resta=Math.min(frente._resta,2500);
    }else box.append(m);
    arrumarPilha();
  }
}
function updateDiaryMilestones() {
  if (colony.time < (colony.nextDiaryT || 0)) return;
  const day = Math.floor(colony.time / DAY) + 1;
  const next = DIARY_MILESTONES.find(f => day >= f.day && !colony.found.includes(f.id));
  if (!next) return;
  colony.nextDiaryT = colony.time + 18;
  unlockFact(next.id); saveSoon();
}
function diaryProgress(){const ids=Object.keys(FACTS),found=new Set(colony.found||[]);return {ids,found,n:ids.filter(id=>found.has(id)).length,total:ids.length};}
function unlockFact(id, announce = true) {
  if (!FACTS[id] || colony.found.includes(id)) return;
  colony.found.push(id);saveSoon();
  if (announce) toast(`<div class="discovery-toast"><span class="discovery-icon">${svg('diary')}</span><div class="achievement-copy"><small>Nova descoberta</small><b>${esc(FACTS[id].t)}</b></div></div>`, 'discovery', 6,null,null,id);
}
function revoada() {
  if(S.mode!=='play'||!releaseReproductives())return;
  $('btnRevoada').hidden=true;
  colony.revoadas++; colony.revoadaT = colony.time + DAY * 2; saveSoon();
  unlockFact('revoada', true);
  sfx('goal');
  toast(`<div class="flight-toast-copy"><strong>Revoada nupcial</strong><span>Içás e bitus vão até a superfície para voar.</span><small><span class="flight-toast-count">${colony.revoadas}ª revoada da colônia</span></small></div>`, 'good', 6);
}

// ---------- modais ----------
const cozyCloseSVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7.5 7.5 9 9M16.5 7.5l-9 9"/></svg>';
// Retorno explícito: apenas telas abertas por um menu recebem o botão.
let modalParent=null,pendingModalParent=null;
function openSubmenu(open,back){const prior=pendingModalParent;pendingModalParent=back;try{return open();}finally{pendingModalParent=prior;}}
function openNestedSubmenu(open,parent){const previous=modalParent;return openSubmenu(open,()=>openSubmenu(parent,previous));}
function returnToQuickMenu(){closeModal();if(S.mode==='play')openQuickMenu(true);}
function returnModalParent(){
  if(!modalParent||S.restoreBusy||$('mClose')?.disabled||$('modal').hidden||$('sheet').inert)return false;
  const back=modalParent;audioInit();sfx('uiDrop');back();return true;
}
function installModalBack(sheet){
  if(!modalParent)return;
  const close=sheet.querySelector('#mClose');if(!close)return;
  const b=document.createElement('button');b.id='mBack';b.type='button';b.className='cozy-close cozy-back';
  b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6M8 12h12"/></svg>';
  b.setAttribute('aria-label','Voltar ao menu anterior');b.title='Voltar';b.onclick=returnModalParent;
  close.before(b);
}
function installModalClose(sheet){
  let b=sheet.querySelector('#mClose');
  const rp=sheet.querySelector('.rp-head');
  if(rp&&!rp.querySelector('.modal-heading-icon')){const ic=document.createElement('span');ic.className='modal-heading-icon';ic.innerHTML=svg('chart');rp.prepend(ic);}
  if(b&&b.closest('.rp-head,.howto')){
    b.classList.add('cozy-close');b.innerHTML=cozyCloseSVG;b.setAttribute('aria-label','Fechar');b.title='Fechar';b.onclick=closeModal;return;
  }
  if(b){const parent=b.parentElement;b.remove();if(parent.classList.contains('actions')&&!parent.children.length)parent.remove();}
  else{b=document.createElement('button');b.id='mClose';}
  b.type='button';b.className='cozy-close';b.innerHTML=cozyCloseSVG;b.setAttribute('aria-label','Fechar');b.title='Fechar';b.onclick=closeModal;
  const plantHead=sheet.querySelector('.plant-ecology-head');
  if(plantHead){plantHead.append(b);return;}
  // Cabeçalho padrão: telas com só um título ganham o ícone correspondente, como as demais.
  const first=sheet.firstElementChild;
  if(first&&first.tagName==='H2'){
    const t=first.textContent||'',ic=/Minijogos/.test(t)?'games':/Diário/.test(t)?'diary':/Configura/.test(t)?'gear':/acompanhadas/.test(t)?'star':/Álbum/.test(t)?'album':'antHead';
    const wrap=document.createElement('div');wrap.className='modal-heading';
    wrap.innerHTML='<span class="modal-heading-icon">'+svg(ic)+'</span><div></div>';
    first.before(wrap);wrap.lastElementChild.append(first);
  }
  const h=sheet.querySelector('.task-heading,.restore-heading,.achievement-heading,.account-heading,.modal-heading,h2');
  const row=document.createElement('div');row.className='cozy-modal-head';
  if(h){h.before(row);row.append(h,b);}else{row.append(b);sheet.prepend(row);}
}
document.addEventListener('click',e=>{
  const b=e.target.closest('#sheet button[data-backup-slot],#sheet #currentExport,#sheet #currentImport,#sheet #restoreChoose,#sheet #restoreApply,#sheet #restoreExport,#sheet .tabs button,#sheet #fForgot,#sheet #fBack,#sheet #fGo,#sheet #fSend,#sheet #fSaveEmail,#sheet #fOut,#sheet #mHow,#sheet #mCfg,#sheet #mAcc,#sheet summary,#fsn-linha button[type="submit"],#fsn-formatos button,#fsn-download,#fsn-share');
  if(!b||b.disabled||b.closest('[inert]'))return;
  audioInit();sfx(b.matches('summary')?'uiPaper':'uiDrop');
},true);
document.addEventListener('change',e=>{
  if(e.target.matches('#sheet #sTrail,#sheet #sLow,#sheet #restoreConfirm')){audioInit();sfx('uiDrop');}
},true);
let modalCloseTimer=null,backupNameObserver=null;
function releaseBackupNames(){if(backupNameObserver){backupNameObserver.disconnect();backupNameObserver=null;}}
function watchBackupNames(){
  releaseBackupNames();
  const grid=$('sheet').querySelector('.backup-slots');if(!grid)return;
  const update=()=>grid.querySelectorAll('.backup-slot-name').forEach(el=>{
    el.classList.remove('scroll-name');el.style.removeProperty('--name-distance');el.style.removeProperty('--name-duration');
    const inner=el.firstElementChild;if(!inner||inner.scrollHeight<=el.clientHeight+1)return;
    el.classList.add('scroll-name');
    const distance=Math.max(0,inner.scrollWidth-el.clientWidth);
    if(distance<2){el.classList.remove('scroll-name');return;}
    el.style.setProperty('--name-distance',(-distance)+'px');el.style.setProperty('--name-duration',Math.max(5,3+distance/22)+'s');
  });
  update();
  if(typeof ResizeObserver==='function'){let last=grid.clientWidth;backupNameObserver=new ResizeObserver(()=>{if(grid.clientWidth!==last){last=grid.clientWidth;update();}});backupNameObserver.observe(grid);}
}
function installPasswordEyes(sheet){
  for(const input of sheet.querySelectorAll('input[type="password"]')){
    const wrap=document.createElement('div');wrap.className='password-wrap';
    input.before(wrap);wrap.append(input);
    const button=document.createElement('button');button.type='button';button.className='password-eye';
    button.setAttribute('aria-controls',input.id);
    const sync=()=>{
      const shown=input.type==='text';
      button.innerHTML=mi(shown?'eye':'eyeOff');
      button.setAttribute('aria-label',shown?'Ocultar senha':'Mostrar senha');
      button.setAttribute('aria-pressed',String(shown));button.title=shown?'Ocultar senha':'Mostrar senha';
    };
    button.onclick=e=>{
      e.preventDefault();audioInit();sfx('uiDrop');
      const focused=document.activeElement===input;
      let start=null,end=null;try{start=input.selectionStart;end=input.selectionEnd;}catch(_){}
      input.type=input.type==='password'?'text':'password';
      if(focused){input.focus({preventScroll:true});try{if(start!==null)input.setSelectionRange(start,end);}catch(_){}}
      sync();
    };
    wrap.append(button);sync();
  }
}
// Cascata de gelatina, só no Diário da colônia: as partes descem uma depois da outra, esticam e assentam.
const CASCATA_INTEIROS='button,a,li,summary,label,p,h1,h2,h3,h4,svg,canvas,img,input,select,textarea,progress,table,article,.hbook,.slot,.task-card,.password-wrap';
function partesDaCascata(raiz,pula=[]){
  const partes=[];
  const ver=(el,nivel)=>{
    if(partes.length>=40||pula.includes(el)||el.hidden||el.matches('script,style'))return;
    const r=el.getBoundingClientRect();
    if(!r.width||!r.height||r.top>innerHeight||r.bottom<0)return;
    // Blocos altos se abrem nas suas linhas; cartões, botões e textos entram inteiros.
    if(nivel<6&&el.children.length&&(r.height>110||el.matches('ul,ol')||pula.some(x=>x&&el.contains(x)))&&!el.matches(CASCATA_INTEIROS)){
      for(const f of el.children)ver(f,nivel+1);
      return;
    }
    partes.push({el,r});
  };
  for(const el of raiz.children)ver(el,0);
  return partes;
}
function cascata(raiz,{pula=[],atraso=0,so=null}={}){
  if(!raiz||restReducedMotion.matches||!raiz.animate)return;
  const partes=so?so.map(el=>({el,r:el.getBoundingClientRect()})).filter(p=>p.r.height):partesDaCascata(raiz,pula);
  if(!partes.length)return;
  partes.sort((a,b)=>Math.abs(a.r.top-b.r.top)>8?a.r.top-b.r.top:a.r.left-b.r.left);
  // Quem está na mesma linha entra quase junto; o total não passa de meio segundo.
  let linha=-1,topo=-Infinity,coluna=0;
  for(const p of partes){if(p.r.top-topo>8){linha++;topo=p.r.top;coluna=0;}else coluna++;p.passo=linha+Math.min(coluna,5)*.4;}
  const passo=Math.min(55,480/Math.max(1,linha));
  for(const {el,r,passo:n} of partes){
    if(el.getAnimations().some(a=>/^gelatina/.test(a.animationName||'')))continue;
    // O balanço é medido em pixels: um cartão grande não treme mais que um botão.
    const x=Math.min(.07,6/r.width),y=Math.min(.09,7/r.height),delay=atraso+n*passo;
    el.animate({opacity:[0,getComputedStyle(el).opacity]},{duration:190,delay,easing:'ease-out',fill:'backwards',id:'cascata'});
    el.animate([
      {translate:'0 -20px',scale:(1-x*1.6)+' '+(1-y*1.6),easing:'cubic-bezier(.3,.5,.5,1)'},
      {translate:'0 3px',scale:(1-x*.5)+' '+(1+y*.7),offset:.34,easing:'ease-in-out'},
      {translate:'0 1px',scale:(1+x)+' '+(1-y),offset:.54,easing:'ease-in-out'},
      {translate:'0 -1px',scale:(1-x*.35)+' '+(1+y*.4),offset:.76,easing:'ease-in-out'},
      {translate:'0 0',scale:'1 1'}
    ],{duration:620,delay,fill:'backwards',id:'cascata'});
  }
}
// Nos outros menus o movimento é calmo: o tamanho muda de forma fluida e o conteúdo só clareia, sem sair do lugar.
const FLUIDO='cubic-bezier(.32,.72,.18,1)';
function surgir(partes){
  if(restReducedMotion.matches)return;
  for(const el of partes)if(el.animate&&!el.hidden)el.animate({opacity:[0,getComputedStyle(el).opacity]},{duration:240,easing:'ease-out',id:'surgir'});
}
// Leva a altura de um bloco de um valor a outro, recortando o que ainda não cabe.
function moldarAltura(el,de,ate,fim){
  if(restReducedMotion.matches||!el.animate||Math.abs(ate-de)<2){fim?.();return;}
  const tempo=Math.min(420,260+Math.abs(ate-de)*.35),corte=el.style.overflow;
  el.style.overflow='hidden';
  const a=el.animate([{height:de+'px'},{height:ate+'px'}],{duration:tempo,easing:FLUIDO,fill:fim?'forwards':'none',id:'moldar'});
  let feito=false;const pronto=()=>{if(feito)return;feito=true;el.style.overflow=corte;fim?.();a.cancel();};
  a.onfinish=pronto;setTimeout(pronto,tempo+60);
}
// Um item da lista se fecha e os de baixo sobem juntos.
function recolherItem(el,vao,fim){
  if(restReducedMotion.matches||!el.animate){fim();return;}
  el.inert=true;el.style.overflow='hidden';el.style.boxSizing='border-box';el.style.minHeight='0';
  const cs=getComputedStyle(el);
  el.animate([{height:el.offsetHeight+'px',paddingTop:cs.paddingTop,paddingBottom:cs.paddingBottom,marginBottom:'0px',opacity:1},{opacity:0,offset:.55},{height:'0px',paddingTop:'0px',paddingBottom:'0px',marginBottom:-vao+'px',opacity:0}],{duration:300,easing:FLUIDO,fill:'forwards',id:'moldar'});
  setTimeout(fim,300);
}
// Textos dobráveis abrem e fecham mudando de tamanho.
document.addEventListener('click',e=>{
  const s=e.target.closest?.('summary'),d=s?.parentElement;
  if(!d?.matches('details')||e.defaultPrevented||restReducedMotion.matches)return;
  if(d.dataset.moldando){e.preventDefault();return;}
  const de=d.offsetHeight,abria=!d.open;
  if(abria)setTimeout(()=>{if(!d.open)return;d.dataset.moldando='1';moldarAltura(d,de,d.offsetHeight,()=>{delete d.dataset.moldando;});},0);
  else{
    e.preventDefault();d.open=false;const ate=d.offsetHeight;d.open=true;d.dataset.moldando='1';
    moldarAltura(d,de,ate,()=>{d.open=false;delete d.dataset.moldando;});
  }
});
const noDiario=sheet=>sheet.querySelector('.quick-tabs')?.dataset.group==='journal';
const chaveJanela=sheet=>(sheet.querySelector('h2')?.textContent||'')+'|'+(sheet.querySelector('.quick-tabs [aria-current]')?.dataset.tab||'');
// A mesma janela troca de conteúdo. Captura a posição atual, inclusive se o
// jogador tocar em outra aba antes do fim da transição.
let sheetMotion=null;
function measureMenu(sheet) {
  const tab=sheet.querySelector('.quick-tabs [aria-current]');
  const rect=sheet.getBoundingClientRect(), pill=tab?.getBoundingClientRect();
  const book=tab?sheet.querySelector('.hbook'):null, stage=book?.querySelector('.hbook-stage');
  return {book,bookTop:book?book.getBoundingClientRect().top-rect.top:0,stageH:stage?stage.getBoundingClientRect().height:0,bookH:book?book.getBoundingClientRect().height:0,w:rect.width,h:rect.height,group:tab?.parentElement.dataset.group,
    id:tab?.dataset.tab,x:pill?pill.left-rect.left:0,pillWidth:pill?.width||0};
}
function stopMenuMotion(sheet) {
  sheetMotion?.cancel();sheetMotion=null;
  sheet.classList.remove('menu-resizing');
}
// Mola suave: passa um pouco do ponto e assenta.
const MOLA=typeof CSS!=='undefined'&&CSS.supports?.('transition-timing-function','linear(0,1)')
  ?'linear(0,.06 5%,.24 11%,.62 22%,.9 32%,1.04 41%,1.065 48%,1.045 57%,1.005 68%,.988 77%,.994 87%,1)':'cubic-bezier(.3,1.35,.45,1)';
function morphBook(before,after){
  const book=after.book,stage=book.querySelector('.hbook-stage'),velho=before.book,velhoStage=velho.querySelector('.hbook-stage');
  const dy=clamp(before.bookTop-after.bookTop,-140,140),opts={duration:620,easing:MOLA};
  const altura=[{height:before.stageH+'px',minHeight:before.stageH+'px'},{height:after.stageH+'px',minHeight:after.stageH+'px'}];
  stage.animate(altura,opts);
  book.animate([{height:before.bookH+'px',boxSizing:'border-box'},{height:after.bookH+'px',boxSizing:'border-box'}],opts);
  book.animate([{translate:'0 '+dy+'px'},{translate:'0 0'}],opts);
  // A área da História tem rolagem própria: solta o recorte só enquanto o livro se move.
  const area=book.parentElement;area.classList.add('livro-moldando');setTimeout(()=>area.classList.remove('livro-moldando'),660);
  // Estica e assenta de leve, como gelatina.
  const cresce=after.stageH>=before.stageH?1:-1;
  book.animate([{scale:'1 1'},{scale:(1-.012*cresce)+' '+(1+.012*cresce),offset:.35},{scale:(1+.005*cresce)+' '+(1-.005*cresce),offset:.68},{scale:'1 1'}],{duration:620,easing:'ease-in-out'});
  // A capa anterior continua por cima e se dissolve na nova.
  velho.inert=true;velho.setAttribute('aria-hidden','true');velho.classList.add('hbook-saindo');
  book.append(velho);velhoStage?.animate(altura,opts);
  const some=velho.animate([{opacity:1},{opacity:0}],{duration:300,easing:'ease-in-out',fill:'forwards'});
  const tira=()=>velho.remove();some.onfinish=tira;some.oncancel=tira;setTimeout(tira,700);
}
function morphMenu(sheet,before,trocou) {
  if(!before || !sheet.animate || restReducedMotion.matches || sheet.inert) return;
  const after=measureMenu(sheet);
  if(!after.w || !after.h || !before.w || !before.h) return;
  const switching=before.group && before.group===after.group && before.id!==after.id;
  const tab=sheet.querySelector('.quick-tabs [aria-current]');
  const dx=before.x-after.x;
  if(switching && tab && after.pillWidth) {
    tab.style.setProperty('--tab-offset',dx+'px');
    tab.style.setProperty('--tab-ratio',String(before.pillWidth/after.pillWidth));
    tab.classList.add('sliding');
  }
  const change=Math.abs(after.h-before.h)+Math.abs(after.w-before.w);
  const duration=Math.min(460,300+change*.35);
  if(change>1) {
    sheet.classList.add('menu-resizing');
    sheetMotion=sheet.animate([
      {width:before.w+'px',height:before.h+'px'},
      {width:after.w+'px',height:after.h+'px'}
    ],{duration,easing:FLUIDO});
    const animation=sheetMotion;
    animation.onfinish=()=>{if(sheetMotion===animation)stopMenuMotion(sheet);};
  }
  if(switching && before.stageH && after.stageH) morphBook(before,after);
  if(!trocou)return;
  // O cabeçalho das abas fica parado e o livro tem o próprio movimento.
  const livro=switching&&before.stageH&&after.book,cabeca=switching&&sheet.querySelector('.cozy-modal-head,.rp-head');
  if(noDiario(sheet))cascata(sheet,{pula:[cabeca,livro].filter(Boolean)});
  else surgir([...(cabeca?.parentElement||sheet).children].filter(el=>el!==cabeca));
}
function openModal(html, onReady) {
  if($('natBack'))MF_NATURALIZAR.leavePreview();
  closeHudStat(false);resetHandTaps();releaseBackupNames();
  const modal=$('modal'),sheet=$('sheet'),opening=modal.hidden||modal.classList.contains('cozy-closing');
  const chaveAntes=opening?null:chaveJanela(sheet);
  const before=!opening && !restReducedMotion.matches && !sheet.querySelector('.journey-spotlight') ? measureMenu(sheet) : null;
  stopMenuMotion(sheet);
  clearTimeout(modalCloseTimer);modalCloseTimer=null;
  modal.classList.remove('cozy-closing','cozy-opening');sheet.inert=false;
  sheet.classList.remove('wide','rp-sheet');
  modalParent=pendingModalParent;pendingModalParent=null;
  // Qualquer janela aberta durante o jogo pausa a simulação; ao fechar, ela continua.
  if(S.mode==='play'&&!S.paused){S.paused=true;S.modalPaused=true;}
  sheet.innerHTML=html;installModalClose(sheet);installModalBack(sheet);installPasswordEyes(sheet);modal.hidden=false;
  {const cs=getComputedStyle(sheet);sheet.style.setProperty('--spt',cs.paddingTop);sheet.style.setProperty('--spl',cs.paddingLeft);sheet.style.setProperty('--spr',cs.paddingRight);}
  if(opening){void modal.offsetWidth;modal.classList.add('cozy-opening');}
  onReady&&onReady();
  // Janela refeita no mesmo lugar (uma opção trocada) só ajusta o tamanho.
  if(sheet.querySelector('.journey-spotlight'))return;
  if(opening){if(noDiario(sheet))cascata(sheet,{atraso:90});}
  else morphMenu(sheet,before,chaveAntes!==chaveJanela(sheet));
}
function closeModal(){
  const modal=$('modal'),sheet=$('sheet');
  if(S.restoreBusy||modal.hidden||modal.classList.contains('cozy-closing')||$('mClose')?.disabled)return;
  stopMenuMotion(sheet);
  if($('natBack'))MF_NATURALIZAR.leavePreview();
  modalParent=null;audioInit();sfx('menuWood');
  for(const input of sheet.querySelectorAll('.password-wrap input'))input.type='password';
  modal.classList.remove('cozy-opening');modal.classList.add('cozy-closing');sheet.inert=true;
  const finish=()=>{
    releaseBackupNames();modal.hidden=true;modal.classList.remove('cozy-closing');sheet.inert=false;modalCloseTimer=null;
    if(S.mode==='play'&&S.modalPaused){S.paused=false;S.modalPaused=false;}
  };
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)finish();
  else modalCloseTimer=setTimeout(finish,330);
}
$('modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') closeModal(); });
const TASK_ROWS=[['forage','Coleta de folhas','leaf','Traz alimento vegetal','#69874e'],['dig','Escavação','dig','Abre túneis planejados','#b77b48'],['garden','Jardinagem','fungus','Cultiva o alimento da colônia','#a28b54'],['nurse','Cuidado da cria','egg','Alimenta e protege as crias','#a66c79']];
const TASK_PRIORITY_MAX=4; // Cinco níveis existentes: 0, 1, 2, 3 e 4.
function actionableTaskHint(hint){
  const h=typeof hint==='string'?{job:hint}:hint;
  if(!h||!colony.weights||!TASK_ROWS.some(r=>r[0]===h.job))return null;
  const current=colony.weights[h.job];
  if(!Number.isFinite(current))return null;
  const target=Number.isInteger(h.target)?clamp(h.target,0,TASK_PRIORITY_MAX):Math.min(TASK_PRIORITY_MAX,current+1);
  if(target===current||(!Number.isInteger(h.target)&&current>=TASK_PRIORITY_MAX))return null;
  const direction=h.direction||(target>current?'up':'down');
  if((direction==='up'&&current>=target)||(direction==='down'&&current<=target))return null;
  return {...h,target,direction};
}
function taskRecommendations(){
  if(S.mode!=='play'||!colony.weights)return [];
  const w=colony.weights,st=world.stats,gc=st.gardenCells.length,f= fungusTotal(),pct=gc?f/gc:0,stock=(colony.leaves||0)+(colony.leafCulture?.length||0),n=ants.length,season=ECO.seasonInfo().season.id,r=[];
  const add=(job,target,text,icon)=>{const h=actionableTaskHint({job,target,text,icon});if(h&&!r.some(q=>q.job===job))r.push(h);};
  if(gc&&stock>0&&(w.garden===0||pct<.35&&w.garden<3))add('garden',pct<.35?4:3,'Há material acumulado no jardim. Aumente a equipe de jardineiras.','fungus');
  if(brood.length&&w.nurse<TASK_PRIORITY_MAX){
    const nBrood=brood.length,nurses=ants.filter(a=>!a.dead&&a.job==='nurse').length;
    const care=Math.floor(6+nurses*3+ants.length*.30);
    const hungry=brood.filter(b=>b.type==='larva'&&b.hunger>1.1).length;
    if(w.nurse===0||nBrood>=care*.85||hungry>Math.max(3,nBrood*.25))
      add('nurse',Math.min(TASK_PRIORITY_MAX,Math.max(3,w.nurse+1)),'Há crias que precisam de alimentação e cuidado.','egg');
  }
  if(st.plan>0&&w.dig===0)add('dig',2,'Existem escavações planejadas sem prioridade.','dig');
  if(season==='inverno'){const v=stock+f>n*.6?0:1;if(w.forage>v)add('forage',v,'No inverno, reduza a coleta para proteger as cortadeiras.','leaf');}
  else if(colony.rainLeft>0&&w.forage>0)add('forage',0,'A chuva chegou: recolha as cortadeiras.','drop');
  else if(colony.rainLeft<=0&&w.forage===0&&(season==='primavera'||stock<n*.15))add('forage',Math.max(1,Math.min(4,colony.winterForageWas||2)),'Retome a coleta para reabastecer o jardim.','leaf');
  return r;
}
let taskBadgeAt=0;
function updateTaskBadge(force=false){
  const now=performance.now();if(!force&&now<taskBadgeAt)return;taskBadgeAt=now+1000;
  toastQ=toastQ.filter(q=>q.iconKey!=='tasks'||!q.taskHint||(q.owner===colony&&actionableTaskHint(q.taskHint)));
  const toasts=$('toast');
  if(toasts)for(const m of toasts.children){
    if(m._eventTarget&&!m.classList.contains('out')&&!eventMarkerFor(m._eventTarget)){
      if(directEventKey(m._eventTarget)){m._closeEventToast?.();continue;}
      const action=m.querySelector('.toast-action');if(action)action.remove();
      m._eventTarget=null;m.classList.remove('locatable');m.removeAttribute('tabindex');m.removeAttribute('aria-label');m.setAttribute('role','status');m.onclick=null;m.onkeydown=null;
    }
  }
  if(toasts)for(const m of toasts.children)if(m._taskHint&&!m.classList.contains('out')&&(m._taskOwner!==colony||!actionableTaskHint(m._taskHint))){
    m.classList.add('out');setTimeout(()=>{m.remove();pumpToasts();},420);
  }
  const b=$('btnTasks');if(!b)return;const n=taskRecommendations().length;b.classList.toggle('task-alert',n>0);b.setAttribute('aria-label',n?'Divisão de tarefas. '+n+(n===1?' sugestão':' sugestões'):'Divisão de tarefas');b.title=n?'Divisão de tarefas · ajustes recomendados':'Divisão de tarefas';
}
function openTasks(taskHint=null){
  if(isObservationMode())return openSubmenu(openObservation,returnToQuickMenu);
  const cnt={};let soldiers=0,reserve=0;for(const a of ants)if(!a.dead){cnt[a.job]=(cnt[a.job]||0)+1;if(a.caste==='sol'){soldiers++;if(a.guardReserve)reserve++;}}
  const hints=taskRecommendations(),explicit=actionableTaskHint(taskHint);
  if(explicit&&!hints.some(h=>h.job===explicit.job))hints.push(explicit);
  const icon=k=>k==='dig'||k==='leaf'?svg(k):inspectIcon(k),label=['Desativada','Baixa','Normal','Alta','Máxima'];
  const cards=TASK_ROWS.map(([k,n,ic,d,color])=>{const h=hints.find(q=>q.job===k),v=colony.weights[k];
    const buttons=[0,1,2,3,4].map(j=>'<button data-job="'+k+'" data-v="'+j+'" aria-pressed="'+(v===j)+'" aria-label="'+n+': prioridade '+j+'" class="'+(v===j?'on':'')+(h&&h.target===j?' task-next':'')+'">'+j+'</button>').join('');
    return '<section class="task-row task-card'+(h?' task-suggested':'')+'" style="--task-color:'+color+'"><div class="task-card-head"><span class="task-symbol">'+icon(ic)+'</span><div><b>'+n+'</b><small>'+d+'</small></div><span class="task-count">'+(cnt[k]||0)+'</span></div><div class="task-priority"><span>Prioridade · <b>'+(label[v]||'Normal')+'</b></span><div class="dots">'+buttons+'</div></div>'+(h?'<p class="task-advice">'+esc(h.text||'Ajuste recomendado para esta tarefa.')+' <b>Prioridade '+h.target+'</b></p>':'')+'</section>';
  }).join('');
  const guidance=hints.length?'<div class="task-guidance"><span class="task-guidance-icon">'+inspectIcon('energy')+'</span><div><strong>'+hints.length+(hints.length===1?' sugestão':' sugestões')+'</strong><p>Você decide o que mudar.</p></div></div>':'';
  openModal('<div class="task-panel"><div class="task-heading"><span class="task-heading-icon">'+svg('tasks')+'</span><div><h2>Divisão de tarefas</h2><p class="small-note">'+curto('Escolha de 0 a 4. Quanto maior o número, maior a prioridade.','De 0 a 4: maior é mais importante.')+'</p></div></div>'+guidance+'<div class="task-list">'+cards+'</div><div class="task-summary"><div>'+inspectIcon('shield')+'<span><b>'+soldiers+'</b> soldados<small>'+reserve+' na reserva</small></span></div><div>'+inspectIcon('ant')+'<span><b>'+(cnt.idle||0)+'</b> sem tarefa<small class="so-pc">Disponíveis para trabalho</small></span></div></div><div class="actions"><button class="primary" id="mClose">Pronto</button></div></div>',()=>{
    const sheet=$('sheet');sheet.scrollTop=0;
    for(const b of sheet.querySelectorAll('[data-job]'))b.onclick=()=>{const top=sheet.scrollTop;colony.weights[b.dataset.job]=+b.dataset.v;colony.assignT=0;colony.invT=0;colony.guardReserveAt=0;if(b.dataset.job==='forage'&&+b.dataset.v===0)toast('As formigas voltam ao ninho. Só saem por ordem de ataque.','',5);saveSoon();updateTaskBadge(true);openTasks();$('sheet').scrollTop=top;sfx('click');};
    $('mClose').onclick=closeModal;
  });
}

function openSlotImport(slot, autoPick = false) {
  const playing=S.mode==='play';
  if(playing && slot!==SLOTS.current) return;
  if(playing && !S.paused) { S.paused=true; S.modalPaused=true; }
  const info=SLOTS.list().find(s=>s.slot===slot);
  if(!info) return;
  const replacing=!info.empty;
  openModal(`<div class="restore-dialog">
    <div class="restore-heading"><span class="restore-icon">${mi('archive')}</span><div><h2>${replacing?'Restaurar formigueiro':'Importar formigueiro'}</h2><p class="small-note">${replacing?esc(info.name):'Espaço '+slot+' · vazio'}</p></div></div>
    ${replacing?`<div class="restore-warning"><strong>O progresso atual será substituído</strong><p>${curto('O jogo vai usar a partida do arquivo. Para guardar a partida atual, exporte uma cópia antes.','A partida atual será trocada. Exporte uma cópia antes.')}</p></div><button class="restore-export" id="restoreExport">${mi('download')} Guardar uma cópia da partida atual</button>`:'<p>Escolha uma cópia do jogo para restaurar a colônia neste espaço.</p>'}
    <input id="restoreFile" class="restore-file" type="file" accept=".json,application/json" aria-label="Arquivo da partida">
    <button id="restoreChoose" class="restore-picker">${mi('import')} <span><b>Importar partida</b><small>Escolha um arquivo neste aparelho.</small></span></button>
    <div id="restorePreview" class="restore-preview" hidden></div>
    ${replacing?'<label class="restore-confirm" id="restoreConfirmRow" hidden><input type="checkbox" id="restoreConfirm"> <span>Quero substituir o progresso atual.</span></label>':''}
    <p id="restoreMsg" class="form-msg" role="status"></p>
    <div class="actions"><button id="mClose">Cancelar</button><button class="primary" id="restoreApply" disabled>${replacing?'Substituir partida':'Confirmar importação'}</button></div>
  </div>`,()=>{
    const file=$('restoreFile'), choose=$('restoreChoose'), apply=$('restoreApply'), msg=$('restoreMsg'), preview=$('restorePreview'), cancel=$('mClose'), confirm=$('restoreConfirm'), exp=$('restoreExport');
    let raw=null, seq=0, busy=false;
    const say=(s,ok=false)=>{msg.textContent=s;msg.className='form-msg '+(ok?'good':'alert');};
    const sync=()=>{apply.disabled=busy||!raw||(replacing&&!confirm.checked);};
    choose.onclick=()=>file.click();
    cancel.onclick=()=>{if(!busy)closeModal();};
    if(confirm)confirm.onchange=sync;
    if(exp)exp.onclick=async()=>{
      exp.disabled=true;
      try{
        const fresh=playing?saveGame():null;
        if(playing&&!fresh)throw Error('Não foi possível salvar o progresso atual.');
        const backup=await SLOTS.exportBackup(slot,fresh);
        const url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));
        const a=document.createElement('a'); a.href=url;a.download='meu-formigueiro-'+backup.name.replace(/[^a-zA-Z0-9À-ÿ_-]+/g,'-')+'-'+new Date().toISOString().slice(0,10)+'.json';
        document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
        say('Cópia da partida pronta para baixar.',true);
      }catch(e){say(e.message||'Não foi possível exportar.');}
      finally{exp.disabled=false;}
    };
    file.onchange=async()=>{
      const id=++seq;raw=null;preview.hidden=true;preview.textContent='';
      if(confirm){confirm.checked=false;$('restoreConfirmRow').hidden=true;}
      sync();say('');
      const f=file.files[0];if(!f)return;
      try{
        if(f.size>2000000)throw Error('Arquivo da partida muito grande.');
        const data=await f.text();if(id!==seq||$('restoreFile')!==file)return;
        const p=SLOTS.parseBackup(data);raw=data;
        preview.innerHTML='<strong>'+esc(p.name)+'</strong><span>Dia '+p.day+' · '+p.ants+' formigas</span><small>'+esc(f.name)+'</small>';
        preview.hidden=false;if(confirm)$('restoreConfirmRow').hidden=false;sync();
      }catch(e){if(id===seq)say(e.message||'Arquivo inválido.');}
    };
    apply.onclick=async()=>{
      if(!raw||busy||(replacing&&!confirm.checked))return;
      busy=true;sync();choose.disabled=true;cancel.disabled=true;file.disabled=true;if(confirm)confirm.disabled=true;if(exp)exp.disabled=true;
      let previous=null, committed=false;
      try{
        let expected=replacing?info.t:null;
        if(playing){
          previous=saveGame(); if(!previous)throw Error('Não foi possível salvar o progresso atual.');
          expected=SLOTS.list().find(s=>s.slot===slot)?.t;
          if(expected==null)throw Error('Não foi possível identificar a partida atual.');
          S.restoreBusy=true; clearTimeout(saveSoonT);
          // Carrega primeiro para verificar o arquivo sem gravar o estado anterior por engano.
          if(!loadGame(SLOTS.parseBackup(raw).str))throw Error('Não foi possível abrir esse arquivo.');
        }
        const result=await SLOTS.importBackup(slot,raw,expected,playing);
        committed=true;
        if(playing){ S.follow=null; S.hover=null; S.lastPaint=null; hideInspect(); S.saveT=10; S.hudT=0; refreshTools(); }
        else MENU.render();
        S.restoreBusy=false;
        if($('restoreMsg')===msg){
          openModal(`<div class="restore-dialog"><div class="restore-heading"><span class="restore-icon">${mi('disk')}</span><div><h2>${replacing?'Partida restaurada':'Partida importada'}</h2><p class="small-note">${esc(result.name)}</p></div></div><p>${result.pending?'Salvo neste aparelho. Falta sincronizar com a nuvem.':'Você pode continuar a partir da cópia salva.'}</p><div class="actions"><button class="primary" id="mClose">Pronto</button></div></div>`,()=>{$('mClose').onclick=closeModal;});
        }
      }catch(e){
        if(playing && previous && !committed){try{loadGame(previous);S.follow=null;hideInspect();}catch{}}
        S.restoreBusy=false; say(e.message||'Não foi possível importar.');busy=false;choose.disabled=false;cancel.disabled=false;file.disabled=false;if(confirm)confirm.disabled=false;if(exp)exp.disabled=false;sync();
      }
    };
    if(autoPick)file.click();
  });
}

function openSaveTransfer(preferredSlot=null) {
  const playing = S.mode === 'play';
  if(playing){
    if(!S.paused){S.paused=true;S.modalPaused=true;}
    openModal(`<div class="restore-dialog"><div class="restore-heading"><span class="restore-icon">${mi('archive')}</span><div><h2>Partidas salvas</h2><p class="small-note">${esc(SLOTS.nameOf())}</p></div></div>
      <button class="restore-picker" id="currentExport">${mi('download')}<span><b>Exportar partida</b><small>${curto('Salvar uma cópia do seu progresso neste aparelho.','Salvar neste aparelho.')}</small></span></button>
      <p class="small-note">${curto('O arquivo guarda o progresso do jogo. Os dados da conta ficam de fora.','Guarda só o progresso do jogo.')}</p>
      <button class="restore-picker" id="currentImport">${mi('import')}<span><b>Importar partida</b><small>${curto('Restaurar o progresso de um arquivo salvo.','Abrir um arquivo salvo.')}</small></span></button>
      <div class="restore-warning"><strong>Atenção</strong><p>${curto('Importar uma partida substitui o progresso atual pelo do arquivo.','Importar troca o progresso atual.')}</p></div>
      <p class="form-msg" id="saveTransferMsg" role="status"></p><div class="actions"><button id="mClose">Fechar</button></div></div>`,()=>{
      installQuickTabs('account', 'saves');
      $('currentImport').onclick=()=>openNestedSubmenu(()=>openSlotImport(SLOTS.current,true),openSaveTransfer);
      const b=$('currentExport'), msg=$('saveTransferMsg');
      b.onclick=async()=>{b.disabled=true;try{
        const fresh=saveGame(); if(!fresh)throw Error('Não foi possível salvar o progresso atual.');
        const backup=await SLOTS.exportBackup(SLOTS.current,fresh);
        const url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));
        const a=document.createElement('a');a.href=url;a.download='meu-formigueiro-'+backup.name.replace(/[^a-zA-Z0-9À-ÿ_-]+/g,'-')+'-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
        msg.textContent='Arquivo preparado para download.';msg.className='form-msg good';
      }catch(e){msg.textContent=e.message||'Não foi possível exportar.';msg.className='form-msg alert';}finally{b.disabled=false;}};
    });return;
  }
  const list=SLOTS.list(),occupied=list.filter(s=>!s.empty);
  let selected=list.some(s=>s.slot===preferredSlot)?preferredSlot:occupied.find(s=>s.slot===SLOTS.current)?.slot||occupied[0]?.slot||list[0]?.slot||1;
  const statusText=info=>info.empty?'Disponível':'Ocupado';
  openModal(`<div class="restore-dialog backup-home">
    <div class="restore-heading"><span class="restore-icon">${mi('archive')}</span><div><h2>Partidas salvas</h2><p class="small-note">Importar e exportar cópias</p></div></div>
    <p class="small-note">${curto('Escolha um espaço para importar ou exportar uma partida.','Escolha um espaço.')}</p>
    <div class="backup-slots" role="group" aria-label="Escolha o espaço">${list.map(info=>`<button type="button" class="backup-slot ${info.empty?'available':'occupied'}" data-backup-slot="${info.slot}" aria-pressed="${info.slot===selected}" aria-label="Espaço ${info.slot}, ${statusText(info)}${info.empty?'':', '+esc(info.name)}"><span class="backup-slot-number">Espaço ${info.slot}</span><span class="backup-slot-symbol">${mi(info.empty?'folderOpen':'disk')}</span><span class="backup-slot-state"><i></i>${statusText(info)}</span><small class="backup-slot-name" title="${info.empty?'Vazio':esc(info.name)}"><span>${info.empty?'Vazio':esc(info.name)}</span></small></button>`).join('')}</div>
    <button class="restore-picker" id="currentExport">${mi('download')}<span><b>Exportar partida</b><small>${curto('Salvar uma cópia neste aparelho.','Salvar neste aparelho.')}</small></span></button>
    <button class="restore-picker" id="currentImport">${mi('import')}<span><b>Importar partida</b><small>Escolha um arquivo neste aparelho.</small></span></button>
    <p id="backupSlotNote" class="small-note" aria-live="polite"></p>
    <p class="form-msg" id="saveTransferMsg" role="status"></p></div>`,()=>{
    const msg=$('saveTransferMsg'),b=$('currentExport'),imp=$('currentImport'),cards=Array.from($('sheet').querySelectorAll('[data-backup-slot]'));
    let exporting=false;
    const say=(text,ok=false)=>{msg.textContent=text;msg.className='form-msg '+(ok?'good':'alert');};
    const refresh=()=>{
      const info=list.find(s=>s.slot===selected);
      cards.forEach(card=>{card.setAttribute('aria-pressed',String(+card.dataset.backupSlot===selected));card.disabled=exporting;});
      b.disabled=exporting||!info||info.empty;imp.disabled=exporting||!info;
      $('backupSlotNote').textContent=info&&!info.empty?'Este espaço está ocupado. Confirme a troca antes de importar.':'Espaço livre para importar uma partida.';
    };
    cards.forEach(card=>card.onclick=()=>{if(exporting)return;selected=+card.dataset.backupSlot;say('');refresh();});
    b.onclick=async()=>{
      if(exporting||b.disabled)return;exporting=true;refresh();const slot=selected;
      try{
        const backup=await SLOTS.exportBackup(slot,null);
        const url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));
        const a=document.createElement('a');a.href=url;a.download='meu-formigueiro-'+backup.name.replace(/[^a-zA-Z0-9À-ÿ_-]+/g,'-')+'-'+new Date().toISOString().slice(0,10)+'.json';
        document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);say('Cópia pronta para baixar.',true);
      }catch(e){say(e.message||'Não foi possível exportar a partida.');}finally{exporting=false;if($('saveTransferMsg')===msg)refresh();}
    };
    imp.onclick=()=>{if(!exporting)openNestedSubmenu(()=>openSlotImport(selected,true),()=>openSaveTransfer(selected));};
    refresh();watchBackupNames();
  });
}

// Abre uma única página do diário a partir da notificação, sem procurar na lista.
function openDiscovery(id){
  const fact=FACTS[id];if(!fact||!colony.found.includes(id))return;
  const cat=fact.cat||'Descobertas da colônia';
  openModal(`<h2>Diário de descobertas</h2><div class="discovery-page">
    <div class="discovery-page-heading"><span class="discovery-icon">${svg('diary')}</span><div><small>${esc(cat)} · Descoberta desbloqueada</small><h3>${esc(fact.t)}</h3></div></div>
    <div class="discovery-page-text">${fact.d}</div>
  </div>`,()=>{
    $('sheet').scrollTop=0;
    $('mClose').onclick=closeModal;
  });
}
function openDiary(focusId=null) {
  const {ids,found,n}=diaryProgress();
  const cats = [...new Set(ids.map(id => FACTS[id].cat || 'Descobertas da colônia'))];
  const focusCat=focusId&&found.has(focusId)&&FACTS[focusId]?FACTS[focusId].cat||'Descobertas da colônia':null;
  openModal(`<div class="modal-heading"><span class="modal-heading-icon">${svg('diary')}</span><div><h2>Descobertas</h2><p class="small-note">${n} de ${ids.length} descobertas</p></div></div><p class="small-note">${curto('Explore o ninho e acompanhe as novas gerações. O jogo segue as fases da vida das formigas. A duração e algumas interações foram adaptadas.','Explore o ninho para descobrir mais. Algumas durações foram adaptadas.')}</p>
    <progress aria-label="Progresso do diário" value="${n}" max="${ids.length}" style="width:100%;accent-color:var(--ink-soft)"></progress>
    ${cats.map(cat => { const group = ids.filter(id => (FACTS[id].cat || 'Descobertas da colônia') === cat); return `<details ${(focusCat?cat===focusCat:group.some(id => found.has(id)) && cat === cats[0]) ? 'open' : ''}><summary style="padding:12px 0;font-weight:700;cursor:pointer">${cat} · ${group.filter(id => found.has(id)).length}/${group.length}</summary><div class="diary-facts">${group.map(id => found.has(id) ? `<div class="fact${id===focusId?' fact-focused':''}" data-fact="${esc(id)}"><b>${FACTS[id].t}</b>${FACTS[id].d}</div>` : `<div class="fact locked">??? · ${FACTS[id].day ? 'A partir do dia ' + FACTS[id].day : 'Descubra durante o jogo'}</div>`).join('')}</div></details>`; }).join('')}
    <details class="observe-more"><summary>Fontes de pesquisa</summary><p class="small-note">Referências: Santos, C. <i>A vida secreta das formigas</i> (Cortez, 2010); Baccaro et al. <i>Guia para os gêneros de formigas do Brasil</i> (INPA, 2015); ficha <i>Ciclo de vida de um formigueiro</i> (Mirex-S / Prof. L. C. Forti, UNESP). O tempo do jogo é acelerado. Fundação e nutrição: <a href="https://www.scielo.br/j/bjb/a/JJRhMnGxwpPvQ5qTMkgJyFH/" target="_blank" rel="noopener">estudo de postura em Atta sexdens</a>, <a href="https://doi.org/10.3390/agriculture15060642" target="_blank" rel="noopener">revisão de biologia das cortadeiras</a>. Novas leituras: <a href="https://askabiologist.asu.edu/leafcutter-castes" target="_blank" rel="noopener">ASU</a>, <a href="https://harvardforest.fas.harvard.edu/education-opportunities/classic-outreach-resources/ants-north-quabbin-region/ant-body-structure/" target="_blank" rel="noopener">Harvard Forest</a>, <a href="https://ielc.libguides.com/sdzg/factsheets/leafcutter-ant" target="_blank" rel="noopener">San Diego Zoo</a>, <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6174977/" target="_blank" rel="noopener">pesquisa sobre nutrição</a> e <a href="https://www.nature.com/articles/s41467-018-04520-1" target="_blank" rel="noopener">simbiose e fungos</a>.</p></details>
    <div class="actions"><button class="primary" id="mClose">Fechar</button></div>`, () => { 
      installQuickTabs('progress', 'diary');
      $('sheet').scrollTop=0;
      if(focusCat){const entry=$('sheet').querySelector('.fact-focused');if(entry)requestAnimationFrame(()=>{if(entry.isConnected)entry.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});}
    });
}
// "Como jogar" fica em howto.js (carrossel ilustrado).
const SETTINGS_ICONS={next:'<path d="m9 5 7 7-7 7"/>',moon:'<path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7Z"/>',
  music:'<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  volume:'<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  low:'<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15 9a4 4 0 0 1 0 6"/>',
  mute:'<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 10 5 5m0-5-5 5"/>',
  ambient:'<path d="M20 4C8 3 4 9 5 15c2 7 14 5 15-11ZM4 21l11-11"/>',
  care:'<path d="M12 3c2.2 4.4 5.8 7.6 5.8 11a5.8 5.8 0 0 1-11.6 0C6.2 10.6 9.8 7.4 12 3z"/><path d="M9 14a3 3 0 0 0 3 3"/>',
  reward:'<path d="m12 3 2.6 5.4 6 .8-4.3 4.2 1 6-5.3-2.8-5.3 2.8 1-6L3.4 9.2l6-.8z"/>',
  display:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  trail:'<path stroke-dasharray="2 4" d="M4 19c12 0 1-14 12-14h4"/><path d="m17 2 3 3-3 3"/>',
  light:'<path d="m12 3-7 11h6l-1 7 9-12h-7z"/>',
  shield:'<path d="M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  reset:'<path d="M3 12a9 9 0 1 1 3 6M3 4v8h8"/>'
};
function settingsIcon(k){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+SETTINGS_ICONS[k]+'</svg>';}
const SETTINGS_AUDIO=[['sVol','master','Volume geral','volume','uiDrop'],['sMusica','musicaJogo','Música no jogo','music',null],['sAmbient','ambient','Ambiente','ambient',null],['sCare','care','Minigames','care','careMatch'],['sReward','reward','Conclusões','reward','careReward']];
// "Ouvir exemplo": uma sequência curtinha e agradável de cada tipo de som, no volume escolhido.
let exemploTimers=[];
function exemploAudio(key){
  audioInit();for(const t of exemploTimers)clearTimeout(t);exemploTimers=[];
  const seq=(lista)=>{for(const [ms,k] of lista)exemploTimers.push(setTimeout(()=>{try{sfx(k);}catch(_){}},ms));};
  if(key==='master')seq([[0,'dig'],[260,'soilDrop'],[560,'cut'],[900,'leaf'],[1250,'find'],[1750,'achievement']]);
  else if(key==='musicaJogo')window.MF_MUSICA?.amostra(6);
  else if(key==='ambient')audioAmostraAmbiente();
  else if(key==='care')seq([[0,'careBrush'],[220,'careBrush'],[480,'careCrumb'],[760,'careDrop'],[1080,'careMatch'],[1450,'careCombo']]);
  else if(key==='reward')seq([[0,'careReward'],[900,'journeyClose']]);
}
function settingsAudioValue(key){if(key==='musicaJogo')return audioUnit(S.musicaJogo,0);return audioUnit(key==='master'?S.volume:S.audioMix?.[key],key==='master'?.5:key==='ambient'?.7:1);}
function settingsVolumeIcon(value){return value===0?'mute':value<=.5?'low':'volume';}
function settingsAudioRow([id,key,title,icon,preview]){
  const value=Math.round(settingsAudioValue(key)*100);
  return `<div class="settings-audio-row ${key==='master'?'settings-master':''}"><div class="settings-audio-title">${key==='master'?'':settingsIcon(icon)}<label for="${id}">${title}</label><output id="${id}Value" for="${id}">${value}%</output></div><div class="settings-slider-row"><button type="button" id="${id}Mute" class="settings-audio-icon" aria-label="${value?'Silenciar':'Restaurar'} ${title.toLowerCase()}" aria-pressed="${value===0}">${settingsIcon(settingsVolumeIcon(value/100))}</button><input type="range" id="${id}" min="0" max="100" step="1" value="${value}" style="--level:${value}%" aria-valuetext="${value}%"><button type="button" class="settings-audio-ex" id="${id}Ex" aria-label="Ouvir exemplo: ${title.toLowerCase()}" title="Ouvir exemplo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg></button></div></div>`;
}
function settingsToggle(id,title,desc,icon,checked){return `<label class="settings-option" for="${id}"><span class="settings-option-icon">${settingsIcon(icon)}</span><span class="settings-option-copy"><b>${title}</b><small>${desc}</small></span><input type="checkbox" class="settings-switch" id="${id}" ${checked?'checked':''}></label>`;}
function openSettings() {
  openModal(`<h2>Configurações</h2><div class="settings-panel">
  <button type="button" class="settings-how" id="sHow"><span class="settings-option-icon">${svg('howto')}</span><b>Como jogar</b>${settingsIcon('next')}</button>
  <section class="settings-section" aria-labelledby="settingsAudioTitle"><div class="settings-section-head"><h3 id="settingsAudioTitle">${settingsIcon('volume')} Áudio</h3><button type="button" class="settings-reset" id="sResetAudio">${settingsIcon('reset')} Restaurar</button></div>
  ${SETTINGS_AUDIO.map(settingsAudioRow).join('')}
  ${settingsToggle('sMusicaMenu','Música no menu',curto('A música toca no menu e para ao abrir o formigueiro.','Toca só no menu.'),'music',S.musicaMenu!==false)}
  <a class="settings-musica-credito" href="https://suno.com/s/g2hYAY2DNxGVLGwN" target="_blank" rel="noopener noreferrer" aria-label="Ouvir Miniature Forest Morning no Suno (abre em nova aba)"><span class="smc-disco" aria-hidden="true">${settingsIcon('music')}</span><span class="smc-txt"><b>Miniature Forest Morning</b><small>Música do Meu Formigueiro</small></span><span class="smc-suno"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/></svg>Ouvir no Suno<svg class="smc-seta" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg></span></a>
  <p class="settings-note">${curto('O volume geral controla todos os sons. Ajuste “Música no jogo” para ouvir a trilha na partida. Nos minigames, os sons do ambiente ficam mais baixos.','O volume geral controla todos os sons.')}</p></section>
  <section class="settings-section" aria-labelledby="settingsDisplayTitle"><h3 id="settingsDisplayTitle">${settingsIcon('display')} Visual e desempenho</h3>
  <label class="settings-option settings-quality" for="sQuality"><span class="settings-option-icon">${settingsIcon('display')}</span><span class="settings-option-copy"><b>Qualidade gráfica</b><small class="so-pc">Resolução e desempenho</small></span><select id="sQuality">${[['auto','Automática'],['eco','Econômica'],['balanced','Equilibrada'],['high','Alta']].map(([v,n])=>`<option value="${v}" ${qualityMode()===v?'selected':''}>${n}</option>`).join('')}</select></label>
  ${settingsToggle('sTrail','Trilhas de feromônios',curto('Destacar os caminhos das formigas.','Mostrar os caminhos.'),'trail',S.showTrail)}
  ${settingsToggle('sLow','Modo leve',curto('Reduzir efeitos visuais para melhorar o desempenho.','Menos efeitos, mais rápido.'),'light',S.lowFx)}
  <details class="settings-performance"><summary>Informações de desempenho</summary><p class="settings-note">${perfLast?`${perfLast.fps} FPS · Simulação ${perfLast.simMs} ms · Desenho ${perfLast.renderMs} ms por quadro · ${perfLast.ants} formigas.`:'Disponível após alguns segundos de jogo.'}</p></details></section>
  <section class="settings-section" aria-labelledby="settingsPlayTitle"><h3 id="settingsPlayTitle">${settingsIcon('shield')} Simulação</h3>${settingsToggle('sOfflineCombat','Ataques durante ausência',curto('Permitir danos de ataques enquanto você estiver fora.','Pode haver danos quando você sai.'),'shield',S.offlineCombat!==false)}</section>
  <p class="settings-save-note">${curto('Este navegador salva seu progresso e suas preferências.','Progresso salvo neste navegador.')}</p>
  </div>`, () => {
    const applyAudio=(key,value)=>{if(key==='musicaJogo'){S.musicaJogo=value;window.MF_MUSICA?.atualizar();}else if(key==='master'){S.volume=value;audioVolume(value);}else{S.audioMix[key]=value;audioMixVolume(S.audioMix);}};
    const refresh=([id,key,title])=>{const input=$(id),value=Math.round(settingsAudioValue(key)*100),muted=value===0,button=$(id+'Mute');input.value=value;input.style.setProperty('--level',value+'%');input.setAttribute('aria-valuetext',value+'%');$(id+'Value').textContent=value+'%';button.innerHTML=settingsIcon(settingsVolumeIcon(value/100));button.setAttribute('aria-label',(muted?'Restaurar ':'Silenciar ')+title.toLowerCase());button.setAttribute('aria-pressed',String(muted));};
    const last=Object.fromEntries(SETTINGS_AUDIO.map(([,key])=>[key,settingsAudioValue(key)||(key==='master'?.5:key==='musicaJogo'?.35:1)]));
    for(const row of SETTINGS_AUDIO){const b=$(row[0]+'Ex');if(b)b.onclick=()=>{b.classList.remove('tocando');void b.offsetWidth;b.classList.add('tocando');exemploAudio(row[1]);};}
    for(const row of SETTINGS_AUDIO){const [id,key,, ,preview]=row,input=$(id);
      const change=(value)=>{audioInit();applyAudio(key,audioUnit(value));if(value>0)last[key]=value;refresh(row);};
      input.oninput=()=>change(Number(input.value)/100);
      input.onchange=()=>{savePrefs();if(preview&&settingsAudioValue(key)>0)sfx(preview);};
      $(id+'Mute').onclick=()=>{change(settingsAudioValue(key)>0?0:last[key]);savePrefs();if(preview&&settingsAudioValue(key)>0)sfx(preview);};
      refresh(row);
    }
    $('sMusicaMenu').onchange=e=>{S.musicaMenu=e.target.checked;savePrefs();window.MF_MUSICA?.atualizar();};
    $('sResetAudio').onclick=()=>{audioInit();S.musicaMenu=true;$('sMusicaMenu').checked=true;for(const row of SETTINGS_AUDIO){const key=row[1],value=key==='master'?.5:key==='musicaJogo'?0:1;last[key]=value;applyAudio(key,value);refresh(row);}savePrefs();sfx('uiDrop');};
    $('sHow').onclick=()=>{audioInit();sfx('menuHow');openNestedSubmenu(()=>openHow(0),openSettings);};
    $('sTrail').onchange = e => { S.showTrail = e.target.checked; savePrefs(); };
    $('sQuality').onchange=e=>{S.quality=e.target.value;S.renderDprCap=null;resize();savePrefs();};
    $('sLow').onchange = e => { S.lowFx = e.target.checked; savePrefs(); };
    $('sOfflineCombat').onchange=e=>{S.offlineCombat=e.target.checked;savePrefs();};
    $('mClose').onclick = closeModal;$('sheet').scrollTop=0;
  });
}
function openPauseMenu() {
  if (!S.paused) { S.paused = true; S.modalPaused = true; }
  openModal(`<h2>${esc(SLOTS.nameOf())}</h2>
  <p>Dia ${Math.floor(colony.time / DAY) + 1} · ${ants.length} formigas · ${colony.born} nascimentos · ${colony.revoadas} revoadas</p>
  <div class="actions" style="flex-direction:column">
  <button class="primary" id="mClose">Continuar</button><button id="mHow">Como jogar</button><button id="mCfg">Configurações</button>
  ${CLOUD.enabled ? '<button id="mAcc">' + (CLOUD.loggedIn ? 'Conta @' + esc(CLOUD.user) : mi('cloud') + ' Salvar na nuvem (entrar)') + '</button>' : ''}
  <button id="mHome"><span class="btn-line">${mi('home')} Menu principal</span><small class="btn-sub">salva e volta aos formigueiros</small></button></div>`, () => {
    $('mClose').onclick = closeModal; $('mHow').onclick = () => openNestedSubmenu(()=>openHow(0),openPauseMenu); $('mCfg').onclick = ()=>openNestedSubmenu(openSettings,openPauseMenu);
    $('mHome').onclick = () => { closeModal(); S.paused = false; goMenu(); };
    if ($('mAcc')) $('mAcc').onclick = () => openNestedSubmenu(openAccount,openPauseMenu);
  });
}

// ---------- conta e nuvem ----------
function refreshAccountBtn() {
  const on = CLOUD.enabled && CLOUD.loggedIn, st = SLOTS.status;
  const txt = !CLOUD.enabled ? 'Importar e exportar partidas' : !on ? 'Perfil, nuvem e partidas' : st === 'offline' ? 'Sem conexão · Salvo no aparelho' : st === 'saving' ? 'Salvando…' : '@' + CLOUD.user + ' · Salvo na nuvem';
  const q = $('qmSync'); if (q) q.textContent = txt;
}
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function formMsg(text, kind = 'alert') { const m = $('accMsg'); if (m) { m.className = 'form-msg ' + kind; m.textContent = text; } }
async function busy(btn, fn) {
  const old = btn.innerHTML; btn.disabled = true; btn.textContent = 'Aguarde…';
  try { await fn(); } catch (e) { formMsg(e.message || String(e)); } finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = old; } }
}
// troca de jogador: salva o jogo atual e volta ao menu com os formigueiros de quem entrou
async function afterAccountChange(msg) {
  refreshAccountBtn();
  if (msg) toast(msg, 'good', 4);
  if (S.mode === 'play') goMenu(); else MENU.show();
}
// A mesma operária do jogo, sem carga, no lugar do pictograma de usuário.
const accountUserAnt=(leaf=false)=>`<canvas class="account-user-ant${leaf?' carries-leaf':''}" width="96" height="64" aria-hidden="true"></canvas>`;
function openAccount(tab) {
  if (S.mode === 'play' && !S.paused) { S.paused = true; S.modalPaused = true; }
  if (CLOUD.loggedIn && !tab) return openAccountInfo();
  tab = tab || 'login';
  const switching=CLOUD.loggedIn&&tab==='login';
  const title=tab==='forgot'?'Recuperar senha':tab==='signup'?'Criar conta':switching?'Trocar de conta':'Entrar na conta';
  const subtitle=tab==='login'&&!switching?'Acesse seus formigueiros salvos na nuvem.':'';
  let body = '';
  if (tab === 'login') body = `
    <label class="field"><span class="account-field-title">${accountUserAnt(true)} Usuário</span><input id="fUser" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="seu @, sem espaços"></label>
    <label class="field"><span class="account-field-title">${mi('lock')} Senha</span><input id="fPass" type="password" autocomplete="current-password"></label>
    <div class="row-actions auth-forgot"><button type="button" class="link" id="fForgot">${mi('key')}<span>Esqueci minha senha</span></button></div>
    <p class="form-msg" id="accMsg" aria-live="polite"></p>
    <div class="actions"><button class="primary" id="fGo">${mi('login')}<span>Entrar</span></button></div>
    <div class="auth-alternative"><button type="button" data-t="signup">${accountUserAnt()}<span>${switching?'Criar outra conta':'Criar conta'}</span></button></div>`;
  else if (tab === 'signup') body = `
    <label class="field"><span class="account-field-title">${accountUserAnt(true)} Escolha um usuário</span><input id="fUser" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="um @ sem espaços (letras, números, . _ -)"></label>
    <label class="field"><span class="account-field-title">${mi('lock')} Senha</span><input id="fPass" type="password" autocomplete="new-password" placeholder="mínimo 6 caracteres"></label>
    <label class="field"><span class="account-field-title">${mi('lock')} Repita a senha</span><input id="fPass2" type="password" autocomplete="new-password"></label>
    <label class="field"><span class="account-field-title">${mi('mail')} E-mail de recuperação</span> <span class="opt">(opcional)</span><input id="fEmail" type="email" autocomplete="email" placeholder="seu e-mail"></label>
    <p class="small-note">Sem e-mail, não é possível recuperar a senha.${CLOUD.loggedIn?'':' A nova conta vai incluir os formigueiros deste aparelho.'}</p>
    <p class="form-msg" id="accMsg" aria-live="polite"></p>
    <div class="actions"><button class="primary" id="fGo">${accountUserAnt()}<span>Criar conta</span></button></div>
    <div class="auth-alternative"><button type="button" data-t="login">${mi('back')}<span>${CLOUD.loggedIn?'Voltar à troca de conta':'Entrar'}</span></button></div>`;
  else body = `
    <p class="account-sync">Digite seu nome de usuário. Se a conta tiver e-mail, enviaremos um código de 6 dígitos.</p>
    <label class="field"><span class="account-field-title">${accountUserAnt(true)} Usuário</span><input id="fUser" autocapitalize="none" spellcheck="false" placeholder="seu @, sem espaços"></label>
    <div class="actions"><button id="fSend">${mi('send')}<span>Enviar código</span></button></div>
    <label class="field"><span class="account-field-title">${mi('code')} Código recebido</span><input id="fCode" inputmode="numeric" maxlength="6"></label>
    <label class="field"><span class="account-field-title">${mi('lock')} Nova senha</span><input id="fPass" type="password" autocomplete="new-password"></label>
    <p class="form-msg" id="accMsg" aria-live="polite"></p>
    <div class="actions"><button class="primary" id="fGo">${mi('key')}<span>Trocar senha</span></button></div>
    <div class="row-actions"><button class="link" id="fBack">${mi('back')}<span>Voltar para entrar</span></button></div>`;
  openModal(`<div class="account-info cloud-account account-v2">
    <header class="account-heading"><div class="account-heading-icon">${tab==='forgot'?mi('key'):accountUserAnt()}</div><div><h2>${title}</h2>${subtitle?`<p class="account-sync">${subtitle}</p>`:''}</div></header>
    ${switching?`<div class="account-context"><span class="account-context-icon">${mi('cloud')}</span><div><small>Conta atual</small><strong>@${esc(CLOUD.user)}</strong></div></div>`:''}
    <section class="account-form-panel" aria-label="${title}">${body}</section></div>`, () => {
    if (tab === 'login' && !switching) installQuickTabs('account', 'profile');
    for (const b of $('sheet').querySelectorAll('button[data-t]')) b.onclick = () => { const user=$('fUser').value; if(b.dataset.t==='login'&&returnModalParent()){if($('fUser'))$('fUser').value=user;return;} openNestedSubmenu(()=>openAccount(b.dataset.t),()=>openAccount(tab)); if($('fUser'))$('fUser').value=user; };
    const go = $('fGo');
    for (const i of $('sheet').querySelectorAll('input')) i.onkeydown = e => { if (e.key === 'Enter') go.click(); };
    const userIn = $('fUser'); userIn.oninput = () => { const v = userIn.value.replace(/\s+/g, '').toLowerCase(); if (v !== userIn.value) userIn.value = v; };
    if (tab === 'login') {
      $('fForgot').onclick = () => {const user=$('fUser').value;openNestedSubmenu(()=>openAccount('forgot'),()=>openAccount('login'));$('fUser').value=user;};
      go.onclick = () => busy(go, async () => {
        if (S.mode === 'play') saveGame();
        await SLOTS.pushNow();
        await CLOUD.signIn($('fUser').value, $('fPass').value);
        closeModal(); await afterAccountChange(`Olá, @${esc(CLOUD.user)}!`);
      });
    } else if (tab === 'signup') {
      go.onclick = () => busy(go, async () => {
        if ($('fPass').value !== $('fPass2').value) throw new Error('As senhas não são iguais.');
        const playing = S.mode === 'play' ? SLOTS.current : null;
        if (playing) saveGame();
        await SLOTS.flushLocal();
        await CLOUD.signUp($('fUser').value, $('fPass').value, $('fEmail').value);
        const n = await SLOTS.adoptGuest();
        closeModal(); refreshAccountBtn();
        if (playing) { SLOTS.current = playing; toast(`Conta <b>@${esc(CLOUD.user)}</b> criada! Este formigueiro já está na nuvem.`, 'good', 5); }
        else { toast(`Conta <b>@${esc(CLOUD.user)}</b> criada!${n ? ` ${n} formigueiro(s) foram para a nuvem.` : ''}`, 'good', 5); MENU.show(); }
      });
    } else {
      $('fBack').onclick = () => {const user=$('fUser').value;if(!returnModalParent())openAccount('login');if($('fUser'))$('fUser').value=user;};
      $('fSend').onclick = () => busy($('fSend'), async () => { await CLOUD.requestReset($('fUser').value); formMsg('Se a conta tiver e-mail, confira a caixa de entrada e o spam.', 'good'); });
      go.onclick = () => busy(go, async () => {
        await CLOUD.confirmReset($('fUser').value, $('fCode').value, $('fPass').value);
        formMsg('Senha trocada! Entrando…', 'good');
        if (S.mode === 'play') saveGame();
        await SLOTS.flushLocal();
        await CLOUD.signIn($('fUser').value, $('fPass').value); closeModal(); await afterAccountChange(`Olá, @${esc(CLOUD.user)}!`);
      });
    }
    const first = $('sheet').querySelector('input'); if (first && matchMedia('(pointer:fine)').matches) first.focus();
  });
}
function openAccountInfo() {
  const st=SLOTS.status,offline=st==='offline',saving=st==='saving';
  const syncTitle=offline?'Sem conexão':saving?'Sincronizando…':'Nuvem conectada';
  const syncText=offline?'O progresso permanece salvo neste aparelho.':saving?'Enviando progresso.':'Salvo no aparelho e na nuvem.';
  openModal(`<div class="account-info account-v2"><header class="account-heading"><div class="account-heading-icon"><canvas class="account-ant" width="96" height="64" aria-hidden="true"></canvas></div><div><h2>Minha conta</h2><p class="account-user-name">@${esc(CLOUD.user)}</p></div></header>
    <div class="account-context ${offline?'is-offline':''}"><span class="account-context-icon">${mi('cloud')}</span><div><strong>${syncTitle}</strong><span>${syncText}</span></div><span class="account-status-dot ${saving?'is-saving':''}" aria-hidden="true"></span></div>
    <section class="account-form-panel" aria-label="Recuperação de conta"><div class="account-section-title">${mi('mail')}<div><strong id="accountEmailLabel">E-mail de recuperação</strong></div></div>
    <label class="field"><input id="fEmail" type="email" autocomplete="email" aria-labelledby="accountEmailLabel" placeholder="carregando…"></label>
    <p class="form-msg" id="accMsg" aria-live="polite"></p>
    <div class="actions"><button class="primary" id="fSaveEmail">${mi('disk')}<span>Salvar e-mail</span></button></div></section>
    <section class="account-form-panel account-session" aria-label="Sessão"><div class="account-section-title">${mi('lock')}<div><strong>Sessão</strong></div></div>
    <div class="actions account-actions"><button id="fSwitch">${mi('login')}<span>Trocar de conta</span></button><button id="fOut">${mi('logout')}<span>Sair da conta</span></button></div></section>
    <details class="danger-zone"><summary>${mi('trash')}<span>Excluir conta</span></summary>
      <p>Apaga sua conta e os seus formigueiros da nuvem para sempre. Para confirmar, digite <b>${esc(CLOUD.user)}</b>:</p>
      <input id="fConfirm" autocapitalize="none" spellcheck="false">
      <div class="actions"><button class="danger-btn" id="fDelete">${mi('trash')}<span>Excluir minha conta</span></button></div>
    </details></div>`, async () => {
    installQuickTabs('account', 'profile');
    $('fSwitch').onclick = () => openNestedSubmenu(()=>openAccount('login'),openAccountInfo);
    $('fOut').onclick = () => busy($('fOut'), async () => {
      if (S.mode === 'play') saveGame();
      await SLOTS.pushNow();
      CLOUD.signOut(); closeModal(); await afterAccountChange('Você saiu da conta.');
    });
    $('fSaveEmail').onclick = () => busy($('fSaveEmail'), async () => {
      const r = await CLOUD.setEmail($('fEmail').value);
      $('fEmail').value = ''; $('fEmail').placeholder = r.masked ? 'cadastrado: ' + r.masked : 'nenhum e-mail cadastrado';
      formMsg(r.masked ? 'E-mail de recuperação salvo.' : 'E-mail de recuperação removido.', 'good');
    });
    $('fDelete').onclick = () => busy($('fDelete'), async () => {
      const uid = CLOUD.userId;
      await CLOUD.deleteAccount($('fConfirm').value);
      await SLOTS.purgeOwner(uid);
      SLOTS.current = null; S.loaded = false;
      closeModal(); await afterAccountChange('Sua conta e seus formigueiros foram apagados.');
    });
    try { const r = await CLOUD.emailStatus(); if ($('fEmail')) $('fEmail').placeholder = r.masked ? 'cadastrado: ' + r.masked : 'nenhum e-mail cadastrado'; }
    catch (e) { formMsg(e.message); refreshAccountBtn(); }
  });
}

// ---------- fluxo de telas ----------
// ---------- tela de carregamento (formigas andando em roda) ----------
let loadRAF = 0, loadShownAt = 0;
let loadOpen = false;
function showLoading(text = 'Carregando…') {
  const el = $('loading'); el.querySelector('p').textContent = text;
  // Em aba de fundo, este quadro pode chegar só depois do fim: aí o aviso não volta.
  el.hidden = false; loadOpen = true; requestAnimationFrame(() => { if (loadOpen) el.classList.add('on'); });
  loadShownAt = performance.now();
  const cv = el.querySelector('canvas'), dpr = Math.min(devicePixelRatio || 1, 2);
  if (cv.width !== 160 * dpr) { cv.width = cv.height = 160 * dpr; }
  const g = cv.getContext('2d');
  cancelAnimationFrame(loadRAF);
  const loop = () => {
    if (el.hidden) return;
    const t = performance.now() / 1000;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, 160, 160);
    g.strokeStyle = 'rgba(251,245,228,.75)'; g.lineWidth = 3.5; g.setLineDash([3, 10]);
    g.beginPath(); g.arc(80, 80, 46, 0, TAU); g.stroke(); g.setLineDash([]);
    g.shadowColor = 'transparent'; g.shadowBlur = 0;
    for (let k = 0; k < 3; k++) {
      const a = t * 1.4 + k * TAU / 3;
      drawAnt(g, 80 + Math.cos(a) * 46, 80 + Math.sin(a) * 46, a + Math.PI / 2, 3.2, t * 15 + k, true, k === 0 ? 'leaf' : null, 'worker', t + k, { leafCol: '#7f9a52' });
    }
    loadRAF = requestAnimationFrame(loop);
  };
  loop();
}
async function hideLoading(minMs = 350) {
  const wait = minMs - (performance.now() - loadShownAt);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  const el = $('loading'); loadOpen = false; el.classList.remove('on');
  setTimeout(() => { if (!el.classList.contains('on')) { el.hidden = true; cancelAnimationFrame(loadRAF); } }, 320);
}
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const withTimeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);

let menuHideTimer = null;
// Uma entrada de histórico por tela ativa; o menu principal continua permitindo sair normalmente.
const MF_NAV_KEY='mfInternalScreen';
let menuReturnTask=null,historyReturning=false;
function mfHistoryScreen(){return history.state?.[MF_NAV_KEY]||null;}
function mfHistoryState(screen){return {...(history.state&&typeof history.state==='object'?history.state:{}),[MF_NAV_KEY]:screen};}
function mfHistoryEnter(screen){
  try{
    if(mfHistoryScreen()===screen)return;
    if(mfHistoryScreen())history.replaceState(mfHistoryState(screen),'');
    else history.pushState(mfHistoryState(screen),'');
  }catch(e){console.warn('Histórico do jogo:',e);}
}
function mfHistoryLeave(screen){
  if(historyReturning||mfHistoryScreen()!==screen)return;
  try{history.back();}catch(e){console.warn('Histórico do jogo:',e);}
}
// Recarregar uma tela não deve ressuscitar uma partida antiga no histórico.
const navAntes=mfHistoryScreen();
try{if(mfHistoryScreen())history.replaceState(mfHistoryState(null),'');}catch(e){}
window.addEventListener('popstate',async ()=>{
  if(historyReturning)return;
  if(S.naturalizing){MF_NATURALIZAR.cancelar();mfHistoryEnter('play');return;}
  if(S.mode==='play'&&!$('modal').hidden&&$('natBack')){
    if(!returnModalParent())closeModal();
    mfHistoryEnter('play');return;
  }
  // Voltar com a câmera aberta só fecha a câmera; o jogo continua na tela.
  if(S.mode==='play'&&window.MF_MJ?.ativo()){
    historyReturning=true;
    try{MF_MJ.fechar();mfHistoryEnter('play');}finally{historyReturning=false;}
    return;
  }
  if(S.mode==='play'&&window.MF_FOTO?.ativo()){
    historyReturning=true;
    try{MF_FOTO.voltar();mfHistoryEnter('play');}finally{historyReturning=false;}
    return;
  }
  if(S.mode==='play'){
    historyReturning=true;
    try{
      if(S.restoreBusy){mfHistoryEnter('play');toast('Aguarde a conclusão da importação.','',3);return;}
      await goMenu();
      if(S.mode==='play')mfHistoryEnter('play');
    }catch(e){mfHistoryEnter('play');console.warn('Retorno ao menu:',e);}
    finally{historyReturning=false;}
    return;
  }
  if(window.AntNome?.ativo){
    historyReturning=true;
    try{window.AntNome.fechar();}finally{historyReturning=false;}
    return;
  }
  // Avançar no navegador não reabre uma partida já encerrada.
  if(mfHistoryScreen())try{history.replaceState(mfHistoryState(null),'');}catch(e){}
});
// Recarregou a página jogando? Guarda qual formigueiro estava aberto, só nesta aba.
const VOLTA_KEY='mf-volta-formigueiro';
const donoAtual=()=>CLOUD.enabled&&CLOUD.loggedIn&&CLOUD.userId||'convidado';
function marcarVolta(){
  if(S.visita)return;
  try{
    if(S.mode==='play'&&SLOTS.current)sessionStorage.setItem(VOLTA_KEY,JSON.stringify({slot:SLOTS.current,dono:donoAtual()}));
    else sessionStorage.removeItem(VOLTA_KEY);
  }catch(e){}
}
addEventListener('pagehide',marcarVolta);
document.addEventListener('visibilitychange',()=>{if(document.hidden)marcarVolta();});
// A marca vale uma vez: se a abertura falhar ou travar, a próxima carga mostra o menu.
function lerVolta(){
  try{
    const v=JSON.parse(sessionStorage.getItem(VOLTA_KEY));sessionStorage.removeItem(VOLTA_KEY);
    return v&&[1,2,3].includes(v.slot)&&v.dono===donoAtual()?v:null;
  }catch(e){return null;}
}
// Confere a conta sem mostrar nada e reabre o formigueiro. Devolve false quando o menu deve aparecer.
async function voltarAoFormigueiro(v){
  title.stage='abrindo';
  try{
    showLoading('Abrindo '+SLOTS.nameOf(v.slot)+'…');
    // Sem internet, ou com ela lenta, abre a cópia do aparelho.
    if(v.dono!=='convidado')await withTimeout(SLOTS.refresh(),4000);
    if(donoAtual()!==v.dono)throw Error('A conta mudou.');
    const str=await SLOTS.load(v.slot);
    if(donoAtual()!==v.dono||!str||!loadGame(str))throw Error('Formigueiro indisponível.');
    // Reaproveita a entrada do histórico: recarregar várias vezes não acumula "voltar".
    if(navAntes==='play')try{history.replaceState(mfHistoryState('play'),'');}catch(e){}
    title.lastW=SW;title.lastH=SH;paperBackground();
    resumeColony();hideLoading();
    return true;
  }catch(e){
    console.warn('Volta ao formigueiro:',e);
    SLOTS.current=null;S.loaded=false;S.mode='menu';resetColony();hideLoading(0);
    return false;
  }
}
function goMenu(){
  if(S.visita){VISITA.sair();return Promise.resolve();}
  if(S.naturalizing)MF_NATURALIZAR.cancelar();
  if(menuReturnTask)return menuReturnTask;
  if(S.restoreBusy){toast('Aguarde a conclusão da importação.','',3);return Promise.resolve();}
  menuReturnTask=goMenuInternal().finally(()=>{menuReturnTask=null;});
  return menuReturnTask;
}
async function goMenuInternal() {
  try{window.MF_FOTO?.encerrar();window.MF_MJ?.fechar();}catch(e){console.warn('Câmera:',e);}
  COLONY_CARE.stopClean(false);
  closeHudStat(false);clearEventFocus();S.handPulse=null;resetHandTaps();
  if (S.mode === 'play') {
    closeQuickMenu();
    if(typeof COLONY_FIELDWORK!=='undefined'&&COLONY_FIELDWORK.isActive())COLONY_FIELDWORK.endMode?.();
    if(typeof PASTIMES!=='undefined')PASTIMES.close();
    visitAway=null;
    showLoading('Salvando seu formigueiro…');
    saveGame();
    try{await SLOTS.flushLocal();}catch(e){await hideLoading(0);toast(e.message,'alert',8);return;}
    await withTimeout(SLOTS.pushNow().catch(()=>{}), 5000);
    await hideLoading(450);
    toast(CLOUD.enabled && CLOUD.loggedIn && SLOTS.status === 'offline' ? 'Salvo neste aparelho. A sincronização volta com a conexão.' : 'Progresso salvo.', 'good');
  }
  // Fecha a interface somente após o salvamento, sem acionar retornos de submenus.
  stopMenuMotion($('sheet'));
  clearTimeout(modalCloseTimer);modalCloseTimer=null;releaseBackupNames();modalParent=null;pendingModalParent=null;
  $('modal').hidden=true;$('modal').classList.remove('cozy-opening','cozy-closing');$('sheet').inert=false;S.modalPaused=false;
  clearTimeout(menuHideTimer);
  setTempoMenu(false);
  clearAchievementToasts();
  S.mode = 'menu'; S.paused = false;
  if(typeof MF_AUSENCIA!=='undefined')MF_AUSENCIA.reset();
  document.body.classList.remove('observation-active'); $('hud').hidden = true; $('menu').hidden = false;
  hideInspect();
  titleReturn();
  cam.tx = null;
  marcarVolta();
  mfHistoryLeave('play');
}
function enterPlay() {
  if(!S.visita)mfHistoryEnter('play');
  S.mode = 'play'; $('hud').hidden = false;
  S.paused=false;S.modalPaused=false;setPlaySpeed(1);last=performance.now();
  resetZoom();syncPauseButton();
  syncObservationUI();
  MENU.hide();
  titleExit();
  clearTimeout(menuHideTimer); menuHideTimer = setTimeout(() => { if (S.mode === 'play') $('menu').hidden = true; }, 700);
  selectTool('hand'); refreshAccountBtn(); closeQuickMenu();
  resetEventMarkers();S.invalidToolTap = null; updateToolCharges();
  updateGoals();
}
function startColony(kind) {
  if(typeof MF_AUSENCIA!=='undefined')MF_AUSENCIA.reset();
  ensureGameArt();
  newGame(kind);
  visitAway=null;colony.visitSummary=[];
  S.loaded = true;
  enterPlay();
  if (kind === 'found') {
    cam.x = (GW / 2) * CS; cam.y = (SURF + 2) * CS; cam.z = 1.5; clampCam();
    toast('Uma içá acaba de pousar depois da revoada…', '', 5);
  } else toast(`<b>${esc(SLOTS.nameOf())}</b> está pronto. Desenhe túneis com <b>Cavar</b> e pinte câmaras!`, 'good', 6);
  saveGame();
}
function resumeColony() {
  S.loaded = true;
  enterPlay();
  if(offlineSummary){const q=offlineSummary;offlineSummary=null;toast(`Durante sua ausência: ${q.attacks} ataques e ${q.losses} baixas. Consulte o relatório.`,'alert',8);saveGame();}
  toast(`<b>${esc(SLOTS.nameOf())}</b> · dia ${Math.floor(colony.time / DAY) + 1}, ${ants.length} formigas`, 'good', 4);
}
// salva logo depois de cada ação do jogador
let saveSoonT = null;
let pendingAutoSave=false;
function queueAutoSave(){if(pendingAutoSave)return;pendingAutoSave=true;const slot=SLOTS.current;const run=()=>{pendingAutoSave=false;if(S.mode==='play'&&SLOTS.current===slot&&!document.hidden)saveGame();};if(typeof requestIdleCallback==='function')requestIdleCallback(run,{timeout:1500});else setTimeout(run,0);}
function saveSoon() { clearTimeout(saveSoonT); saveSoonT = setTimeout(saveGame, 600); }

canvas.addEventListener('click', e => { if(S.mode==='menu')titleTap(e.clientX,e.clientY); });
$('menu').addEventListener('click', e => { if (S.mode==='menu'&&!e.target.closest('#mainMenu')) titleTap(e.clientX, e.clientY); });

// rainha pousando (fundação)
function updateLanding(dt) {
  const q = queen; if (!q || q.state !== 'landing') return;
  q.wings = true;
  const dx = q.landX - q.x, dy = q.landY - q.y, d = Math.hypot(dx, dy);
  if (d < 2) {
    q.x = q.landX; q.y = q.landY; q.state = 'shed'; q.t = 1.2; q.wp = false;
  } else {
    const v = Math.min(d, 120 * dt);
    q.x += dx / d * v; q.y += dy / d * v + Math.sin(S.t * 6) * 0.6;
    q.h = Math.atan2(dy, dx) * 0.4;
  }
  return true;
}

// ---------- laço principal ----------
let last = performance.now();
const perfWindow={start:0,frames:0,sim:0,render:0,max:0,steps:0};let perfLast=null;
function samplePerformance(now,sim,render,steps,elapsed){if(!perfWindow.start)perfWindow.start=now;perfWindow.frames++;perfWindow.sim+=sim;perfWindow.render+=render;perfWindow.steps+=steps;perfWindow.max=Math.max(perfWindow.max,elapsed*1000);const sec=(now-perfWindow.start)/1000;if(sec>=2){perfLast={fps:Math.round(perfWindow.frames/sec),simMs:+(perfWindow.sim/perfWindow.frames).toFixed(1),renderMs:+(perfWindow.render/perfWindow.frames).toFixed(1),maxFrameMs:Math.round(perfWindow.max),simSteps:Math.round(perfWindow.steps/sec),ants:ants.length,brood:brood.length,dpr:DPR};Object.assign(perfWindow,{start:now,frames:0,sim:0,render:0,max:0,steps:0});}}
window.MFPerformance=()=>perfLast?{...perfLast}:null;
let simAccumulator=0,simOwner=null,simSpeed=0,simQuantum=0;
function simulationBudget(dt,pop,speed){
  speed=[1,2,4].includes(speed)?speed:1;
  // Aceleração usa passos um pouco maiores, mas nunca acima de 1/30 s.
  // Assim a baixa taxa de quadros não prende o calendário em uma estação.
  const quantum=speed===4?1/30:speed===2?(pop>=1000?1/30:1/40):pop>=1000?1/30:pop>=500?1/40:1/60;
  if(simOwner!==colony||simSpeed!==speed){simAccumulator=0;simOwner=colony;}
  simSpeed=speed;simQuantum=quantum;
  // Uma pausa longa no desenho não pode virar uma corrida no quadro seguinte.
  // Até 1/15 s de atraso, preservando o resto fracionário nas cadências normais.
  const maxSteps=Math.ceil(speed/(15*quantum));
  simAccumulator=Math.min(maxSteps*quantum,simAccumulator+Math.max(0,dt)*speed);
  const steps=Math.min(maxSteps,Math.floor((simAccumulator+1e-9)/quantum));
  // O acumulador é debitado apenas pelos passos realmente executados.
  return {steps,dt:quantum};
}
// Ajuste de resolução somente quando a queda de quadros é sustentada.
let renderSlow=0,renderFast=0,renderQualityAt=0;
function updateRenderBudget(dt,now){
  if(document.hidden||S.mode!=='play'||S.restoreBusy||dt<=0){renderSlow=0;renderFast=0;return;}
  // Quadros muito lentos também são pressão real; limitar o peso de um único pico, não ignorá-lo.
  dt=Math.min(dt,.15);
  if(qualityMode()!=='auto'&&qualityMode()!=='eco'){renderSlow=renderFast=0;return;}
  if(dt>.032){renderSlow+=dt;renderFast=0;}
  else if(dt<.022){renderFast+=dt;renderSlow=Math.max(0,renderSlow-dt*2);}
  else{renderSlow=Math.max(0,renderSlow-dt*.5);renderFast=0;}
  if(now<renderQualityAt)return;
  // Em aparelhos lentos a resolução pode cair um pouco abaixo de 1 (imagem levemente "pixelada"),
  // sem tirar nada da tela. Cada troca de resolução refaz texturas (um soluço), então as trocas são
  // raras e não oscilam: um nível que já se mostrou lento não volta nesta sessão.
  // Piso de 0,5: a imagem fica mais suave (levemente borrada, ampliada com filtro), mas todos os
  // elementos continuam lá, porque o nível de detalhe do desenho não depende desta resolução.
  if(renderSlow>4&&DPR>.5){
    S.dprTooSlow=Math.min(S.dprTooSlow||9,DPR);
    S.renderDprCap=Math.max(.5,+(DPR-(DPR>1?.25:.125)).toFixed(3));renderSlow=renderFast=0;renderQualityAt=now+15000;resize();
  }else if(renderFast>30&&S.renderDprCap&&S.renderDprCap<Math.min(2,devicePixelRatio||1)){
    const next=Math.min(2,devicePixelRatio||1,S.renderDprCap+.25);
    if(S.dprTooSlow&&next>=S.dprTooSlow-.01){renderFast=0;renderQualityAt=now+30000;return;}
    S.renderDprCap=next;renderSlow=renderFast=0;renderQualityAt=now+15000;resize();
  }
}
let lastFrameErrorAt=-Infinity;
const frameErrorCounts=new Map();
// A abertura mantém todas as formigas; em telas de toque, evita redesenhá-las a 60/120 Hz.
const menuTouchDisplay=matchMedia('(pointer: coarse)').matches;
let menuSlowUntil=0;
function frame(now){
  if(S.mode==='menu'&&(menuTouchDisplay||now<menuSlowUntil)&&now-last<31){requestAnimationFrame(frame);return;}
  const menuStart=S.mode==='menu'?performance.now():null;
  antSpriteBudget=ANT_SPRITE_BUDGET;antQuickBudget=ANT_QUICK_BUDGET;
  try{runFrame(now);}catch(error){
    const wasCare=typeof COLONY_CARE!=='undefined'&&COLONY_CARE.isCleaning();
    if(wasCare){COLONY_CARE.recoverCare(error);try{if(typeof ctx.reset==='function')ctx.reset();else{ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';}}catch{}}
    else{
      // Cada erro diferente é registrado na primeira vez e depois a cada 100 repetições,
      // para que uma falha recorrente não fique escondida pela recuperação do quadro.
      const key=String(error&&error.message||error).slice(0,160),n=(frameErrorCounts.get(key)||0)+1;frameErrorCounts.set(key,n);
      if(n===1||n%100===0){lastFrameErrorAt=now;console.error('[Meu Formigueiro] Quadro interrompido'+(n>1?' ('+n+'x)':'')+':',error);}
    }
    last=now;
  }finally{
    if(menuStart!==null&&performance.now()-menuStart>12)menuSlowUntil=now+5000;
    requestAnimationFrame(frame);
  }
}
function tickAutoSave(dt){
  S.saveT-=dt;
  if(S.saveT<=0){queueAutoSave();S.saveT=10;}
}
function runFrame(now) {
  const elapsed=Math.max(0,(now-last)/1000);
  const dtR = Math.min(0.05, elapsed); last = now;
  if(!S.timelapse)updateRenderBudget(elapsed,now);
  if(S.naturalizing){
    simAccumulator=0;
    if(!document.hidden){MF_NATURALIZAR.quadro(Math.min(.25,elapsed));render(0);}
    return;
  }
  // Relógio visual: com o jogo pausado (pausa, câmera, menus) o mundo congela de verdade —
  // plantas, nuvens, chuva, água e brilhos. Os cuidados que pausam mas animam continuam vivos.
  const visualVivo=S.mode!=='play'||!S.paused||(typeof COLONY_CARE!=='undefined'&&COLONY_CARE.isCleaning())||(typeof COLONY_FIELDWORK!=='undefined'&&COLONY_FIELDWORK.isTracing())||(typeof PASTIMES!=='undefined'&&PASTIMES.isGardenCut?.());
  const dtV=visualVivo&&!S.timelapse?dtR:0;
  S.t += dtV;
  if (S.mode === 'menu') {
    simAccumulator=0;updateTitle(dtR); drawTitleScreen();
  } else {
    const simStart=performance.now();let measuredSteps=0;
    const catchingUp=typeof MF_AUSENCIA!=='undefined'&&MF_AUSENCIA.ativo();
    if(typeof MF_AUSENCIA!=='undefined')MF_AUSENCIA.quadro();
    const catchupFrame=catchingUp||(typeof MF_AUSENCIA!=='undefined'&&MF_AUSENCIA.ativo());
    // Mostre o mapa uma vez ao abrir o resumo. Enquanto o cálculo avança,
    // só o painel muda. O último quadro da atualização não conta como tempo ao vivo.
    if(catchingUp&&S.timelapse){
      simAccumulator=0;
      if(S.absenceRedraw){S.absenceRedraw=false;clampCam();render(0);}
      tickAutoSave(dtR);
      return;
    }
    if (!catchupFrame&&!S.paused&&!document.hidden&&!S.restoreBusy) {
      const budget=simulationBudget(elapsed,ants.length,S.speed),steps=budget.steps,dtSim=budget.dt;
      // Nunca tente recuperar toda a dívida de tempo em um único quadro pesado.
      // Ao menos um passo é permitido; os restantes cedem tempo à pintura e aos toques.
      const simDeadline=simStart+(pinchDirty||S.zoomTarget||now<zoomUntil?4:8);
      for (let k = 0; k < steps; k++) {
        if(k>0&&performance.now()>=simDeadline)break;
        simAccumulator=Math.max(0,simAccumulator-dtSim);measuredSteps++;
        if (queen && queen.state === 'landing') { updateLanding(dtSim); colony.time += dtSim; }
        else if (queen && queen.state === 'shed') {
          queen.t -= dtSim;
          if (queen.t <= 0) { queen.wings = false; queen.state = 'start'; for (let j = 0; j < 2; j++) addFx('feather', queen.x + rr(-6, 6), queen.y - 8); toast('A rainha soltou as asas e começou a cavar.', '', 5); }
        } else simStep(dtSim);
      }
    }else simAccumulator=0;
    const simMs=performance.now()-simStart,renderStart=performance.now();
    // Custo da simulação por formiga neste aparelho → teto de população que ele roda com folga.
    if(measuredSteps>0&&ants.length>150&&!S.paused){const msJogo=simMs/(measuredSteps*Math.max(1e-3,simQuantum||1/60)),c=msJogo/ants.length;
      // Ignora quadros atípicos (montagem de mapas, carregamento) e só decide após uma amostra boa.
      if(Number.isFinite(c)&&c>0&&(simMs<40||colony.observationMode===true)){
        // O modo observação precisa aprender também com os quadros lentos; não com o timelapse.
        if(!S.custoFormiga){(S.custoAmostra||(S.custoAmostra=[])).push(c);if(S.custoAmostra.length>=60){const o=S.custoAmostra.sort((x,y)=>x-y);S.custoFormiga=o[Math.floor(o.length*.4)];S.custoAmostra=null;}}
        else S.custoFormiga=S.custoFormiga*.985+Math.min(c,S.custoFormiga*2.5)*.015;
        if(S.custoFormiga){const obs=colony.observationMode===true;S.tetoFormigas=Math.round(clamp((obs?240:300)/S.custoFormiga,obs?OBS_POP_MIN:1000,obs?OBS_POP_MAX:4000)/50)*50;}}}
    if(COLONY_CARE.cleanCamera(dtR)||typeof COLONY_FIELDWORK!=='undefined'&&COLONY_FIELDWORK.camera(dtR)){}else {updateZoom(dtR);
    if(S.waterFollow&&(!ants.includes(S.waterFollow)||!S.waterFollow.waterTrip)){S.waterFollow=null;S.eventCamera=null;}
    if (S.follow && (ants.includes(S.follow)||reproductives.includes(S.follow))) { cam.x = lerp(cam.x, S.follow.x, 0.08); cam.y = lerp(cam.y, S.follow.y, 0.08); clampCam(); }
    else if(S.waterFollow&&ants.includes(S.waterFollow)&&S.waterFollow.waterTrip){const a=S.waterFollow;cam.x=lerp(cam.x,a.x,.09);cam.y=lerp(cam.y,a.y,.09);cam.z=lerp(cam.z,S.eventCamera?.z||cam.z,1-Math.exp(-dtR*6));clampCam();}
    else if (queen && (queen.state === 'landing' || queen.state === 'shed')) { cam.x = lerp(cam.x, queen.x, 0.05); cam.y = lerp(cam.y, Math.max(queen.y, (SURF - 6) * CS), 0.05); clampCam(); }
    else if(S.eventCamera){
      const p=S.eventCamera,live=S.eventFocus&&eventMarkerFor(S.eventFocus.item);
      if(live){p.x=live.x;p.y=live.y;}
      const camRate=p.rate||7;
      if(p.z){cam.z=lerp(cam.z,p.z,1-Math.exp(-dtR*camRate));clampCam();}
      const hw=SW/2/scale(),hh=SH/2/scale();const tx=S.visorRect?p.x:clamp(p.x,VIEW_LEFT+hw,VIEW_RIGHT-hw),ty=S.visorRect?p.y:clamp(p.y,SKY_TOP+hh,VIEW_BOTTOM-hh);
      const k=matchMedia('(prefers-reduced-motion: reduce)').matches?1:1-Math.exp(-dtR*camRate);
      cam.x=lerp(cam.x,tx,k);cam.y=lerp(cam.y,ty,k);clampCam();
      if(Math.hypot(cam.x-tx,cam.y-ty)<1&&(!p.z||Math.abs(cam.z-p.z)<.015))S.eventCamera=null;
    }
    }
    // Também aplica limites após rotação, redimensionamento e toda transição de câmera.
    clampCam();
    render(dtV);COLONY_CARE.drawClean(dtR);if(typeof COLONY_FIELDWORK!=='undefined')COLONY_FIELDWORK.drawSpotlight();if(!document.hidden&&!S.paused&&!S.restoreBusy)samplePerformance(now,simMs,performance.now()-renderStart,measuredSteps,elapsed);else Object.assign(perfWindow,{start:0,frames:0,sim:0,render:0,max:0,steps:0});
    // Não deixe a animação do menu reaparecer depois da atualização.
    if(S.timelapse){title.exitT=0;title.ants.length=0;}
    else if (title.exitT > 0 || title.ants.length) { updateTitle(dtR); drawTitleExit(); }
    if(now>=(S.toolChargeAt||0)){updateToolCharges();S.toolChargeAt=now+100;}
    S.hudT -= dtR; if (!S.restoreBusy && S.hudT <= 0) { updateHUD(); S.hudT = 0.25; }
    tickAutoSave(dtR);
  }
  if (SND.ctx) audioAmbient(dayFactor(), colony.rain || 0, clamp((cam.y - SURF * CS) / 300, 0, 1), colony.windPow || 0, S.mode === 'play' && !S.fotoSilencio);
}
document.addEventListener('visibilitychange', () => {
  last=performance.now();simAccumulator=0;
  if(S.mode!=='play'||S.naturalizing||S.visita)return;
  if(document.hidden){
    if(typeof MF_AUSENCIA!=='undefined')MF_AUSENCIA.escondeu();
    visitAway=visitAway||populationSnapshot();saveGame();SLOTS.emergencyLocal();SLOTS.pushNow(true).catch(()=>{});
  }else{
    const recuperando=typeof MF_AUSENCIA!=='undefined'&&MF_AUSENCIA.voltou(visitAway);
    if(recuperando){visitAway=null;saveSoon();}
    else if(visitAway){finishVisit(visitAway);refreshHudStat();saveSoon();}
  }
});
addEventListener('pagehide',()=>{if(S.visita)return;if(S.mode==='play'&&!S.naturalizing){
  if(typeof MF_AUSENCIA!=='undefined')MF_AUSENCIA.escondeu();
  visitAway=visitAway||populationSnapshot();saveGame();
}SLOTS.emergencyLocal();SLOTS.pushNow(true).catch(()=>{});});
addEventListener('pageshow',e=>{if(e.persisted&&!S.visita&&S.mode==='play'&&!document.hidden&&!S.naturalizing){
  const recuperando=typeof MF_AUSENCIA!=='undefined'&&MF_AUSENCIA.voltou(visitAway);
  if(recuperando){visitAway=null;saveSoon();}
  else if(visitAway){finishVisit(visitAway);refreshHudStat();saveSoon();}
}});

// ---------- partida ----------
// Caixas que mudam de altura (troca de ferramenta, submenus, inspeção) crescem/encolhem suavemente.
// Só para caixas que ainda não tinham animação própria de tamanho.
function suavizarAltura(el){
  if(!el||el.__suave||typeof ResizeObserver!=='function'||!el.animate)return;el.__suave=true;
  let prev=0,anim=null;
  const reduz=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animar=(from,to)=>{
    const ov=el.style.overflow;el.style.overflow='hidden';
    anim=el.animate([{height:from+'px'},{height:to+'px'}],{duration:Math.min(360,170+Math.abs(to-from)*.9),easing:'cubic-bezier(.22,.72,.25,1)'});
    const fim=()=>{if(!anim)return;anim=null;el.style.overflow=ov;const h=el.offsetHeight;if(h&&Math.abs(h-prev)>2&&!reduz()){const p=prev;prev=h;animar(p,h);}else prev=h;};
    anim.onfinish=fim;anim.oncancel=fim;
  };
  new ResizeObserver(()=>{
    if(anim)return; // muda durante a animação: retomada no fim, a partir da altura atual
    const h=el.offsetHeight;
    if(!prev||!h||el.hidden||reduz()||Math.abs(h-prev)<2){prev=h;return;}
    const from=prev;prev=h;animar(from,h);
  }).observe(el);
}
window.suavizarAltura=suavizarAltura;
function boot() {
  resize(); loadPrefs(); initArt(); buildHUD();
  for(const id of ['toolOpts','inspect'])suavizarAltura(document.getElementById(id));
  resetColony();
  MENU.init();
  SLOTS.onStatus(refreshAccountBtn);
  const rodar = () => requestAnimationFrame(t => { last = t; frame(t); });
  const go = () => { titleInit(); rodar(); };
  // A fonte do título formado pelas formigas é a mesma em qualquer aparelho (incluída no projeto).
  const titleFont=document.fonts?.load?Promise.race([document.fonts.load('400 100px "Archivo Black"','Meu, Formigueiro').catch(()=>{}),new Promise(r=>setTimeout(r,1800))]):Promise.resolve();
  const abrirMenu=()=>{SLOTS.acordar();return Promise.all([SLOTS.ready,document.fonts?.ready||Promise.resolve(),titleFont]).then(go);};
  if(VISITA.convidado){VISITA.comecar().then(ok=>ok?rodar():abrirMenu());return;}
  const volta=lerVolta();
  if(volta)SLOTS.ready.then(()=>voltarAoFormigueiro(volta)).then(ok=>ok?rodar():abrirMenu());
  else abrirMenu();
}
boot();
