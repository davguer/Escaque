// Profile: progress summary, game history, settings and credits.
import { h, clear, fmtDate, fmtDateTime } from '../core/util.js'
import { app, applyAppearance } from '../app.js'
import { store, defaultProfile } from '../core/store.js'
import { engines } from '../core/engine.js'
import { setSound } from '../core/sound.js'
import { saveFile, saveNotice, caps, inClaude } from '../core/caps.js'
import { CLASSES, CLASS_ORDER } from '../logic/classify.js'
import { botAvatar, btn, tabs, seg, toast, confirmDialog, classIcon, modal } from '../ui/components.js'
import { TAG_ES } from './coach.js'
import { LEVEL_START, methodModal } from './home.js'
import { LESSONS } from '../content/lessons.js'
import { Board } from '../ui/board.js'
import { runPlacement, placementResult, applyPlacement } from './placement.js'
import { METHODS } from '../content/methods.js'
import { DRILLS } from '../content/drills.js'
import { ACHIEVEMENTS, ACH_GROUPS } from '../logic/achievements.js'
import { ICONS } from '../ui/icons.js'

export function mount(root, params = {}) {
  const view = h('div.view')
  root.appendChild(view)
  let tab = params.tab || 'summary'
  view.appendChild(h('div.view-head', h('div', h('h1', store.profile.name ? `Perfil de ${store.profile.name}` : 'Tu perfil'), h('p', storageNote()))))
  const area = h('div', { style: { marginTop: '16px' } })
  view.appendChild(
    tabs(
      [
        ['summary', 'Resumen'],
        ['games', 'Partidas'],
        ['achievements', 'Logros'],
        ['settings', 'Ajustes'],
        ['credits', 'Créditos'],
      ],
      tab,
      (k) => {
        tab = k
        render()
      },
    ),
  )
  view.appendChild(area)
  function render() {
    clear(area)
    if (tab === 'summary') summary(area)
    else if (tab === 'games') games(area)
    else if (tab === 'settings') settings(area)
    else if (tab === 'achievements') achievementsTab(area)
    else credits(area)
  }
  render()
  return { unmount() {} }
}

function storageNote() {
  if (store.mode === 'db') return 'Tu progreso se guarda en tu cuenta de Claude: lo verás igual en el PC y en el móvil.'
  if (store.mode === 'local' && !inClaude) return 'Tu progreso se guarda en este navegador. Para pasarlo a otro dispositivo, usa «Exportar copia» aquí e «Importar copia» allí.'
  if (store.mode === 'local') return 'Tu progreso se guarda en este navegador. Abre la app desde Claude con tu sesión iniciada para sincronizarlo entre dispositivos.'
  return 'Este navegador no permite guardar datos: el progreso se perderá al cerrar la página.'
}

function sparkline(hist, { w = 320, hgt = 70 } = {}) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', `0 0 ${w} ${hgt}`)
  svg.setAttribute('class', 'spark')
  svg.setAttribute('role', 'img')
  if (!hist || hist.length < 2) return h('p.faint.spark-none', 'La gráfica aparecerá cuando tengas algo de historial.')
  const vals = hist.map((x) => x[1])
  const min = Math.min(...vals) - 10
  const max = Math.max(...vals) + 10
  const x = (i) => 4 + (i / (vals.length - 1)) * (w - 8)
  const y = (v) => hgt - 6 - ((v - min) / (max - min || 1)) * (hgt - 12)
  let d = ''
  vals.forEach((v, i) => (d += `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)} `))
  const area = document.createElementNS(ns, 'path')
  area.setAttribute('d', d + `L${x(vals.length - 1)},${hgt} L${x(0)},${hgt} Z`)
  area.setAttribute('class', 'spark-area')
  const line = document.createElementNS(ns, 'path')
  line.setAttribute('d', d)
  line.setAttribute('class', 'spark-line')
  const dot = document.createElementNS(ns, 'circle')
  dot.setAttribute('cx', x(vals.length - 1))
  dot.setAttribute('cy', y(vals[vals.length - 1]))
  dot.setAttribute('r', 3.5)
  dot.setAttribute('class', 'spark-dot')
  svg.append(area, line, dot)
  return svg
}

