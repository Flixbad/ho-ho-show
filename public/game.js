const readLocal = (key, fallback = null) => {
  try {
    return JSON.parse(localStorage.getItem('hoho-' + key)) ?? fallback
  } catch {
    return fallback
  }
}
function writeLocal(key, value) {
  try {
    localStorage.setItem('hoho-' + key, JSON.stringify(value))
  } catch {}
}
const resumeKey = new URLSearchParams(location.search).get('code') || 'tv'
const recentSession = readLocal('seat-' + resumeKey)
const resume =
  recentSession &&
  Date.now() - recentSession.time < 7200000 &&
  (resumeKey !== 'tv' ||
    performance.getEntriesByType('navigation')[0]?.type === 'reload')
    ? recentSession.token
    : null
let editing = false
const $ = (id) => document.getElementById(id),
  s = io({ reconnection: true, reconnectionDelayMax: 4000, auth: { resume } }),
  view = $('view')
const esc = (x) =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
const click = (id, fn) => {
  if ($(id)) $(id).onclick = fn
}
let tv = false,
  state,
  avatar = '001000',
  deadline = 0,
  sound = false,
  ctx,
  note = 0,
  localURL,
  positions = new Map()
const ctrl = (cmd, value) => s.emit('control', { cmd, value })
for (let i = 0; i < 70; i++) {
  const el = document.createElement('i')
  el.textContent = ['•', '✦', '·'][i % 3]
  el.style.cssText =
    'left:' +
    Math.random() * 97 +
    '%;animation-delay:-' +
    Math.random() * 15 +
    's;animation-duration:' +
    (5 + Math.random() * 9) +
    's'
  document.body.append(el)
}
function tone(hz, len = 0.3) {
  if (!sound || !ctx) return
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    now = ctx.currentTime
  o.connect(g)
  g.connect(ctx.destination)
  o.frequency.value = hz
  g.gain.value = (state?.volume ?? 35) * 0.001
  g.gain.linearRampToValueAtTime(0, now + len)
  o.start()
  o.stop(now + len)
}
function toggle() {
  ctx ??= new AudioContext()
  ctx.resume()
  sound = !sound
  $('sound').textContent = sound ? '♫ Son activé' : '♫ Son coupé'
  tone(523)
  audio()
}
click('sound', toggle)
setInterval(() => {
  if (
    tv &&
    !state?.paused &&
    ['Salon', 'Introduction', 'Podium', 'Classement'].includes(state?.phase)
  )
    tone(
      [
        523, 659, 784, 1046, 880, 784, 659, 587, 493, 587, 698, 880, 784, 659,
        587, 392,
      ][note++ % 16],
      0.62,
    )
}, 440)
click('full', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    document.body.classList.toggle('immersive')
    $('full').textContent = document.body.classList.contains('immersive')
      ? 'Quitter'
      : '⛶ Plein écran'
  }
})
click('create', () => {
  tv = true
  s.emit('create', { avatarPodium: true })
})
function join() {
  $('home').hidden = true
  $('login').hidden = false
  wardrobe()
}
click('join', join)
const styles = [
  ['Personnage', toys.names],
  [
    'Couleur',
    ['Cerise', 'Sapin', 'Givre', 'Myrtille', 'Mandarine', 'Framboise'],
  ],
  [
    'Chapeau',
    [
      'Sans chapeau',
      'Bonnet de Noël',
      'Bonnet étoilé',
      'Haut-de-forme',
      'Bois de renne',
      'Couronne',
      'Auréole dorée',
      'Diadème de glace',
    ],
  ],
  [
    'Visage',
    [
      'Sourire',
      'Lunettes dorées',
      'Lunettes de soleil',
      'Clin d’œil',
      'Moustache',
    ],
  ],
  ['Tenue', ['Pull étoilé', 'Écharpe', 'Nœud papillon', 'Veste festive']],
  [
    'Objet',
    ['Mains libres', 'Sucre d’orge', 'Cadeau', 'Baguette étoilée', 'Clochette'],
  ],
]
const symbols = [
  toys.icons,
  [],
  ['∅', '🎅', '⭐', '🎩', '🦌', '👑', '💫', '❄️'],
  ['🙂', '👓', '😎', '😉', '🥸'],
  ['⭐', '🧣', '🎀', '🧥'],
  ['∅', '🍭', '🎁', '🌟', '🔔'],
]
let wins = 0
try {
  wins = Number(localStorage.getItem('hoho-wins')) || 0
} catch {}
let tab = 0,
  angle = -0.12,
  drag = null
try {
  const saved = localStorage.getItem('hoho-toy')
  if (/^[0-5][0-5][0-7][0-4][0-3][0-4]$/.test(saved)) avatar = saved
} catch {}
const portrait = (player, mood = '') => toys.portrait(player?.avatar, mood)
function paint() {
  const el = toys.renderToy(avatar, angle)
  if (el) {
    if (el.parentNode !== $('model')) $('model').replaceChildren(el)
  } else {
    $('model').innerHTML = portrait({ avatar })
    $('model').title =
      'Aperçu simplifié · Les accessoires seront visibles sur une TV compatible 3D.'
  }
}
function wardrobe() {
  paint()
  $('toyName').textContent = toys.names[+avatar[0]]
  $('current').textContent =
    ($('model').querySelector('img') ? 'Aperçu simplifié · ' : '') +
    (tab === 0
      ? $('model').querySelector('img')
        ? 'Personnage'
        : 'Glisse pour faire tourner'
      : styles[tab][1][+avatar[tab]])
  $('items').replaceChildren()
  styles[tab][1].forEach((label, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    if (tab === 2 && i >= 6 && wins < i - 5) {
      b.disabled = true
      b.textContent = '🔒'
      b.title = label + ' · ' + (i - 5) + ' victoire(s)'
      b.setAttribute('aria-label', b.title)
      $('items').append(b)
      return
    }
    b.title = label
    b.setAttribute('aria-label', label)
    b.setAttribute('aria-pressed', String(i === +avatar[tab]))
    if (tab === 2 && i === 4 && avatar[0] === '0') b.disabled = true
    if (tab === 1) b.style.setProperty('--swatch', toys.palette[i])
    else b.textContent = symbols[tab][i]
    b.onclick = () => {
      choose(tab, i)
      $('items').children[i].focus({ preventScroll: true })
    }
    $('items').append(b)
  })
  for (const [i, b] of [...$('parts').children].entries())
    b.setAttribute('aria-pressed', String(tab === i))
  try {
    localStorage.setItem('hoho-toy', avatar)
  } catch {}
}
function choose(index, value) {
  const a = avatar.split('')
  a[index] = value
  if (+a[0] === 0 && +a[2] === 4) a[2] = 0
  avatar = a.join('')
  angle = -0.12
  wardrobe()
}
styles.forEach(([label], i) => {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label
  b.onclick = () => {
    tab = i
    wardrobe()
  }
  $('parts').append(b)
})
click('previousToy', () => choose(0, (+avatar[0] + 5) % 6))
click('nextToy', () => choose(0, (+avatar[0] + 1) % 6))
click('surprise', () => {
  avatar = styles
    .map(([, a]) =>
      Math.floor(
        Math.random() * (a === styles[2][1] ? Math.min(8, 6 + wins) : a.length),
      ),
    )
    .join('')
  choose(0, avatar[0])
})
$('model').onpointerdown = (e) => {
  drag = e.clientX
  $('model').setPointerCapture(e.pointerId)
}
$('model').onpointermove = (e) => {
  if (drag === null) return
  angle += (e.clientX - drag) * 0.026
  drag = e.clientX
  paint()
}
$('model').onlostpointercapture = () => {
  drag = null
  angle = -0.12
  paint()
}
$('model').onkeydown = (e) => {
  if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    angle += e.key === 'ArrowRight' ? 0.35 : -0.35
    paint()
  }
}
function champions(r) {
  const winners = [...r.players].sort((a, b) => b.score - a.score).slice(0, 3)
  return (
    '<div class="winners">' +
    winners
      .map(
        (x, i) =>
          '<div><b>' +
          esc(x.name) +
          '</b>' +
          portrait(x, 'happy') +
          '<section>' +
          ['🥇', '🥈', '🥉'][i] +
          '<br>' +
          x.score +
          ' pts</section></div>',
      )
      .join('') +
    '</div>'
  )
}
const code = new URLSearchParams(location.search).get('code')
if (code) {
  $('code').value = code
  join()
}
$('name').value = readLocal('nickname', '')
$('login').onsubmit = (e) => {
  e.preventDefault()
  if (editing) {
    editing = false
    s.emit('outfit', avatar)
    return
  }
  writeLocal('nickname', $('name').value.trim())
  if ($('name').value.trim())
    s.emit('join', {
      code: $('code').value,
      avatar,
      name: $('name').value.trim(),
    })
}
fetch('/catalogue')
  .then((r) => r.json())
  .then(({ games, categories, drawingCategories = [] }) => {
    drawingCategories.forEach((c) => $('drawCategory').add(new Option(c, c)))
    categories.forEach((x) => $('category').add(new Option(x, x)))
    $('builder').innerHTML = games
      .map(
        (x) =>
          '<label>' +
          esc(x) +
          ' <input type="number" min="0" max="50" value="' +
          (x === 'Quiz' ? 5 : 0) +
          '" data-game="' +
          x +
          '"></label>',
      )
      .join('')
  })

