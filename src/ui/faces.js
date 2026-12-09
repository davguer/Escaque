// Original, flat portrait avatars for the bots (no external art). Each bot has a small
// "face" spec; the SVG fills the rounded-square avatar box (which clips it).

const INK = '#1d1b1a'

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v * f)))
  const r = ch((n >> 16) & 255)
  const g = ch((n >> 8) & 255)
  const b = ch(n & 255)
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)
}

// hair drawn behind the head (long styles) and in front (fringe / top)
const HAIR_BACK = {
  long: (c) => `<path d="M12.5 21c0-8 5-13.5 11.5-13.5S35.5 13 35.5 21v15h-23z" fill="${c}"/>`,
  bob: (c) => `<path d="M13 21c0-7.5 5-12.5 11-12.5S35 13.5 35 21v8.5c0 1.5-1.2 2-2.5 2h-17c-1.3 0-2.5-.5-2.5-2z" fill="${c}"/>`,
  ponytail: (c) => `<path d="M33 14c5 1 6.5 6 5 12-.6 2.4-2.6 2.6-3 .4-.6-3.6-1-7-2-9z" fill="${c}"/>`,
}
const HAIR_FRONT = {
  short: (c) => `<path d="M13.8 20.5c-.6-7.4 4.4-12.2 10.2-12.2 6 0 10.8 4.6 10.2 12.2-1.4-3.6-3.6-5.6-6.6-6.4-3.2 2-8.4 2.8-13.8 6.4z" fill="${c}"/>`,
  spiky: (c) => `<path d="M13.6 20.2 12.8 13l3.2 1.8L16.4 9l3.4 3 1.6-5 2.8 4.2L27 6.6l1.4 4.8 3.6-2.6-.2 5.2 3.6-1-1.6 7.2c-2.8-3.6-6.4-5-10.2-5s-7.6 1.6-10 5z" fill="${c}"/>`,
  long: (c) => `<path d="M13.6 21.5c-.4-8 4.6-12.8 10.4-12.8s10.8 4.8 10.4 12.8c-2-4.6-5.2-7.4-10.4-8-5.2.6-8.4 3.4-10.4 8z" fill="${c}"/>`,
  bob: (c) => `<path d="M13.4 21c-.2-7.6 4.6-12.2 10.6-12.2S34.8 13.4 34.6 21c-3.6-1.2-6.8-3.6-8.6-6.8-2.2 3.2-6.6 5.6-12.6 6.8z" fill="${c}"/>`,
  bun: (c) => `<circle cx="24" cy="7.6" r="4.4" fill="${c}"/><path d="M13.8 20.5c-.6-7.4 4.4-12.2 10.2-12.2 6 0 10.8 4.6 10.2 12.2-2.4-4-5.8-6-10.2-6.2-4.4.2-7.8 2.2-10.2 6.2z" fill="${c}"/>`,
  ponytail: (c) => `<path d="M13.8 20.5c-.6-7.4 4.4-12.2 10.2-12.2 6 0 10.8 4.6 10.2 12.2-2.6-4.4-6.2-6.6-10.6-6.6-4 0-7.4 2.2-9.8 6.6z" fill="${c}"/>`,
  curly: (c) =>
    `<g fill="${c}">${[
      [14.5, 15.5, 3.6],
      [17.5, 11, 3.8],
      [22, 8.6, 4],
      [26.8, 8.8, 4],
      [31, 11.4, 3.8],
      [33.6, 15.8, 3.6],
      [12.8, 20, 2.8],
      [35.2, 20, 2.8],
    ]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`)
      .join('')}</g>`,
  mohawk: (c) => `<path d="M21.6 12.5 22.4 4l1.6 2.6L25.6 4l.8 8.5c-.8.4-1.6.6-2.4.6s-1.6-.2-2.4-.6z" fill="${c}"/>`,
  side: (c) => `<path d="M13.6 22c-.8-3 .2-5.8 2.2-7.4.6 2.6 1 4.8.6 7.4zm20.8 0c.8-3-.2-5.8-2.2-7.4-.6 2.6-1 4.8-.6 7.4z" fill="${c}"/>`,
  bald: () => '',
}

const ACC = {
  glasses: () =>
    `<g fill="none" stroke="${INK}" stroke-width="1.1"><circle cx="20.2" cy="21.4" r="2.9"/><circle cx="27.8" cy="21.4" r="2.9"/><path d="M23.1 21.2h1.8"/></g>`,
  cap: (c) => `<path d="M13.4 17.4c.4-6 4.8-9.8 10.6-9.8s10.2 3.8 10.6 9.8z" fill="${c}"/><path d="M24 17.2h13.4c.8 0 .8 1.6 0 1.6H24z" fill="${shade(c, 0.75)}"/><circle cx="24" cy="7.8" r="1.2" fill="${shade(c, 0.75)}"/>`,
  beret: (c) => `<path d="M12.6 14.6c1.6-5.4 7-7.8 12.6-7.4 5.4.4 9.6 2.8 10.4 6.6-6.4.6-15.2 1-23 .8z" fill="${c}"/><path d="M24.6 7.2l.4-2.2 1 2.2z" fill="${c}"/>`,
  headband: (c) => `<path d="M14 15.6c3-2.6 6.4-3.8 10-3.8s7 1.2 10 3.8l-.6 2.2c-2.8-2.2-6-3.2-9.4-3.2s-6.6 1-9.4 3.2z" fill="${c}"/>`,
  beard: (c) => `<path d="M15.2 23c.6 5.6 4.2 8.8 8.8 8.8s8.2-3.2 8.8-8.8c-1.6 1.6-3 2.2-4.6 2.2H19.8c-1.6 0-3-.6-4.6-2.2z" fill="${c}"/>`,
  earrings: () => `<circle cx="13.9" cy="24.4" r="1.1" fill="#e2b33f"/><circle cx="34.1" cy="24.4" r="1.1" fill="#e2b33f"/>`,
  visor: () => `<rect x="15" y="18.6" width="18" height="5.6" rx="2.8" fill="${INK}"/><rect x="16.4" y="19.8" width="15.2" height="1.4" rx=".7" fill="#7fd6ff" opacity=".85"/>`,
}

function robot(f) {
  const body = f.shirt || '#5a6470'
  return `
  <path d="M5 48c1.6-9 9-13.4 19-13.4S41.4 39 43 48z" fill="${body}"/>
  <rect x="21" y="29" width="6" height="6" fill="${shade(body, 0.7)}"/>
  <line x1="24" y1="9.4" x2="24" y2="4.8" stroke="${INK}" stroke-width="1.4"/>
  <circle cx="24" cy="4.2" r="1.8" fill="#ff5c5c"/>
  <rect x="12.6" y="9.4" width="22.8" height="21" rx="5.4" fill="#c9d1d9" stroke="${INK}" stroke-width="1"/>
  <rect x="15.4" y="14.4" width="17.2" height="7.4" rx="3.7" fill="${INK}"/>
  <circle cx="20.2" cy="18.1" r="1.7" fill="#7fd6ff"/><circle cx="27.8" cy="18.1" r="1.7" fill="#7fd6ff"/>
  <path d="M19.4 25.6h9.2" stroke="${INK}" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="1.4 1.2"/>`
}

/** SVG markup for a face spec: {skin, hair, hairColor, shirt, acc: [names], accColor, mouth, robot} */
export function faceSvg(f) {
  if (f.robot) return `<svg viewBox="0 0 48 48" aria-hidden="true">${robot(f)}</svg>`
  const skin = f.skin || '#eac096'
  const hc = f.hairColor || '#4a3020'
  const shirt = f.shirt || '#33415c'
  const acc = f.acc || []
  const back = HAIR_BACK[f.hair] ? HAIR_BACK[f.hair](hc) : ''
  const front = (HAIR_FRONT[f.hair] || HAIR_FRONT.short)(hc)
  const mouth =
    f.mouth === 'flat'
      ? `<path d="M21.8 26.2h4.4" stroke="${INK}" stroke-width="1.1" stroke-linecap="round"/>`
      : f.mouth === 'grin'
        ? `<path d="M20.8 25.2q3.2 3.4 6.4 0z" fill="${INK}"/>`
        : `<path d="M21.4 25.4q2.6 2.2 5.2 0" stroke="${INK}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
  ${back}
  <path d="M5.5 48c1.6-8.6 8.6-13 18.5-13s16.9 4.4 18.5 13z" fill="${shirt}"/>
  <path d="M20.4 28.6h7.2v6.6c-1 1.2-2.2 1.8-3.6 1.8s-2.6-.6-3.6-1.8z" fill="${shade(skin, 0.86)}"/>
  <ellipse cx="13.8" cy="21.6" rx="1.6" ry="2.2" fill="${shade(skin, 0.93)}"/><ellipse cx="34.2" cy="21.6" rx="1.6" ry="2.2" fill="${shade(skin, 0.93)}"/>
  <ellipse cx="24" cy="20.6" rx="10.2" ry="11" fill="${skin}"/>
  ${acc.includes('beard') ? ACC.beard(f.beardColor || hc) : ''}
  ${front}
  <circle cx="20.2" cy="21.4" r="1.15" fill="${INK}"/><circle cx="27.8" cy="21.4" r="1.15" fill="${INK}"/>
  <path d="M18.6 18.6q1.6-.9 3.2 0M26.2 18.6q1.6-.9 3.2 0" stroke="${shade(hc, 0.9)}" stroke-width="0.9" fill="none" stroke-linecap="round"/>
  ${acc.includes('beard') ? '' : mouth}
  ${acc.includes('beard') ? `<path d="M22 26.4q2 1.2 4 0" stroke="${shade(f.beardColor || hc, 0.6)}" stroke-width="1" fill="none" stroke-linecap="round"/>` : ''}
  ${acc.includes('glasses') ? ACC.glasses() : ''}
  ${acc.includes('earrings') ? ACC.earrings() : ''}
  ${acc.includes('headband') ? ACC.headband(f.accColor || '#d9534f') : ''}
  ${acc.includes('cap') ? ACC.cap(f.accColor || '#2f6db3') : ''}
  ${acc.includes('beret') ? ACC.beret(f.accColor || '#7b2d26') : ''}
  ${acc.includes('visor') ? ACC.visor() : ''}