async function summary(area) {
  const p = store.profile
  const total = p.stats.w + p.stats.d + p.stats.l
  area.appendChild(
    h(
      'div.grid.grid-3',
      h('div.card.stack', h('div.stat', h('span.v', String(p.ratings.bot.r)), h('span.k', `Elo estimado contra bots${p.ratings.bot.n < 5 ? ' · provisional' : ''}`)), sparkline(p.ratings.bot.hist)),
      h('div.card.stack', h('div.stat', h('span.v', String(Math.round(p.ratings.puzzle.r))), h('span.k', 'Puntuación de táctica')), sparkline(p.ratings.puzzle.hist)),
      h(
        'div.card.stack',
        h('div.stat', h('span.v', `${p.stats.w}/${p.stats.d}/${p.stats.l}`), h('span.k', 'Victorias / tablas / derrotas')),
        h('div.wdl', h('span.w', { style: { flex: String(p.stats.w || 0.0001) } }), h('span.d', { style: { flex: String(p.stats.d || 0.0001) } }), h('span.l', { style: { flex: String(p.stats.l || 0.0001) } })),
        h('span.muted', total ? `${Math.round(((p.stats.w + p.stats.d / 2) / total) * 100)} % de puntos` : 'Sin partidas todavía'),
      ),
    ),
  )
  area.appendChild(
    h(
      'div.grid.grid-3',
      { style: { marginTop: '14px' } },
      h('div.card.stat', h('span.v', String(p.puzzles.solved)), h('span.k', `problemas resueltos · mejor racha ${p.puzzles.bestStreak}`)),
      h('div.card.stat', h('span.v', `${Object.values(p.lessons).filter((l) => l.done).length}/${LESSONS.length}`), h('span.k', 'lecciones completadas')),
      h('div.card.stat', h('span.v', String(p.streak.best)), h('span.k', `días de racha récord (actual: ${p.streak.cur})`)),
    ),
  )
  // accuracy trend, colours, best win, drills and self-review
  const accH = p.stats.accHist || []
  const accLast = accH.slice(-10)
  const accAvg = accLast.length ? Math.round(accLast.reduce((a, x) => a + x[1], 0) / accLast.length) : null
  const bc = p.stats.byColor || { w: { w: 0, d: 0, l: 0 }, b: { w: 0, d: 0, l: 0 } }
  const pct = (o) => {
    const n = o.w + o.d + o.l
    return n ? `${o.w}/${o.d}/${o.l} · ${Math.round(((o.w + o.d / 2) / n) * 100)} %` : 'sin partidas'
  }
  const dStars = DRILLS.reduce((a, d) => a + (((p.drills || {})[d.id] || {}).stars || 0), 0)
  const sr = p.stats.selfReview || { n: 0, hit: 0 }
  area.appendChild(
    h(
      'div.grid.grid-3',
      { style: { marginTop: '14px' } },
      h('div.card.stack', h('div.stat', h('span.v', accAvg != null ? accAvg + ' %' : '–'), h('span.k', 'precisión media (últimas 10 partidas revisadas)')), sparkline(accH)),
      h(
        'div.card.stack',
        h('div.stat', h('span.v', p.stats.bestWin ? String(p.stats.bestWin) : '–'), h('span.k', 'tu mejor victoria sin ayudas (Elo del bot)')),
        h('div.spread', h('span.muted', 'Con blancas'), h('span.num', pct(bc.w))),
        h('div.spread', h('span.muted', 'Con negras'), h('span.num', pct(bc.b))),
      ),
      h(
        'div.card.stack',
        h('div.stat', h('span.v', `${dStars}/${DRILLS.length * 3}`), h('span.k', 'estrellas en Prácticas')),
        h('div.spread', h('span.muted', 'Autoanálisis acertados'), h('span.num', sr.n ? `${sr.hit} de ${sr.n}` : '–')),
        h('div.spread', h('span.muted', 'Logros'), h('span.num', `${Object.keys(p.achievements || {}).length}/${ACHIEVEMENTS.length}`)),
      ),
    ),
  )
  // classification distribution of your moves
  const clsTotal = Object.values(p.stats.cls || {}).reduce((a, b) => a + b, 0)
  if (clsTotal) {
    const rows = h('div.cls-dist')
    for (const k of CLASS_ORDER) {
      const n = p.stats.cls[k] || 0
      if (!n) continue
      rows.appendChild(h('div.cls-row', classIcon(k), h('span', CLASSES[k].label), h('div.bar', h('span.cls-' + k, { style: { width: `${(n / clsTotal) * 100}%` } })), h('span.num.muted', String(n))))
    }
    area.appendChild(h('div.card.stack', { style: { marginTop: '14px' } }, h('strong', `Tus jugadas en ${p.stats.analyzed || 0} partidas revisadas`), rows))
  }
  // recurring mistakes
  const tags = Object.entries(p.stats.tags || {}).sort((a, b) => b[1] - a[1]).slice(0, 8)
  if (tags.length) {
    area.appendChild(h('div.card.stack', { style: { marginTop: '14px' } }, h('strong', 'Errores que más repites'), ...tags.map(([k, n]) => h('div.spread', h('span', TAG_ES[k] || k), h('span.chip.num', String(n))))))
  }
  // openings
  const ops = Object.entries(p.stats.openings || {}).sort((a, b) => b[1].w + b[1].d + b[1].l - (a[1].w + a[1].d + a[1].l)).slice(0, 10)
  if (ops.length) {
    const tbl = h('div.op-table')
    tbl.append(h('strong', 'Apertura'), h('strong.num', 'Partidas'), h('strong.num', 'Puntos'))
    for (const [name, o] of ops) {
      const n = o.w + o.d + o.l
      tbl.append(h('span', name), h('span.num', String(n)), h('span.num', `${Math.round(((o.w + o.d / 2) / n) * 100)} %`))
    }
    area.appendChild(h('div.card.stack', { style: { marginTop: '14px', overflowX: 'auto' } }, h('strong', 'Tus aperturas'), tbl))
  }
}