let groups
function availability() {
  if (!groups) return
  const cats = [...document.querySelectorAll('#genres input:checked')].map(
    (b) => b.value,
  )
  const challenge = $('challenge'),
    difficulty = $('difficulty')
  function count(field, level) {
    return groups
      .filter(
        (g) =>
          (!cats.length || cats.includes(g.category)) &&
          (!level || g.level === Number(level)),
      )
      .reduce((sum, g) => sum + (g.counts[field] || 0), 0)
  }
  for (const o of challenge.options) {
    const n = count(o.value, '')
    o.dataset.label ??= o.textContent
    o.disabled = !n
    o.textContent = o.dataset.label + (n ? '' : ' · indisponible')
  }
  const changed = challenge.selectedOptions[0]?.disabled
  if (changed) challenge.value = 'title'
  for (const o of difficulty.options)
    o.disabled = !count(challenge.value, o.value)
  const reset = difficulty.selectedOptions[0]?.disabled
  if (reset) difficulty.value = ''
  const n = count(challenge.value, difficulty.value)
  $('available').textContent = $('music').files.length
    ? 'Fichiers locaux · réponse au buzzer'
    : (changed
        ? 'Défi indisponible avec ces catégories. Retour au titre. '
        : '') +
      (reset ? 'Tous niveaux rétablis. ' : '') +
      n +
      ' extrait' +
      (n > 1 ? 's' : '') +
      ' disponible' +
      (n > 1 ? 's' : '') +
      (challenge.value === 'work'
        ? ' · Réinterprétations instrumentales'
        : '') +
      ($('mode').value === 'Blind test' && n < +$('songs').value
        ? ' · Répétitions après ' + n + ' morceau(s)'
        : '')
}
for (const id of ['challenge', 'difficulty', 'genres', 'songs', 'music'])
  $(id).addEventListener('change', availability)
fetch('/music-availability')
  .then((r) => r.json())
  .then((list) => {
    groups = list
    for (const name of new Set(list.map((g) => g.category))) {
      const label = document.createElement('label'),
        box = document.createElement('input')
      box.type = 'checkbox'
      box.value = name
      label.append(box, name)
      $('genres').append(label)
    }
    availability()
  })
  .catch(() => {
    $('available').textContent = 'Catalogue indisponible. Recharge la page.'
  })