</svg>`
}

/** Portrait spec for each bot (custom bots keep the piece glyph). */
export const FACES = {
  pipo: { skin: '#f6d7b8', hair: 'short', hairColor: '#7a4b2a', shirt: '#3c78b4', acc: ['cap'], accColor: '#d9534f', mouth: 'grin' },
  lola: { skin: '#eac096', hair: 'ponytail', hairColor: '#b5532c', shirt: '#5b3f8c' },
  kiko: { skin: '#d9a066', hair: 'spiky', hairColor: '#1f1a17', shirt: '#e07b2e', mouth: 'grin' },
  marta: { skin: '#f6d7b8', hair: 'bun', hairColor: '#4a3020', shirt: '#1f6f5c', acc: ['earrings'] },
  dani: { skin: '#b97a4a', hair: 'short', hairColor: '#2b2118', shirt: '#334a7a', acc: ['glasses'] },
  irene: { skin: '#f6d7b8', hair: 'long', hairColor: '#d9b45a', shirt: '#b5532c' },
  oscar: { skin: '#eac096', hair: 'short', hairColor: '#4a3020', shirt: '#5a6470', acc: ['beard'] },
  sara: { skin: '#8d5a3b', hair: 'curly', hairColor: '#1f1a17', shirt: '#f2c94c', acc: ['earrings'] },
  hugo: { skin: '#eac096', hair: 'side', hairColor: '#9a9a9a', shirt: '#6b4f2c', acc: ['glasses'], mouth: 'flat' },
  noa: { skin: '#d9a066', hair: 'bob', hairColor: '#2b2118', shirt: '#2f4858', acc: ['glasses'] },
  bruno: { skin: '#b97a4a', hair: 'mohawk', hairColor: '#1f1a17', shirt: '#1d1b1a', acc: ['beard'], beardColor: '#1f1a17' },
  elena: { skin: '#eac096', hair: 'long', hairColor: '#7a4b2a', shirt: '#c9a227', acc: ['glasses'] },
  ferran: { skin: '#f6d7b8', hair: 'side', hairColor: '#e4e4e4', shirt: '#2c2c2c', acc: ['beret', 'beard'], beardColor: '#d8d8d8', accColor: '#7b2d26' },
  ines: { skin: '#d9a066', hair: 'long', hairColor: '#1f1a17', shirt: '#1d1b1a', acc: ['earrings'] },
  titan: { skin: '#b97a4a', hair: 'short', hairColor: '#1f1a17', shirt: '#2a2a2a', acc: ['visor'], mouth: 'flat' },
  maquina: { robot: true, shirt: '#3a4350' },
}