function achievementsTab(area) {
  const p = store.profile
  const got = ACHIEVEMENTS.filter((a) => p.achievements && p.achievements[a.id]).length
  area.appendChild(
    h(
      'div.spread',
      { style: { marginBottom: '8px' } },
      h('p.muted', { style: { maxWidth: '60ch' } }, 'Pequeñas metas que premian la constancia y el estudio variado: jugar, revisar, resolver problemas, completar lecciones y prácticas.'),
      h('div.stat', h('span.v.num', `${got}/${ACHIEVEMENTS.length}`), h('span.k', 'logros')),
    ),
  )
  for (const [gid, gname] of ACH_GROUPS) {
    const grid = h('div.ach-grid')
    for (const a of ACHIEVEMENTS.filter((x) => x.g === gid)) {
      const ts = p.achievements && p.achievements[a.id]
      grid.appendChild(
        h(
          'div.ach' + (ts ? '.on' : ''),
          h('span.ach-ico', { html: ICONS[a.icon] || ICONS.trophy }),
          h('div.ach-txt', h('strong', a.title), h('span.muted', a.desc), ts ? h('span.faint', `Conseguido el ${fmtDate(ts)}`) : null),
        ),
      )
    }
    area.appendChild(h('section.step', h('div.step-head', h('h3', gname)), grid))
  }
}