const modes = [
  ['Quiz uniquement', 'Quiz', '🧠', 'Culture générale'],
  ['Blind test', 'Blind test', '🎧', 'Extraits audio'],
  ['YouTube', 'YouTube', '🎬', 'Clips sur mobile'],
  ['Dessin', 'Dessine et devine', '🎨', 'Un tour chacun'],
  ['Express', 'Express', '⚡', '3 jeux'],
  ['Grande soirée', 'Grande soirée', '🏆', '6 jeux'],
  ['Réveillon', 'Réveillon', '🎄', '12 jeux + finale'],
]
function selectMode(value) {
  $('mode').value = value
  $('mode').onchange()
  if (value === 'Personnalisé') $('prefs').showModal()
}
for (const [value, title, icon, info] of modes) {
  const el = document.createElement('button')
  el.type = 'button'
  el.dataset.mode = value
  el.innerHTML =
    '<span aria-hidden="true">' +
    icon +
    '</span>' +
    title +
    '<em>' +
    info +
    '</em>'
  el.onclick = () => selectMode(value)
  $('modes').append(el)
}
click('customMode', () => selectMode('Personnalisé'))
click('options', () => $('prefs').showModal())
click('dismiss', () => $('prefs').close())
click('savePrefs', () => {
  if ($('prefs').querySelector(':invalid')) {
    $('prefs').querySelector(':invalid').reportValidity()
    return
  }
  $('prefs').close()
})
click('linked', () => $('linkPhone').close())
$('settings').noValidate = true
$('mode').onchange = () => {
  availability()
  const m = $('mode').value
  $('chosenTV').textContent = m === 'Quiz uniquement' ? 'Quiz' : m
  $('drawFilters').hidden = ![
    'Dessin',
    'Personnalisé',
    'Grande soirée',
    'Réveillon',
  ].includes(m)
  $('options').hidden = m === 'Dessin'
  $('ytSetup').hidden = m !== 'YouTube'

  $('prefTitle').textContent = m === 'Personnalisé' ? 'Sur mesure' : m
  $('customMode').setAttribute('aria-pressed', String(m === 'Personnalisé'))
  for (const el of $('modes').children)
    el.setAttribute('aria-pressed', String(el.dataset.mode === m))
  const [quiz, music] = $('prefs').querySelectorAll('details')
  quiz.hidden = ['YouTube', 'Blind test'].includes(m)
  music.hidden = ['YouTube', 'Quiz uniquement', 'Express'].includes(m)
  quiz.open = !quiz.hidden
  music.open = quiz.hidden && !music.hidden
  $('options').textContent =
    m === 'Personnalisé' ? '⚙  Modifier les tours' : '⚙  Réglages'
  for (const el of $('ytSetup').querySelectorAll('input'))
    el.disabled = m !== 'YouTube'
  $('songs').hidden = m !== 'Blind test'
  $('count').hidden = m !== 'Quiz uniquement'
  $('builder').hidden = m !== 'Personnalisé'
  $('summary').textContent =
    {
      'Blind test': '🎧 Tirage aléatoire parmi les extraits jouables',
      YouTube: '15 secondes par clip · Lecture sur le téléphone organisateur',
      Dessin:
        '1 000 sujets · 3 choix au hasard · 60 s pour dessiner · 100 pts pour la réponse et 50 pour le dessin',
      Express: '6 questions · 3 votes · 3 questions finales',
      'Grande soirée': 'Quiz · Blind test · Vote · Cadeaux · Dessin · Finale',
      Réveillon: '12 jeux et une finale à points doublés',
      Personnalisé:
        'Indique le nombre de tours par jeu. Laisse 0 pour les ignorer.',
    }[m] || (state?.seconds || 20) + ' secondes par question · 100 à 200 points'
}
$('mode').onchange()
s.on('launch', () => {
  if (tv && !$('settings').hidden) $('settings').requestSubmit()
})
$('settings').onsubmit = (e) => {
  e.preventDefault()
  const mode = $('mode').value
  if ($('prefs').open) $('prefs').close()
  if (!state?.players.length)
    return alert('Scanne le QR code pour ajouter un premier joueur.')
  if (mode === 'YouTube' && !state.remote) return $('linkPhone').showModal()
  const own = [...$('own').querySelectorAll('input')].map((e) => e.value.trim())
  const useOwn =
    !['Dessin', 'Blind test', 'YouTube'].includes(mode) && own.some(Boolean)
  if (
    useOwn &&
    (own.some((x) => !x || x.includes('|')) || new Set(own.slice(1)).size !== 4)
  ) {
    $('prefs').showModal()
    $('own').closest('details').open = true
    alert(
      'Saisis une question et quatre réponses différentes, sans barre verticale.',
    )
    return
  }
  if (mode === 'YouTube') return s.emit('start', { mode, ...youtubeConfig() })
  const list =
    mode === 'Personnalisé'
      ? [...document.querySelectorAll('[data-game]')]
          .filter((x) => +x.value > 0)
          .map((x) => x.dataset.game + ':' + x.value)
          .join(',')
      : mode === 'Blind test'
        ? 'Blind test:' + $('songs').value
        : 'Quiz:' + $('count').value
  if (
    !sound &&
    /Blind test|Grande soirée|Réveillon/.test(mode + list) &&
    navigator.userActivation?.isActive
  )
    toggle()
  s.emit('start', {
    drawCategory: $('drawCategory').value,
    drawLevel: +$('drawLevel').value,
    genres: [...document.querySelectorAll('#genres input:checked')].map(
      (x) => x.value,
    ),
    challenge: $('challenge').value,
    difficulty: $('difficulty').value,
    flash: $('flash').checked,
    localMusic: !!$('music').files.length,
    mode,
    list,
    category: $('category').value,
    level: $('level').value,
    custom: useOwn ? own.join('|') : '',
  })
}
function audio() {
  const a = $('media').querySelector('audio')
  if (!a) return
  a.volume = state.volume / 100
  if (state.phase !== 'Jeu' || state.paused || !sound) a.pause()
  else a.play().catch(() => {})
}
function media(r) {
  const box = $('media')
  const old = box.querySelector('audio')
  if (tv && r.track && old?.getAttribute('src') === r.track) {
    old.hidden = r.phase !== 'Jeu'
    return
  }
  if (old) {
    old.pause()
    old.removeAttribute('src')
    old.load()
  }
  box.replaceChildren()
  if (tv && r.track) {
    const el = document.createElement('audio')
    el.controls = true
    el.preload = 'auto'
    el.hidden = r.phase !== 'Jeu'
    el.onerror = () => {
      if (el.isConnected)
        box.textContent =
          'Extrait indisponible. Passe ce tour avec la télécommande.'
    }
    el.src = r.track
    box.append(el)
    return
  }
  if (tv && r.source) {
    const link = document.createElement('a')
    link.textContent = 'Consulter la source du morceau'
    link.href = r.source
    link.style.color = 'white'
    link.target = '_blank'
    link.rel = 'noopener'
    box.append(link)
  }
  if (localURL) URL.revokeObjectURL(localURL)
  if (!tv || r.phase !== 'Jeu' || !['Photo', 'Blind test'].includes(r.mode))
    return
  const photo = r.mode === 'Photo',
    files = $(photo ? 'photos' : 'music').files
  if (!files.length) {
    $('media').textContent = photo
      ? 'Montre une photo à la table.'
      : 'Fredonne un air à la table.'
    return
  }
  const el = document.createElement(photo ? 'img' : 'audio')
  el.src = localURL = URL.createObjectURL(files[r.media % files.length])
  el.controls = true
  $('media').append(el)
}
let pen = 0
const inks = ['#132340', '#df2045', '#1178ed', '#09905f', '#ffaf16', '#ffffff']
function draw([x, y, a, b, ink = 0]) {
  const c = $('pad')?.getContext('2d')
  if (!c) return
  if (x === undefined) return c.clearRect(0, 0, 600, 360)
  c.strokeStyle = inks[ink]
  c.lineWidth = ink === 5 ? 32 : 6
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(x * 600, y * 360)
  c.lineTo(a * 600, b * 360)
  c.stroke()
}
s.on('line', draw)
s.on('repaint', (lines) => {
  draw([])
  lines.forEach(draw)
})
for (const event of ['contextmenu', 'selectstart', 'dragstart']) {
  view.addEventListener(event, (e) => {
    if (view.classList.contains('drawing')) e.preventDefault()
  })
}
function canvas(old, mine) {
  const pad = $('pad')
  view.classList.toggle('drawing', !!pad && mine)
  if (!pad) return
  if (old) pad.getContext('2d').drawImage(old, 0, 0)
  if (!mine) return
  let prev, pointer
  const point = (e) => {
    const b = pad.getBoundingClientRect()
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height].map(
      (v) => Math.max(0, Math.min(1, v)),
    )
  }
  pad.onpointerdown = (e) => {
    e.preventDefault()
    if (state.paused || pointer != null || e.button !== 0) return
    pointer = e.pointerId
    pad.setPointerCapture(pointer)
    prev = point(e)
  }
  pad.onpointermove = (e) => {
    if (!prev || e.pointerId !== pointer || state.paused) return
    const next = point(e),
      a = prev.concat(next, pen)
    draw(a)
    s.emit('line', a)
    prev = next
  }
  pad.onpointerup =
    pad.onpointercancel =
    pad.onlostpointercapture =
      (e) => {
        if (e.pointerId === pointer) prev = pointer = null
      }
}
function board(r) {
  return (
    '<div>' +
    [...r.players]
      .sort((a, b) => b.score - a.score)
      .map(
        (x, i) =>
          '<div class="row" data-id="' +
          esc(x.id) +
          '"><span>' +
          (['🥇', '🥈', '🥉'][i] || i + 1) +
          ' ' +
          portrait(
            x,
            r.paused
              ? 'sleep'
              : r.phase === 'Résultats'
                ? x.gain
                  ? 'happy'
                  : 'sad'
                : '',
          ) +
          esc(x.name) +
          '</span><b>' +
          (x.gain ? ' +' + x.gain + ' · ' : '') +
          x.score +
          ' pts</b></div>',
      )
      .join('') +
    '</div>'
  )
}
function controls(r) {
  $('remote').hidden = !r.control
  $('volume').value = r.volume
  if (!r.control) return
  const commands = ['Salon', 'Podium'].includes(r.phase)
    ? []
    : [
        ['pause', r.paused ? 'Reprendre' : 'Pause'],
        ['rank', 'Classement'],
        ['skip', 'Passer le tour'],
        ['next', 'Avancer'],
        ['block', 'Jeu suivant'],
        ['end', 'Terminer'],
      ]
  if (tv && r.remote && r.phase === 'Salon')
    commands.push(['unpair', 'Libérer la télécommande'])
  $('buttons').innerHTML = commands
    .map(
      ([cmd, label]) => '<button data-cmd="' + cmd + '">' + label + '</button>',
    )
    .join('')
  desk(r)
  $('kick').innerHTML = r.players
    .map(
      (x, i) =>
        '<button data-k="' + i + '">Exclure ' + esc(x.name) + '</button>',
    )
    .join('')
}
$('volume').onchange = (e) => ctrl('volume', +e.target.value)
$('remote').onclick = (e) => {
  const { cmd, k } = e.target.dataset
  if (cmd && (cmd !== 'end' || confirm('Terminer la partie ?'))) ctrl(cmd)
  if (k !== undefined && confirm('Exclure cette personne ?'))
    ctrl('kick', state.players[k].id)
}
let requestedHint = ''
s.on('drawingHint', ({ step, hint }) => {
  if (step === state?.step && $('drawingHint')) {
    state.hint = hint
    $('drawingHint').textContent = hint
  }
})
function timer() {
  if (!state) return
  const ms = state.paused ? state.left : Math.max(0, deadline - Date.now())
  if ($('drawingHint') && !state.paused && ms > 0) {
    const stage =
      ms <= state.duration / 3 ? 2 : ms <= (state.duration * 2) / 3 ? 1 : 0
    const key = state.step + '-' + stage
    if (stage && requestedHint !== key) {
      requestedHint = key
      s.emit('drawingHint', state.step)
    }
  }
  if ($('clock') && $('clock').textContent !== String(Math.ceil(ms / 1000))) {
    $('clock').textContent = Math.ceil(ms / 1000)
    if ($('clock').classList.contains('giant') && !reduced())
      $('clock').animate(
        [
          { transform: 'scale(1.45)', opacity: 0 },
          { transform: 'scale(1)', opacity: 1 },
        ],
        { duration: 420 },
      )
  }
  if ($('dial')) {
    $('dial').style.setProperty(
      '--arc',
      Math.min(1, ms / Math.max(1, state.duration)) * 360 + 'deg',
    )
    $('dial').classList.toggle('urgent', ms <= 5000 && !state.paused)
  }
}
setInterval(timer, 80)
setInterval(countMidnight, 250)
s.on('state', (r) => {
  toys.stage()
  tv = r.host ?? tv
  if (!tv && !location.search)
    window.history.replaceState(null, '', '/?code=' + r.code)
  const previous = state
  const changed = state?.step !== r.step,
    old = changed ? null : $('pad')
  if (tv && changed && r.playedClip) {
    const history = clipHistory().filter((id) => id !== r.playedClip)
    history.push(r.playedClip)
    try {
      localStorage.setItem('hoho-recent', JSON.stringify(history.slice(-100)))
    } catch {}
  }
  state = r
  if (s.auth.resume) rememberSeat()
  if (editing && r.phase === 'Salon') return
  editing = false
  syncYoutube(r)
  deadline = Date.now() + r.left
  $('home').hidden = $('login').hidden = true
  $('room').hidden = false
  const lobby = r.phase === 'Salon',
    play = r.phase === 'Jeu',
    end = r.phase === 'Podium',
    mine = r.actor === s.id,
    me = r.players.find((x) => x.id === s.id)
  document.body.classList.toggle('chalet', tv && lobby)
  $('dock').hidden = !tv || !lobby
  if (!lobby || previous?.phase !== 'Salon') {
    showPanel('')
    $('largeQR').close()
  }
  if (lobby && tv) {
    $('pairTV').textContent = r.remote
      ? '✓ Téléphone associé'
      : 'Associer mon téléphone'
    $('startTV').disabled = !r.players.length
    if (r.locked) $('largeQR').close()
  }
  $('settings').hidden = !tv || !lobby
  $('room').classList.toggle('lobby', tv && lobby)
  if (!lobby) {
    $('prefs').close()
    $('linkPhone').close()
  }
  if (r.remote && $('linkPhone').open) $('linkPhone').close()
  document.body.classList.toggle('win', end)
  if (changed) {
    if (!lobby) window.scrollTo(0, 0)
    media(r)
    view.classList.remove('enter')
    void view.offsetWidth
    view.classList.add('enter')
    tone(end ? 1046 : play ? 784 : 523)
  }
  audio()
  controls(r)
  const actor = r.players.find((x) => x.id === r.actor),
    first = r.players.find((x) => x.done)
  const elf = '<span class="elf">🧝</span>'
  let h = '',
    a = ''
  if (lobby) {
    if (tv) {
      if ($('mode').value === 'Quiz uniquement')
        $('summary').textContent =
          (r.seconds || 20) + ' secondes par question · 100 à 200 points'
      const url = location.origin + '/?code=' + r.code

      $('pin').textContent = r.pin
      h = chalet(r, url)
      $('go').disabled = !r.players.length
    } else {
      h =
        '<div class="myToy">' +
        portrait(me) +
        '</div>' +
        '<h2>Bienvenue au chalet !</h2><p>Mission secrète · ' +
        esc(r.mission) +
        '</p>'
      h +=
        '<div class="cheers"><button data-fun="heart" aria-label="Cœur">❤️</button><button data-fun="laugh" aria-label="Rire">😂</button><button data-fun="clap" aria-label="Bravo">👏</button></div>'
      if (r.players.length > 1)
        h +=
          '<p>Bataille de neige · Choisis ta cible</p>' +
          r.players
            .filter((x) => x.id !== s.id)
            .map(
              (x) =>
                '<button data-fun="snow" data-target="' +
                esc(x.id) +
                '">❄️ ' +
                esc(x.name) +
                '</button>',
            )
            .join('')
      h += '<p id="feedback" aria-live="polite"></p>'
      if (!r.remote)
        h +=
          '<button class="sub" id="pair">Associer comme télécommande</button>'
      if (r.control)
        h +=
          '<p>🎛 Télécommande associée</p><button class="red" id="launch">Lancer le programme de la TV</button>'
    }
    if (!tv)
      h +=
        '<p>' +
        r.players.length +
        '/30 · ' +
        r.players.map((x) => esc(x.name)).join(' · ') +
        '</p>'
  } else if (end || r.phase === 'Classement' || r.phase === 'Introduction') {
    h =
      elf +
      '<h2>' +
      (end
        ? 'Joyeux Noël !'
        : r.phase === 'Introduction'
          ? 'Que la fête commence !'
          : 'Classement') +
      '</h2>' +
      (end ? champions(r) + (r.players.length > 3 ? board(r) : '') : board(r))
    if (end && r.control) a = '<button id="reset">Retour au salon</button>'
  } else {
    h =
      '<small>' +
      esc(r.mode) +
      (r.mode === 'Finale' ? ' ×2' : '') +
      ' · ' +
      (r.i + 1) +
      ' / ' +
      r.count +
      ' · Tour ' +
      (r.idx + 1) +
      ' sur ' +
      r.total +
      '</small>'
    if (tv && r.track && !sound)
      h += '<p>Active le son en haut de l’écran pour écouter.</p>'
    if (r.category)
      h +=
        '<b>' +
        esc(r.category) +
        ' · ' +
        ['', 'Facile', 'Intermédiaire', 'Difficile'][r.level] +
        '</b>'
    if (tv && r.phase === 'Lecteur')
      a =
        '<button id="manualYT">Démarrer les 15 s sur la TV</button><p>Uniquement si le clip joue déjà dans l’application YouTube.</p>'
    if (r.phase === 'Lecteur')
      h += r.video
        ? '<p>Appuie sur ▶ dans le lecteur YouTube.</p>'
        : '<h2>Prépare tes oreilles…</h2>Le téléphone organisateur va lancer le clip.'
    if (r.phase === 'Choix') {
      h +=
        dial(r) +
        '<h2 class="prompt">' +
        (mine
          ? 'Choisis ton dessin'
          : esc(actor?.name) + ' choisit son dessin…') +
        '</h2>'
      if (mine)
        h +=
          '<div class="drawingChoices">' +
          r.choices
            .map(
              (x, i) =>
                '<button data-choice="' +
                i +
                '" ' +
                (r.paused ? 'disabled' : '') +
                '><span>' +
                esc(x.category) +
                ' · ' +
                ['', 'Facile', 'Intermédiaire', 'Difficile'][x.level] +
                '</span>' +
                esc(x.word) +
                '</button>',
            )
            .join('') +
          '</div><p>À la fin du chrono, le jeu choisit pour toi.</p>'
      else
        h +=
          '<div class="myToy">' +
          portrait(actor) +
          '</div><p>Regarde la TV et réponds sur ton téléphone.</p>'
    }
    if (r.phase === 'Décompte') h += '<div class="giant" id="clock"></div>'
    if (play || r.phase === 'Résultats') {
      if (play) h += dial(r)
      h +=
        '<h2 class="prompt">' +
        (r.mode === 'Dessin' && !mine ? 'Devine le dessin' : esc(r.title)) +
        '</h2>'
      if (play && ['Mime', 'Dessin', 'Défi', 'Bombe', 'Bluff'].includes(r.mode))
        h += '<p>Au tour de ' + esc(actor?.name) + '</p>'
      if (play && r.mode === 'Dessin' && !mine)
        h +=
          '<p id="drawingHint" aria-live="polite">' +
          esc(r.hint || 'Premier indice après 20 secondes') +
          '</p>'
      if (r.secret) h += '<p>🤫 ' + esc(r.secret) + '</p>'
      if (play && r.mode === 'Dessin' && (tv || mine))
        h += '<canvas id="pad" width="600" height="360"></canvas>'
      if (play && r.mode === 'Dessin') {
        if (mine)
          h +=
            '<div class="inks">' +
            inks
              .map(
                (color, i) =>
                  '<button aria-label="' +
                  ['Noir', 'Rouge', 'Bleu', 'Vert', 'Jaune', 'Gomme'][i] +
                  '" data-ink="' +
                  i +
                  '" aria-pressed="' +
                  (pen === i) +
                  '" style="background:' +
                  color +
                  '">' +
                  (i === 5 ? '🧽' : '') +
                  '</button>',
              )
              .join('') +
            '<button id="wipe">Effacer</button></div>'
        else if (!tv)
          h +=
            '<form id="guess"><label for="proposal">Regarde le dessin sur la TV</label><p><input id="proposal" maxlength="70" autocomplete="off" placeholder="Ta réponse" required></p><button>Deviner</button><p id="feedback" aria-live="polite"></p></form>'
      }
      if (r.options.length) {
        h +=
          '<div class="grid">' +
          r.options
            .map(
              (x, i) =>
                '<button data-i="' +
                i +
                '" class="' +
                (r.answer === i ? 'picked ' : '') +
                (r.correct === i ? 'right' : '') +
                '" ' +
                (!play ||
                tv ||
                !!r.video ||
                r.paused ||
                r.answer !== undefined ||
                (r.mode === 'Bombe' && (!mine || x === me?.name))
                  ? 'disabled'
                  : '') +
                '>' +
                '<span class="letter">' +
                String.fromCharCode(65 + i) +
                '</span>' +
                esc(x) +
                '</button>',
            )
            .join('') +
          '</div>'
      } else if (play) {
        if (first) h += '<h3>⚡ ' + esc(first.name) + '</h3>'
        else if (!tv && !r.paused && r.mode !== 'Dessin')
          h += '<button class="red" data-i="0">⚡ Buzz !</button>'
        if (r.control && r.mode !== 'Dessin')
          a =
            '<p>Attribuer 100 points</p>' +
            r.players
              .map(
                (x, i) =>
                  '<button data-win="' + i + '">' + esc(x.name) + '</button>',
              )
              .join('') +
            '<button id="none">Personne</button>'
      }
      if (!play)
        h +=
          '<h2 class="verdict"><small>' +
          (Number.isInteger(r.correct) ? 'Bonne réponse' : 'Résultat') +
          '</small>✦ ' +
          esc(r.result) +
          '</h2>' +
          (tv
            ? board(r)
            : '<div class="myToy">' +
              portrait(me, me.gain ? 'happy' : 'sad') +
              '</div><h3>+' +
              me.gain +
              ' · ' +
              me.score +
              ' pts</h3>')
      else if (r.answer !== undefined) h += '<p>✓ Réponse enregistrée</p>'
    }
  }
  if (!tv && !lobby && !end && r.mission)
    h +=
      '<details><summary>🤫 Mission secrète</summary>' +
      esc(r.mission) +
      '</details>'
  if (
    !lobby &&
    !end &&
    r.phase !== 'Lecteur' &&
    r.phase !== 'Choix' &&
    r.phase !== 'Décompte' &&
    !play
  )
    h += '<small>SUITE DANS <span id="clock"></span> S</small>'
  if (r.paused)
    h =
      '<h2>⏸ Pause</h2><div class="nap">' +
      (tv ? r.players : [me])
        .slice(0, 8)
        .map((x) => portrait(x, 'sleep'))
        .join('') +
      '</div>' +
      h
  if (tv && play) h += contestants(r, previous)
  if (r.ranking && (play || r.phase === 'Décompte')) h = board(r) + h
  if (lobby && !tv)
    h +=
      '<small>🏆 ' +
      wins +
      ' victoire(s) · ' +
      Math.min(2, wins) +
      '/2 chapeaux débloqués</small>'
  if (
    end &&
    changed &&
    !tv &&
    me &&
    readLocal('reward') !== r.gameId &&
    me.score > 0 &&
    me.score === Math.max(...r.players.map((x) => x.score))
  ) {
    writeLocal('reward', r.gameId)
    wins++
    try {
      localStorage.setItem('hoho-wins', String(wins))
    } catch {}
    if (wins <= 2)
      h +=
        '<p>🎁 ' +
        (wins === 1 ? 'Auréole dorée' : 'Diadème de glace') +
        ' débloqué dans les chapeaux pour ta prochaine connexion !</p>'
  }
  if (r.saveFailed && r.control)
    h += '<p class="saveWarning">⚠ Sauvegarde indisponible</p>'
  if (lobby && !tv)
    h = '<button id="editToy" class="quiet">Modifier mon avatar</button>' + h
  if (r.phase === 'Introduction') h = introduction(r)
  if (end) {
    h += honours(r) + '<p><a style="color:#ffdc91" href="/">Mes soirées</a></p>'
    saveNight(r)
  }
  const studio =
    play || ['Choix', 'Résultats', 'Décompte', 'Classement'].includes(r.phase)
  document.body.classList.toggle('studio', studio)
  document.body.classList.toggle('broadcast', studio && tv)
  view.classList.toggle('revealAnswer', changed && r.phase === 'Résultats')
  view.innerHTML = h
  if (tv && r.phase === 'Résultats' && !r.paused) {
    const boardEl = view.querySelector('.row')?.parentElement
    if (boardEl) {
      const recap = document.createElement('div')
      recap.className = 'recap'
      while (view.firstChild !== boardEl) recap.append(view.firstChild)
      view.prepend(recap)
      boardEl.className = 'scores'
    }
  }
  if (tv && lobby && previous?.phase === 'Salon')
    for (const el of view.querySelectorAll('.guest')) {
      if (!previous.players.some((x) => x.id === el.dataset.player))
        el.classList.add('newGuest')
    }
  if (tv && lobby) {
    toys.stage([...view.querySelectorAll('.resident')])
    click('enlarge', () => {
      $('largeQR').querySelector('div').innerHTML =
        $('enlarge').innerHTML + '<h2>' + r.code + '</h2>'
      $('largeQR').showModal()
    })
  }
  click('editToy', () => {
    editing = true
    avatar = me.avatar
    $('room').hidden = true
    $('code').value = r.code
    $('name').value = me.name
    $('login').querySelector('.credentials').hidden = true
    $('ready').textContent = 'Valider ma tenue'
    join()
  })
  click('souvenir', () => photo(r))
  if (end && changed && !reduced())
    view.querySelector('.winners')?.classList.add('reveal')
  view.dataset.phase = r.phase
  if (changed && end) celebrate()
  if ($('guess'))
    $('guess').onsubmit = (e) => {
      e.preventDefault()
      if (!r.paused && $('proposal').value.trim())
        s.emit('guess', { text: $('proposal').value, step: r.step })
    }
  click('wipe', () => {
    if (!r.paused) {
      draw([])
      s.emit('line', [])
    }
  })
  view.querySelectorAll('[data-ink]').forEach(
    (b) =>
      (b.onclick = () => {
        pen = +b.dataset.ink
        view
          .querySelectorAll('[data-ink]')
          .forEach((el) => el.setAttribute('aria-pressed', el === b))
      }),
  )
  $('actions').innerHTML = a
  canvas(old, mine)
  timer()
  click('pairTV', () => {
    if (r.remote) {
      showPanel('remote')
    } else $('linkPhone').showModal()
  })
  click('pair', () =>
    s.emit('pair', prompt('Code organisateur affiché sur la TV')),
  )
  click('launch', () => s.emit('launch'))
  click('manualYT', () => ctrl('manualYT'))
  click('reset', () => ctrl('reset'))
  click('none', () => ctrl('winner'))
  rankMotion(r, changed)
})
view.onclick = (e) => {
  const choice = e.target.closest('[data-choice]')
  if (choice)
    return s.emit('chooseDrawing', {
      step: state.step,
      index: +choice.dataset.choice,
    })
  const b = e.target.closest('[data-fun]')
  if (b && !b.disabled) {
    s.emit('fun', { kind: b.dataset.fun, target: b.dataset.target })
    const buttons = view.querySelectorAll('[data-fun]')
    buttons.forEach((el) => (el.disabled = true))
    setTimeout(() => buttons.forEach((el) => (el.disabled = false)), 1000)
  }
  if (e.target.dataset.i !== undefined) {
    navigator.vibrate?.(35)
    s.emit('answer', { step: state.step, i: +e.target.dataset.i })
  }
}
$('actions').onclick = (e) => {
  const i = e.target.dataset.win
  if (i !== undefined) ctrl('winner', state.players[i].id)
}
s.on('notice', (msg) => alert(msg))
function closed() {
  toys.stage()
  document.body.classList.remove('chalet')
  forgetSeat()
  view.classList.remove('drawing')
  document.querySelector('main').innerHTML =
    '<section id="room"><h2>Connexion terminée</h2><a href="/" style="color:white">Retour à l’accueil</a></section>'
}
s.on('closed', closed)
const banner = document.createElement('div')
banner.style.cssText =
  'position:fixed;inset:0;z-index:100;background:#081632dc;place-content:center;color:white;padding:2rem'
