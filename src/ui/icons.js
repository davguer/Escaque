// Line icons (24px grid, currentColor) and classification glyphs.
const S = (body, extra = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`

export const ICONS = {
  expand: S('<path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/>'),
  shrink: S('<path d="M9 4v5H4"/><path d="M15 4v5h5"/><path d="M9 20v-5H4"/><path d="M15 20v-5h5"/>'),
  home: S('<path d="M4 11.5 12 5l8 6.5"/><path d="M6 10v9h12v-9"/><path d="M10 19v-5h4v5"/>'),
  play: S('<path d="M9 4h6l-1 3h-4z"/><path d="M8.5 7h7"/><path d="M10 7c-.5 3.5-2 6-3 8h10c-1-2-2.5-4.5-3-8"/><path d="M5.5 15h13l-1 4h-11z"/>'),
  puzzle: S('<path d="M12 3 4 7v6c0 4 3.5 6.8 8 8 4.5-1.2 8-4 8-8V7z"/><path d="m9 12 2 2 4-4"/>'),
  lessons: S('<path d="M4 5.5C7 4.5 9.5 4.7 12 6.5c2.5-1.8 5-2 8-1v13c-3-1-5.5-.8-8 1-2.5-1.8-5-2-8-1z"/><path d="M12 6.5v13"/>'),
  openings: S('<path d="M5 20V9"/><path d="M5 9c0-3 3-5 7-5"/><path d="M12 4v16"/><path d="M12 9c3 0 7 1 7 5v6"/><circle cx="5" cy="20" r="1"/><circle cx="12" cy="20" r="1"/><circle cx="19" cy="20" r="1"/>'),
  analysis: S('<circle cx="11" cy="11" r="6"/><path d="m20 20-4.2-4.2"/><path d="M8.5 12.5 10.5 10l1.5 1.5L14 9"/>'),
  profile: S('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>'),
  settings: S('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>'),
  coach: S('<path d="M4 18V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8z"/><path d="M8 9h8M8 12h5"/>'),
  flip: S('<path d="M7 4v14"/><path d="m4 15 3 3 3-3"/><path d="M17 20V6"/><path d="m14 9 3-3 3 3"/>'),
  first: S('<path d="M6 5v14"/><path d="m18 6-7 6 7 6z"/>'),
  prev: S('<path d="m15 6-6 6 6 6"/>'),
  next: S('<path d="m9 6 6 6-6 6"/>'),
  last: S('<path d="M18 5v14"/><path d="m6 6 7 6-7 6z"/>'),
  hint: S('<path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
  undo: S('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
  flag: S('<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>'),
  handshake: S('<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.9-3.9a2 2 0 0 0-2.8 0l-.9.9a1.4 1.4 0 0 1-2-2l2.8-2.8a3 3 0 0 1 3.7-.4l.5.3a2 2 0 0 0 1.5.2L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/>'),
  plus: S('<path d="M12 5v14M5 12h14"/>'),
  close: S('<path d="M6 6l12 12M18 6 6 18"/>'),
  sound: S('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>'),
  mute: S('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>'),
  sun: S('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: S('<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>'),
  retry: S('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
  eye: S('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: S('<path d="M17.9 17.9A10 10 0 0 1 12 19c-6.5 0-10-7-10-7a18 18 0 0 1 5.1-5.9"/><path d="M9.9 4.2A9 9 0 0 1 12 4c6.5 0 10 7 10 7a18 18 0 0 1-2.2 3.2"/><path d="M14.1 14.1a3 3 0 1 1-4.2-4.2"/><path d="M2 2l20 20"/>'),
  download: S('<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>'),
  copy: S('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>'),
  send: S('<path d="m4 12 16-8-6 16-2.5-6.5z"/><path d="M11.5 13.5 20 4"/>'),
  stop: S('<rect x="6" y="6" width="12" height="12" rx="2"/>'),
  sparkle: S('<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="M12 8.5 13.2 11 16 12l-2.8 1-1.2 2.5L10.8 13 8 12l2.8-1z"/>'),
  target: S('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>'),
  clock: S('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 2h6"/>'),
  fire: S('<path d="M12 21c-4 0-7-2.7-7-6.5 0-3.4 2.4-5.5 4-7.5.5 2 1.5 3 3 3.5-.5-3 .5-5.5 3-7.5.5 3 5 5.5 5 11 0 4-3 7-8 7z"/>'),
  check: S('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  x: S('<path d="m6 6 12 12M18 6 6 18"/>'),
  book: S('<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>'),
  trophy: S('<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4M8.5 20h7M9.5 17h5"/>'),
  chart: S('<path d="M4 20V4"/><path d="M4 20h16"/><path d="m7 15 4-5 3 3 5-6"/>'),
  repeat: S('<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="m7 22-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>'),
  lock: S('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  edit: S('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
  trash: S('<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>'),
  upload: S('<path d="M12 20V9"/><path d="m7 14 5-5 5 5"/><path d="M5 4h14"/>'),
  info: S('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
  bolt: S('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
  threat: S('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>'),
}

/** Escaque brand mark: a heraldic shield "escaqueado" (checkered). */
export const BRAND = `<svg class="brand-mark" viewBox="0 0 34 34" aria-hidden="true">
<defs><clipPath id="shield"><path d="M4 4h26v12c0 8-6 13-13 15C10 29 4 24 4 16z"/></clipPath></defs>
<g clip-path="url(#shield)">
<rect x="0" y="0" width="34" height="34" fill="var(--accent)"/>
<g fill="var(--fg)">
<rect x="4" y="4" width="6.5" height="6.5"/><rect x="17" y="4" width="6.5" height="6.5"/>
<rect x="10.5" y="10.5" width="6.5" height="6.5"/><rect x="23.5" y="10.5" width="6.5" height="6.5"/>
<rect x="4" y="17" width="6.5" height="6.5"/><rect x="17" y="17" width="6.5" height="6.5"/>
<rect x="10.5" y="23.5" width="6.5" height="6.5"/><rect x="23.5" y="23.5" width="6.5" height="6.5"/>
</g></g>
<path d="M4 4h26v12c0 8-6 13-13 15C10 29 4 24 4 16z" fill="none" stroke="var(--fg)" stroke-width="1.6"/>
</svg>`

// Classification glyphs drawn on coloured discs.
const G = (b) => `<svg viewBox="0 0 20 20" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${b}</svg>`
const T = (t, size = 11) => `<svg viewBox="0 0 20 20" aria-hidden="true"><text x="10" y="14.4" text-anchor="middle" font-family="Atkinson Hyperlegible, Arial, sans-serif" font-weight="800" font-size="${size}" fill="#fff">${t}</text></svg>`
export const CLS_GLYPH = {
  brilliant: T('!!', 10.5),
  great: T('!', 13),
  best: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3.2l2 4.3 4.7.6-3.4 3.2.9 4.6L10 13.6l-4.2 2.3.9-4.6-3.4-3.2 4.7-.6z" fill="#fff"/></svg>`,
  excellent: G('<path d="M6.5 9.5v6"/><path d="M6.5 10 9 4.5c1.2 0 2 .8 2 2V8.5h3.4c1 0 1.6.8 1.4 1.8l-.9 4.2c-.2.8-.8 1.3-1.6 1.3H6.5"/>'),
  good: G('<path d="m5.5 10.5 3 3 6-7"/>'),
  book: G('<path d="M4.5 5.5c2-.6 3.8-.4 5.5.9 1.7-1.3 3.5-1.5 5.5-.9v9.2c-2-.6-3.8-.4-5.5.9-1.7-1.3-3.5-1.5-5.5-.9z"/><path d="M10 6.4v9.2"/>'),
  forced: G('<path d="M4.5 10h10"/><path d="m11 6 4 4-4 4"/>'),
  inaccuracy: T('?!', 10.5),
  mistake: T('?', 13),
  miss: G('<path d="m6 6 8 8M14 6l-8 8"/>'),
  blunder: T('??', 10.5),
}

export function icon(name) {
  return ICONS[name] || ''
}