async function games(area) {
  area.appendChild(h('div.empty', h('span.spinner'), ' Cargando…'))
  const list = await store.listGames(200)
  clear(area)
  if (!list.length) {
    area.appendChild(h('div.empty', h('p', 'Aún no has jugado ninguna partida.'), btn('Jugar ahora', () => app.navigate('play', { setup: true }), { primary: true })))
    return
  }
  const wrap = h('div.game-list')
  for (const g of list) {
    const me = g.userColor
    const res = g.result === '1/2-1/2' ? 'd' : (g.result === '1-0') === (me === 'w') ? 'w' : g.result === '*' ? 'u' : 'l'
    const resTxt = { w: 'Victoria', d: 'Tablas', l: 'Derrota', u: 'Sin terminar' }[res]
    const acc = g.acc && me && g.acc[me] != null ? Math.round(g.acc[me]) + ' %' : '–'
    wrap.appendChild(
      h(
        'div.game-row',
        g.bot ? botAvatar(g.bot, 'sm') : h('div.avatar.sm', { style: { '--av': 'var(--surface-3)' } }),
        h('div.game-main', h('strong', g.kind === 'bot' ? `${g.bot.name} (${g.bot.elo})` : `${g.white} – ${g.black}`), h('span.muted', `${fmtDateTime(g.date)} · ${me === 'w' ? 'blancas' : 'negras'}${g.opening ? ' · ' + g.opening.es : ''}`)),
        h('span.chip' + (res === 'w' ? '.pill-ok' : res === 'l' ? '.pill-bad' : ''), resTxt),
        h('span.num.muted.game-acc', acc),
        h('div.btn-row', btn(g.analysis ? 'Ver revisión' : 'Revisar', () => app.navigate('review', { id: g.id }), { cls: 'btn-sm', primary: !g.analysis }), btn('Borrar', async () => {
          if (await confirmDialog('¿Borrar la partida?', 'No se puede deshacer.', 'Borrar', { danger: true })) {
            await store.deleteGame(g.id)
            games(clear(area))
          }
        }, { cls: 'btn-sm btn-ghost' })),
      ),
    )
  }
  area.appendChild(wrap)
}