banner.textContent =
  'Connexion interrompue · Reconnexion en cours… Garde cette page ouverte.'
document.body.append(banner)
banner.hidden = true
s.on('ticket', (token) => {
  s.auth = { resume: token }
  if (state) rememberSeat()
  banner.hidden = true
})
s.on('connect', () => {
  if (!s.auth.resume) banner.hidden = true
})
s.on('expired', () => {
  banner.hidden = true
  forgetSeat()
  location.reload()
})
function retry() {
  banner.hidden = false
}
s.on('disconnect', (reason) => {
  if (reason === 'io server disconnect') closed()
  else retry()
})
s.on('connect_error', retry)
let clipList = [],
  ytPlayer,
  ytId,
  ytLoading
function clipHistory() {
  try {
    const a = JSON.parse(localStorage.getItem('hoho-recent'))
    return Array.isArray(a) ? a : []
  } catch {
    return []
  }
}
function youtubeConfig() {
  return {
    categories: [...document.querySelectorAll('#ytCats input:checked')].map(
      (b) => b.value,
    ),
    from: +$('ytFrom').value,
    to: +$('ytTo').value,
    count: +$('ytCount').value,
    artist: $('ytArtist').value.trim(),
    history: clipHistory(),
    byArtist: $('ytQuestion').value === 'artist',
  }
}
function countClips() {
  const c = youtubeConfig(),
    n = clipList.filter(
      (t) =>
        (!c.categories.length || c.categories.includes(t.category)) &&
        t.year >= c.from &&
        t.year <= c.to &&
        t.artist.toLowerCase().includes(c.artist.toLowerCase()),
    ).length
  $('ytTotal').textContent =
    n +
    ' clips disponibles · ' +
    Math.min(n, c.count) +
    ' en jeu · Les clips les moins récemment joués sur cette TV passent en priorité.'
}
$('ytSetup').oninput = countClips
fetch('/clips')
  .then((r) => r.json())
  .then((list) => {
    clipList = list
    for (const name of new Set(list.map((t) => t.category))) {
      const l = document.createElement('label'),
        b = document.createElement('input')
      b.type = 'checkbox'
      b.value = name
      l.append(b, name)
      $('ytCats').append(l)
    }
    countClips()
  })
  .catch(() => {
    $('ytTotal').textContent = 'Sélection indisponible.'
  })