function settings(area) {
  const s = store.profile.settings
  const set = (k, v) => {
    store.mutate((p) => (p.settings[k] = v))
    applyAppearance()
    if (k === 'sound') setSound(v)
  }
  const preview = h('div.settings-preview')
  const pv = new Board(preview, { interactive: false, coords: s.coords })
  pv.setPosition('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', { lastMove: ['f1', 'c4'], animate: false })
  const sec = (title, ...rows) => h('div.card.stack', h('strong', title), ...rows)
  const row = (label, ctrl) => h('div.set-row', h('span', label), ctrl)
  const check = (id, label, key) =>
    h('label.check', { for: id }, h('input#' + id, { type: 'checkbox', checked: !!s[key], on: { change: (e) => set(key, e.target.checked) } }), label)
  area.appendChild(
    h(
      'div.settings-grid',
      h(
        'div.stack',
        sec(
          'Apariencia',
          row('Tema', seg([['system', 'Sistema'], ['light', 'Claro'], ['dark', 'Oscuro']], s.theme, (v) => set('theme', v))),
          row(
            'Tablero',
            seg(
              [
                ['vinilo', 'Vinilo'],
                ['nogal', 'Nogal'],
                ['tinta', 'Tinta'],
                ['pizarra', 'Pizarra'],
                ['coral', 'Coral'],
                ['marmol', 'Mármol'],
              ],
              s.board,
              (v) => set('board', v),
            ),
          ),
          row(
            'Piezas',
            seg(
              [
                ['cburnett', 'Clásicas'],
                ['merida', 'Mérida'],
                ['california', 'California'],
                ['staunty', 'Staunty'],
              ],
              s.pieces,
              (v) => set('pieces', v),
            ),
          ),
          row('Notación', seg([['fig', 'Iconos'], ['es', 'Español (C, A, T, D, R)'], ['en', 'Inglés (N, B, R, Q, K)']], s.notation, (v) => set('notation', v))),
          row('Animación', seg([[0, 'Sin'], [120, 'Rápida'], [160, 'Normal'], [260, 'Lenta']], s.animation, (v) => set('animation', v))),
          check('st-coords', 'Mostrar coordenadas', 'coords'),
          check('st-dests', 'Mostrar jugadas posibles', 'showDests'),
          check('st-sound', 'Sonidos', 'sound'),
        ),
        sec(
          'Juego y análisis',
          check('st-queen', 'Coronar siempre en dama', 'autoQueen'),
          check('st-evalbar', 'Barra de evaluación durante las partidas (no recomendado para aprender)', 'evalBarInGame'),
          row('Análisis de partidas', seg([['rapido', 'Rápido'], ['normal', 'Normal'], ['profundo', 'Profundo']], s.analysisDepth, (v) => set('analysisDepth', v))),
          inClaude ? check('st-ai', 'Coach con IA (usa tu cuenta de Claude; te pedirá permiso la primera vez)', 'coachAI') : null,
          inClaude ? row('Respuestas del coach IA', seg([['quick', 'Rápidas'], ['default', 'Normales'], ['complex', 'Más elaboradas']], s.coachTier || 'default', (v) => set('coachTier', v))) : null,
          inClaude && caps.ready && !caps.sample ? h('p.faint', { style: { fontSize: 'var(--fs-xs)' } }, 'El coach con IA solo funciona al abrir Escaque desde Claude. Aquí sigue disponible el coach automático.') : null,
          h('p.faint', { style: { fontSize: 'var(--fs-xs)' } }, `Motor: ${engines.flavor === 'js' || engines.flavor === 'js-cdn' ? 'Stockfish 17.1 (JavaScript, más lento)' : engines.flavor === 'wasm' ? 'Stockfish 17.1 lite (WebAssembly)' : 'Stockfish 17.1 (se carga al usarlo)'}.`),
        ),
      ),
      h(
        'div.stack',
        h('div.card', preview),
        sec(
          'Sobre ti',
          h('div.field', h('label', { for: 'st-name' }, 'Nombre'), h('input.input#st-name', { type: 'text', value: store.profile.name || '', maxlength: 30, on: { change: (e) => store.update({ name: e.target.value.trim().slice(0, 30) }) } })),
          row(
            'Nivel',
            seg(
              [
                ['cero', 'Desde cero'],
                ['basico', 'Básico'],
                ['a-veces', 'Juego a veces'],
                ['nivel', 'Con nivel'],
              ],
              store.profile.level || 'a-veces',
              (v) => store.update({ level: v, startStep: LEVEL_START[v].step }),
            ),
          ),
          h(
            'div.btn-row',
            btn('Cómo trabajamos (métodos)', () => methodModal(), { icon: 'info', cls: 'btn-sm' }),
            btn('Prueba de nivel', () => placementFromProfile(area), { icon: 'puzzle', cls: 'btn-sm' }),
          ),
          store.profile.placement ? h('p.faint.small', `Última prueba: ${fmtDate(store.profile.placement.date)} · ${store.profile.placement.solved} de ${store.profile.placement.n} · táctica ${store.profile.placement.r}`) : null,
        ),
        sec(
          'Tus datos',
          h('p.muted', storageNote()),
          h(
            'div.btn-row',
            btn('Exportar copia', async () => {
              const g = await store.listGames(1000)
              const r = await saveFile('escaque-copia.json', store.exportAll(g))
              saveNotice(r, toast, 'La descarga no está disponible aquí.')
            }, { icon: 'download', cls: 'btn-sm' }),
            btn('Importar copia', () => importBackup(), { icon: 'upload', cls: 'btn-sm' }),
            btn('Borrar el progreso', async () => {
              if (await confirmDialog('¿Borrar todo el progreso?', 'Se borrarán estadísticas, lecciones, puntuaciones y ajustes. Las partidas guardadas se conservan.', 'Borrar progreso', { danger: true })) {
                store.profile = defaultProfile()
                store.update({}, { immediate: true })
                applyAppearance()
                app.navigate('home', {})
              }
            }, { cls: 'btn-sm btn-ghost btn-danger' }),
          ),
        ),
      ),
    ),
  )
}

function placementFromProfile(area) {
  const back = () => {
    clear(area)
    settings(area)
  }
  runPlacement(area, {
    prior: Math.round(store.profile.ratings.puzzle.r),
    skipLabel: 'Cancelar',
    onSkip: back,
    onDone: (res) => {
      clear(area)
      area.appendChild(
        placementResult(res, [
          {
            label: 'Aplicar a mi perfil',
            primary: true,
            icon: 'check',
            onClick: () => {
              applyPlacement(res)
              toast(store.profile.ratings.bot.n >= 5 ? 'Aplicado. Tu Elo contra bots ya se calcula con tus partidas, así que no lo he cambiado.' : 'Aplicado a tu perfil.')
              back()
            },
          },
          { label: 'No aplicar', onClick: back },
        ]),
      )
    },
  })
}

function importBackup() {
  const input = h('input', { type: 'file', accept: '.json,application/json' })
  input.addEventListener('change', () => {
    const f = input.files && input.files[0]
    if (!f) return
    const r = new FileReader()
    r.onload = async () => {
      try {
        await store.importAll(String(r.result))
        applyAppearance()
        toast('Copia importada')
        app.navigate('home', {})
      } catch (e) {
        toast('No es una copia válida de Escaque.')
      }
    }
    r.readAsText(f)
  })
  input.click()
}

function credits(area) {
  const item = (t, d, href) => h('div', h('strong', t), h('p.muted', d, href ? [' ', h('a', { href, target: '_blank', rel: 'noopener' }, 'Enlace')] : null))
  area.appendChild(
    h(
      'div.grid.grid-2',
      h(
        'div.card.stack',
        h('h3', 'Software y datos'),
        item('Stockfish 17.1 (versión lite, WebAssembly) y Stockfish.js', 'Motor de ajedrez de código abierto, licencia GPLv3. Compilado para navegador por Nathan Rugg / Chess.com.', 'https://github.com/nmrugg/stockfish.js'),
        item('chess.js', 'Reglas, generación de jugadas y PGN. Licencia BSD-2.', 'https://github.com/jhlywa/chess.js'),
        item('Problemas de táctica', 'Selección de la base de datos de problemas de lichess (licencia CC0).', 'https://database.lichess.org/#puzzles'),
        item('Nombres de aperturas', 'lichess-org/chess-openings (CC0), traducidos al español por la app.', 'https://github.com/lichess-org/chess-openings'),
        item('Piezas', 'Clásicas (cburnett) y Mérida: GPLv2+. California y Staunty: CC BY-NC-SA 4.0. Todas a través de lichess.', 'https://github.com/lichess-org/lila/blob/master/COPYING.md'),
        item('Clasificación y precisión', 'Umbrales de puntos esperados publicados por chess.com y fórmula de precisión pública de lichess.', 'https://www.lichess.org/page/accuracy'),
      ),
      h(
        'div.card.stack',
        h('h3', 'Métodos de enseñanza'),
        ...METHODS.map((m) => item(m.title, m.who + '.', m.sources[0] ? m.sources[0].u : null)),
        btn('Leer cómo los aplica Escaque', () => methodModal(), { icon: 'info', cls: 'btn-sm' }),
      ),
    ),
  )
  area.appendChild(h('p.faint', { style: { marginTop: '14px', fontSize: 'var(--fs-xs)' } }, 'Escaque es una app personal. No está afiliada a chess.com ni a lichess. Los bots, el diseño y los textos son propios.'))
}