function loadYoutube() {
  if (window.YT?.Player) return Promise.resolve()
  if (ytLoading) return ytLoading
  ytLoading = new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = resolve
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = reject
    document.head.append(script)
    setTimeout(() => reject(Error('timeout')), 12000)
  })
  return ytLoading
}
click('ytSkip', () => {
  if (state.paused) ctrl('pause')
  ctrl('skip')
})
async function syncYoutube(r) {
  const box = $('ytBox'),
    id = r.video?.id
  if (!box) return
  if (id === ytId) {
    if (id && r.paused) ytPlayer?.pauseVideo?.()
    return
  }
  ytId = id
  ytPlayer?.destroy?.()
  ytPlayer = null
  box.hidden = !id
  if (!id) return
  $('ytExternal').href = 'https://www.youtube.com/watch?v=' + id + '&t=35s'
  const tip = $('ytTip')
  tip.textContent = 'Chargement du lecteur YouTube…'
  const placeholder = document.createElement('div')
  document.getElementById('ytPlayer')?.remove()
  placeholder.id = 'ytPlayer'
  box.prepend(placeholder)
  try {
    await loadYoutube()
    if (ytId !== id) return
    ytPlayer = new YT.Player(placeholder, {
      width: '100%',
      height: 245,
      videoId: id,
      playerVars: { playsinline: 1, origin: location.origin, start: 35 },
      events: {
        onReady: () => {
          tip.textContent =
            'Appuie sur ▶ pour lancer les 15 secondes. Garde le lecteur visible.'
        },
        onStateChange: (e) => {
          if (ytId !== id) return
          if (e.data === YT.PlayerState.PLAYING) {
            if (state.phase === 'Lecteur') s.emit('playing', state.step)
            else if (state.paused) ctrl('pause')
            tip.textContent =
              'Lecture en cours · ' + r.video.artist + ' — ' + r.video.title
          }
          if (
            e.data === YT.PlayerState.PAUSED &&
            state.phase === 'Jeu' &&
            !state.paused
          )
            ctrl('pause')
          if (e.data === YT.PlayerState.ENDED && state.phase === 'Jeu')
            ctrl('next')
        },
        onError: (e) => {
          tip.textContent =
            'Intégration indisponible (' +
            e.data +
            '). Ouvre YouTube ci-dessous, puis lance le chrono sur la TV et arrête la vidéo après la manche.'
        },
      },
    })
  } catch {
    ytLoading = null
    tip.textContent =
      'Lecteur inaccessible. Vérifie la connexion ou passe ce clip.'
  }
}

function reduced() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}
s.on('miss', () => {
  if (!$('proposal')) return
  $('feedback').textContent = 'Essaie encore !'
  $('proposal').select()
})
function spark(x, y, content, frames, duration, color) {
  const el = document.createElement('span')
  el.className = 'spark'
  el.setAttribute('aria-hidden', 'true')
  el.textContent = content
  Object.assign(el.style, { left: x + 'px', top: y + 'px', color })
  document.body.append(el)
  el.animate(frames, { duration, fill: 'both' }).onfinish = () => el.remove()
}
function burst(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n,
      d = 40 + Math.random() * 100
    spark(
      x,
      y,
      i % 3 ? '✦' : '●',
      [
        { transform: 'scale(.1)' },
        {
          transform:
            'translate(' +
            Math.cos(a) * d +
            'px,' +
            Math.sin(a) * d +
            'px) scale(.5)',
          opacity: 0,
        },
      ],
      900,
      ['#ffdd72', '#fe6480', '#79f3ff'][i % 3],
    )
  }
}
function celebrate(force = false) {
  if (reduced()) return
  for (let i = 0; i < 8; i++)
    setTimeout(() => {
      if (!force && !document.body.classList.contains('win')) return
      burst(
        innerWidth * (i % 2 ? 0.83 : 0.17),
        innerHeight * (0.14 + Math.random() * 0.42),
        20,
      )
      for (let j = 0; j < 10; j++)
        spark(
          Math.random() * innerWidth,
          -40,
          '▰',
          [
            { transform: 'rotate(0)' },
            { transform: 'translate(40px,110vh) rotate(680deg)' },
          ],
          1900 + Math.random() * 1300,
          ['#facc55', '#77eee4', '#ff5176'][j % 3],
        )
    }, i * 420)
}
s.on('fun', ({ kind, from, target }) => {
  if (state?.phase !== 'Salon') return
  const name = (id) => state.players.find((x) => x.id === id)?.name
  const symbol = { snow: '❄️', heart: '❤️', clap: '👏', laugh: '😂' }[kind]
  const msg = name(from) + ' ' + symbol + (target ? ' → ' + name(target) : '')
  if (!tv) {
    if ($('feedback')) $('feedback').textContent = msg
    return
  }
  const guest = (id) =>
    [...view.querySelectorAll('.guest')].find((x) => x.dataset.player === id)
  const start = guest(from),
    end = guest(target)
  if (!start) return
  const note = document.createElement('div')
  note.className = 'funNote'
  note.textContent = msg
  document.querySelector('.funNote')?.remove()
  document.body.append(note)
  setTimeout(() => note.remove(), 1550)
  if (reduced()) return
  const center = (el) => {
    const b = el.getBoundingClientRect()
    return [b.left + b.width / 2, b.top + b.height / 2]
  }
  start.waveAt = performance.now()
  const [x, y] = center(start)
  if (!end)
    return spark(
      x,
      y,
      symbol,
      [
        { transform: 'scale(.6)' },
        { transform: 'translateY(-105px) scale(2)', opacity: 0 },
      ],
      1500,
    )
  const [u, v] = center(end)
  spark(
    x,
    y,
    '⚪',
    [
      { transform: 'translate(0,0)' },
      {
        transform:
          'translate(' + (u - x) / 2 + 'px,' + ((v - y) / 2 - 75) + 'px)',
      },
      { transform: 'translate(' + (u - x) + 'px,' + (v - y) + 'px)' },
    ],
    520,
  )
  setTimeout(() => {
    burst(u, v, 8)
    end.hitAt = performance.now()
    end.animate(
      [
        { transform: 'rotate(-14deg)' },
        { transform: 'rotate(14deg)' },
        { transform: 'none' },
      ],
      350,
    )
  }, 520)
})

setInterval(() => {
  if (state && s.connected && s.auth.resume) rememberSeat()
}, 60000)
function rememberSeat() {
  const seat = {
    token: s.auth.resume,
    time: Date.now(),
    code: state.code,
    host: tv,
  }
  writeLocal('seat-' + (tv ? 'tv' : state.code), seat)
  writeLocal('last', seat)
}
function forgetSeat() {
  const key = tv ? 'tv' : state?.code || resumeKey
  if (readLocal('seat-' + key)?.token === s.auth.resume)
    writeLocal('seat-' + key, null)
  if (readLocal('last')?.token === s.auth.resume) writeLocal('last', null)
  s.auth = {}
}
const lastSeat = readLocal('last')
if (!resume && lastSeat && Date.now() - lastSeat.time < 7200000 && !code) {
  $('returnGame').innerHTML =
    '<button id="recover">Reprendre le salon ' +
    esc(lastSeat.code) +
    '</button>'
  click('recover', () => {
    if (!lastSeat.host)
      location.assign('/?code=' + encodeURIComponent(lastSeat.code))
    else location.reload()
  })
}
function desk(r) {
  const lobby = r.phase === 'Salon'
  const running = !lobby && r.phase !== 'Podium'
  const desk = $('desk')
  if (
    desk.contains(document.activeElement) &&
    desk.dataset.phase === r.phase &&
    document.activeElement.matches('select,input')
  )
    return
  desk.dataset.phase = r.phase
  desk.innerHTML =
    (lobby
      ? '<p><input id="family" placeholder="Nom de la famille" maxlength="40" value="' +
        esc(r.family || '') +
        '"><button id="setFamily">Valider</button><button id="lock">' +
        (r.locked ? 'Déverrouiller' : 'Verrouiller') +
        ' le salon</button></p>'
      : '') +
    (r.phase !== 'Podium'
      ? '<p><label>Temps du quiz <select id="seconds">' +
        [10, 15, 20, 30, 45, 60]
          .map(
            (n) =>
              '<option ' +
              ((r.seconds || 20) === n ? 'selected' : '') +
              ' value="' +
              n +
              '">' +
              n +
              ' s</option>',
          )
          .join('') +
        '</select></label></p>'
      : '') +
    (running
      ? '<p><select aria-label="Joueur" id="who">' +
        r.players
          .map(
            (x) =>
              '<option value="' +
              esc(x.id) +
              '">' +
              esc(x.name) +
              ' · ' +
              x.score +
              '</option>',
          )
          .join('') +
        '</select> <input aria-label="Points à ajouter ou retirer" id="delta" type="number" min="-10000" max="10000" value="50"><button id="points">Ajuster les points</button></p><p><label>Après ce tour <select id="extra">' +
        [
          'Quiz',
          'Dessin',
          'Vote',
          'Cadeaux',
          'Mime',
          'Buzzer',
          'Défi',
          'Finale',
        ]
          .map((x) => '<option>' + x + '</option>')
          .join('') +
        '</select></label> <input id="many" type="number" min="1" max="10" value="1" aria-label="Nombre de tours"><button id="insert">Ajouter</button></p>'
      : '') +
    '<button id="fire">🎆 Feu d’artifice</button><button id="night">' +
    (r.midnight ? 'Désactiver' : 'Activer') +
    ' le décompte de minuit</button>'
  click('lock', () => ctrl('lock'))
  click('setFamily', () => ctrl('family', $('family').value))
  click('fire', () => ctrl('fire'))
  click('night', () => ctrl('midnight'))
  if ($('seconds'))
    $('seconds').onchange = () => ctrl('seconds', +$('seconds').value)
  click('points', () => {
    if ($('delta').reportValidity())
      ctrl('points', { id: $('who').value, delta: +$('delta').value })
  })
  click('insert', () => {
    if ($('many').value && $('many').reportValidity())
      ctrl('program', $('extra').value + ':' + $('many').value)
  })
}
s.on('fire', () => celebrate(true))
let midnightDay = ''
function countMidnight() {
  const el = $('midnight'),
    now = new Date(),
    next = new Date(now)
  next.setHours(24, 0, 0, 0)
  const left = Math.ceil((next - now) / 1000)
  const midnight =
    now.getHours() === 0 && now.getMinutes() === 0 && now.getSeconds() < 10
  el.hidden = !state?.midnight || (!midnight && left > 60)
  if (el.hidden) return
  el.textContent = midnight
    ? now.getMonth() === 0 && now.getDate() === 1
      ? 'Bonne année !'
      : 'Joyeux Noël !'
    : 'Minuit dans ' + left + ' s'
  if (midnight && midnightDay !== now.toDateString()) {
    midnightDay = now.toDateString()
    celebrate(true)
  }
}
function chalet(r, url) {
  const n = r.players.length
  const cast = n ? r.players : [{ name: '', avatar: '001003' }]
  const rows = Math.ceil(cast.length / 10)
  const cols = Math.ceil(cast.length / rows)
  const lights = [
    [4, 20],
    [9, 17],
    [12, 26],
    [4, 32],
    [8, 43],
    [14, 39],
    [16, 52],
    [6, 55],
    [26, 13],
    [37, 8],
    [54, 4],
    [67, 10],
    [80, 15],
    [91, 14],
    [94, 31],
    [98, 34],
  ]
  const glow =
    '<div class="glow" aria-hidden="true">' +
    lights
      .map(
        ([x, y], i) =>
          '<span style="left:' +
          x +
          '%;top:' +
          y +
          '%;animation-delay:-' +
          i * 0.63 +
          's"></span>',
      )
      .join('') +
    Array.from(
      { length: 16 },
      (_, i) =>
        '<em style="left:' +
        (90 + (i % 7)) +
        '%;animation-delay:-' +
        i * 0.61 +
        's"></em>',
    ).join('') +
    '</div>'
  return (
    glow +
    '<div class="invitation">' +
    (r.locked
      ? ''
      : '<button id="enlarge" aria-label="Agrandir le QR code"><img alt="QR code du salon" src="/qr?url=' +
        encodeURIComponent(url) +
        '"></button>') +
    '<div class="welcome"><div class="eyebrow">✦　' +
    (r.family ? esc(r.family) : 'LE GRAND RÉVEILLON') +
    '　✦</div><div class="headline">' +
    (r.locked ? 'Salon privé' : 'Rejoins la fête !') +
    '</div><h2>' +
    r.code +
    '</h2><div class="address">' +
    (r.locked
      ? 'Inscriptions fermées'
      : 'Scanne le QR code ou va sur <b>' + esc(location.host) + '</b>') +
    '</div></div></div>' +
    '<div class="floor ' +
    (n > 10 ? 'crowd' : '') +
    '" style="--rows:' +
    rows +
    ';--cols:' +
    cols +
    '">' +
    cast
      .map(
        (x, i) =>
          '<div class="resident ' +
          (n ? 'guest' : 'mascot') +
          '" data-toy="' +
          esc(x.avatar) +
          '" data-player="' +
          esc(x.id) +
          '" style="--i:' +
          i +
          '">' +
          (n ? '<b>' + esc(x.name) + '</b>' : '') +
          portrait(x) +
          '</div>',
      )
      .join('') +
    '</div>' +
    '<div class="attendance"><span></span>' +
    n +
    (n > 1 ? ' joueurs' : ' joueur') +
    ' / 30</div>'
  )
}
function showPanel(which) {
  const room = $('room')
  room.dataset.panel = which
  $('remote').open = which === 'remote'
  $('shade').hidden = !which
  if (which === 'settings') $('settings').scrollTop = 0
}
click('programTV', () => showPanel('settings'))
click('managerTV', () => showPanel('remote'))
click('shade', () => showPanel(''))
click('doneTV', () => showPanel(''))
click('startTV', () => $('settings').requestSubmit())
click('closeQR', () => $('largeQR').close())
$('remote').addEventListener('toggle', () => {
  if (!$('remote').open && $('room').dataset.panel === 'remote') showPanel('')
})
document.addEventListener('keydown', (e) => {
  if (
    e.key === 'Escape' &&
    !document.querySelector('dialog[open]') &&
    $('room').classList.contains('lobby')
  )
    showPanel('')
})
function introduction(r) {
  return (
    '<div class="opening"><small>✦ HO HO SHOW ✦</small><h2>' +
    esc(r.family || 'Que la fête commence !') +
    '</h2><div class="cast">' +
    r.players
      .map(
        (x, i) =>
          '<div style="animation-delay:' +
          (2 + i * 1.35 - (r.duration - r.left) / 1000) +
          's">' +
          portrait(x, 'happy') +
          '<h3>' +
          esc(x.name) +
          '</h3></div>',
      )
      .join('') +
    '</div></div><small>SUITE DANS <span id="clock"></span> S</small>'
  )
}
function honours(r) {
  const awards = [
    ['fast', '⚡ L’éclair'],
    ['correct', '🧠 Le cerveau'],
    ['gifts', '🍀 Le chanceux'],
    ['cheers', '😂 Le clown'],
    ['snow', '❄️ Le sniper'],
    ['climb', '📈 La remontada'],
  ]
  let html = ''
  for (const [key, label] of awards) {
    const list = r.players
      .filter((p) => p.stats?.[key] > 0)
      .sort((a, b) => (a.stats[key] - b.stats[key]) * (key === 'fast' ? 1 : -1))
    if (!list.length) continue
    const n = list[0].stats[key]
    html +=
      '<div><small>' +
      label +
      '</small>' +
      list
        .filter((x) => x.stats[key] === n)
        .map((x) => esc(x.name))
        .join(' · ') +
      '<br><b>' +
      (key === 'fast' ? (n / 1000).toFixed(2) + ' s' : n) +
      '</b></div>'
  }
  return (
    '<button class="red" id="souvenir">Télécharger la photo souvenir</button><div class="awards">' +
    html +
    '</div>'
  )
}
function saveNight(r) {
  const nights = readLocal('history', []).filter((n) => n.gameId !== r.gameId)
  nights.unshift({
    gameId: r.gameId,
    started: r.started,
    family: r.family,
    players: r.players.map(({ name, avatar, score }) => ({
      name,
      avatar,
      score,
    })),
  })
  writeLocal('history', nights.slice(0, 20))
}
const nights = readLocal('history', [])
if (nights.length) {
  $('history').hidden = false
  $('archives').innerHTML = nights
    .map(
      (r, i) =>
        '<details><summary>' +
        esc(r.family || 'Ho Ho Show') +
        ' · ' +
        new Date(r.started).toLocaleString('fr-FR') +
        '</summary>' +
        board(r) +
        '<button data-photo="' +
        i +
        '">Photo souvenir</button></details>',
    )
    .join('')
  $('archives').onclick = (e) => {
    if (e.target.dataset.photo !== undefined)
      photo(nights[e.target.dataset.photo])
  }
}
async function photo(r) {
  const list = [...r.players].sort((a, b) => b.score - a.score)
  const c = document.createElement('canvas'),
    ctx = c.getContext('2d')
  const cols = Math.min(5, Math.max(1, list.length)),
    w = (c.width = 1600),
    h = (c.height = 390 + Math.ceil(list.length / cols) * 416)
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#081530')
  sky.addColorStop(1, '#14555b')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = '#e3b675'
  ctx.lineWidth = 4
  ctx.strokeRect(26, 26, w - 52, h - 52)
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = '#fffcde66'
    ctx.beginPath()
    ctx.arc((i * 233) % w, (i * i * 127) % h, 1 + (i % 4), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.textAlign = 'center'
  function label(t, x, y, size, color = '#ffedbd', max = 1440) {
    ctx.fillStyle = color
    ctx.font = 'bold ' + size + 'px Georgia'
    ctx.fillText(t, x, y, max)
  }
  label('✦  HO HO SHOW  ✦', 800, 105, 38)
  label(r.family || 'Souvenir du réveillon', 800, 205, 83)
  label(
    new Date(r.started).toLocaleDateString('fr-FR', { dateStyle: 'long' }),
    800,
    269,
    36,
    '#ffffff',
  )
  await Promise.all(
    list.map(async (x, i) => {
      const img = new Image()
      const tmp = document.createElement('div')
      tmp.innerHTML = portrait(x, 'happy')
      img.src = tmp.querySelector('img').src
      await img.decode()
      const row = Math.floor(i / cols),
        count = Math.min(cols, list.length - row * cols)
      const px = 800 + ((i % cols) - (count - 1) / 2) * 300,
        py = 320 + row * 416
      ctx.drawImage(img, px - 125, py, 250, 278)
      label(i + 1 + ' · ' + x.name, px, py + 315, 32, '#fff', 288)
      label(x.score + ' pts', px, py + 362, 34, '#ffd582')
    }),
  )
  const link = document.createElement('a')
  link.download =
    'Ho-Ho-Show-' + new Date(r.started).toLocaleDateString('sv-SE') + '.png'
  link.href = c.toDataURL('image/png')
  link.click()
}

function dial(r) {
  const count = r.players.filter((p) => p.done).length
  const total = r.players.length - Number(r.mode === 'YouTube')
  return (
    '<div class="timeLine"><div id="dial"><b id="clock"></b></div>' +
    (r.options.length && r.mode !== 'Bombe'
      ? '<span>' + count + ' / ' + total + ' réponses</span>'
      : '') +
    '</div>'
  )
}
function contestants(r, previous) {
  const cols = Math.min(15, r.players.length)
  return (
    '<div class="lineup" style="--cols:' +
    cols +
    '">' +
    r.players
      .map((p) => {
        const just =
          p.done &&
          previous?.step === r.step &&
          !previous?.players.find((old) => old.id === p.id)?.done
        return (
          '<div class="contender ' +
          (p.done ? 'answered ' : '') +
          (just ? 'signal' : '') +
          '">' +
          portrait(p) +
          '<span>' +
          esc(p.name) +
          '</span>' +
          (p.done ? '<b>✓</b>' : '') +
          '</div>'
        )
      })
      .join('') +
    '</div>'
  )
}
function rankMotion(r, changed) {
  if (r.phase === 'Salon') positions.clear()
  if (!changed && !r.ranking) return
  const order = [...r.players].sort((a, b) => b.score - a.score)
  const rows = Array.from(view.querySelectorAll('.row'))
  if (!reduced() && r.phase === 'Résultats')
    rows.forEach((row, i) => {
      const old = positions.get(row.dataset.id)
      if (old == null || old === i || !rows[old]) return
      const delta = rows[old].offsetTop - row.offsetTop
      if (old > i) {
        row.classList.add('passing')
        row
          .querySelector('span')
          .insertAdjacentHTML('beforeend', '<em>↑ ' + (old - i) + '</em>')
      }
      row.animate(
        [
          { transform: 'translateY(' + delta + 'px)' },
          {
            transform:
              'translateY(' +
              delta * 0.5 +
              'px) translateX(' +
              (old > i ? -12 : 12) +
              'px)',
          },
          { transform: 'none' },
        ],
        {
          duration: 900,
          delay: 650,
          fill: 'backwards',
          easing: 'cubic-bezier(.33,0,.2,1)',
        },
      )
    })
  positions = new Map(order.map((p, i) => [p.id, i]))
}
