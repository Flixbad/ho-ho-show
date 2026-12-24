'use strict'
const $ = (id) => document.getElementById(id)
let secret = '',
  tracks = [],
  selected,
  page = 0,
  localURL,
  context
const fields = [
  'title',
  'artist',
  'work',
  'category',
  'year',
  'level',
  'source',
  'cover',
]
const normalize = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
const state = (t) =>
  !t.enabled ? 'Masqué' : t.stream || t.hasAudio ? 'Jouable' : 'À compléter'
function notice(t) {
  $('msg').textContent = t
}
function action(id, fn) {
  $(id).onclick = async (e) => {
    e.preventDefault()
    notice('')
    $(id).disabled = true
    try {
      await fn()
    } catch (err) {
      notice(err.message)
    } finally {
      $(id).disabled = false
    }
  }
}
async function request(path, data, type) {
  const r = await fetch('/private/' + path, {
    method: data === undefined ? 'GET' : 'POST',
    headers: {
      'X-HoHo-Key': secret,
      ...(type ? { 'Content-Type': type } : {}),
    },
    body: data,
    redirect: 'error',
    cache: 'no-store',
  })
  if (!r.ok) {
    if (r.status === 401) throw Error('Code incorrect.')
    if (r.status === 409) throw Error('Aucun changement ou morceau protégé.')
    const reason = await r.json().catch(() => ({}))
    throw Error(reason.error || 'Échec de la requête (' + r.status + ').')
  }
  return type === undefined && path.startsWith('audio/') ? r.blob() : r.json()
}
function filtered() {
  const term = normalize($('q').value)
  return tracks.filter(
    (t) =>
      (!term ||
        normalize([t.title, t.artist, t.work].join(' ')).includes(term)) &&
      (!$('filter').value || $('filter').value === t.category) &&
      (!$('ytFilter').value || $('ytFilter').value === linkState(t)) &&
      (!$('status').value || $('status').value === state(t)),
  )
}
function render() {
  const rows = filtered()
  const pages = Math.max(1, Math.ceil(rows.length / 12))
  page = Math.max(0, Math.min(pages - 1, page))
  $('page').textContent = page + 1 + ' / ' + pages
  $('total').textContent = rows.length + ' résultat(s)'
  $('prev').disabled = !page
  $('next').disabled = page === pages - 1
  $('results').replaceChildren()
  for (const t of rows.slice(page * 12, page * 12 + 12)) {
    const b = document.createElement('button'),
      label = document.createElement('div'),
      detail = document.createElement('span'),
      tag = document.createElement('b')
    label.textContent = t.title
    detail.textContent = [t.artist, t.category, t.year]
      .filter(Boolean)
      .join(' · ')
    label.append(detail)
    tag.textContent = state(t) + (t.ytId ? ' · YT ' + linkState(t) : '')
    b.append(label, tag)
    if (selected?.id === t.id) b.className = 'active'
    b.onclick = () => openTrack(t, true)
    $('results').append(b)
  }
}
async function load(id) {
  tracks = await request('list')
  const cats = [...new Set(tracks.map((t) => t.category))].sort((a, b) =>
    a.localeCompare(b, 'fr'),
  )
  const old = $('filter').value
  $('filter').replaceChildren(new Option('Toutes les catégories', ''))
  $('cats').replaceChildren()
  for (const x of cats) {
    $('filter').add(new Option(x, x))
    $('cats').append(new Option(x, x))
  }
  if (cats.includes(old)) $('filter').value = old
  $('stats').textContent =
    tracks.length +
    ' fiches · ' +
    tracks.filter((t) => state(t) === 'Jouable').length +
    ' jouables · ' +
    cats.length +
    ' catégories'
  $('auth').hidden = true
  $('panel').hidden = false
  openTrack(tracks.find((t) => t.id === id) || tracks[0] || {})
}
function local(blob) {
  if (localURL) URL.revokeObjectURL(localURL)
  $('player').src = localURL = URL.createObjectURL(blob)
}
async function openTrack(t, jump = false) {
  selected = t
  showLink()
  render()
  $('heading').textContent = t.id ? 'Fiche du morceau' : 'Nouveau morceau'
  for (const k of fields) $(k).value = t[k] ?? (k === 'level' ? 1 : '')
  $('enabled').checked = t.enabled !== 0
  $('visit').hidden = !t.source
  $('visit').href = t.source || '#'
  $('coverImg').hidden = !t.cover
  if (t.cover) $('coverImg').src = t.cover
  $('clip').hidden = !t.id
  $('local').hidden = !!t.stream
  $('file').value = ''
  $('start').value = t.startSec || 0
  $('seconds').value = t.seconds || 20
  const a = $('player')
  a.pause()
  a.removeAttribute('src')
  a.load()
  $('info').textContent = t.stream
    ? 'Enregistrement Wikimedia Commons'
    : t.hasAudio
      ? 'Extrait enregistré · ' + t.seconds + ' s'
      : 'Aucun extrait. Choisis un fichier audio.'
  if (jump && innerWidth < 851) $('editor').scrollIntoView()
  if (t.stream) a.src = t.stream
  else if (t.hasAudio)
    try {
      const blob = await request('audio/' + t.id)
      if (selected === t) local(blob)
    } catch (err) {
      notice(err.message)
    }
}
$('auth').onsubmit = async (e) => {
  e.preventDefault()
  secret = $('key').value.trim()
  notice('Connexion…')
  try {
    await load()
    $('key').value = ''
    notice('')
  } catch (err) {
    secret = ''
    notice(err.message)
  }
}
$('logout').onclick = () => {
  secret = ''
  location.reload()
}
$('new').onclick = () => openTrack({}, true)
$('prev').onclick = () => {
  page--
  render()
}
$('next').onclick = () => {
  page++
  render()
}
for (const id of ['filter', 'status', 'q', 'ytFilter'])
  $(id).oninput = () => {
    page = 0
    render()
  }
$('edit').onsubmit = async (e) => {
  e.preventDefault()
  const t = { id: selected.id, enabled: $('enabled').checked }
  for (const k of fields) t[k] = $(k).value
  try {
    const saved = await request('track', JSON.stringify(t), 'application/json')
    await load(saved.id)
    notice('Fiche enregistrée.')
  } catch (err) {
    notice(err.message)
  }
}
action('import', async () => {
  const file = $('csv').files[0]
  if (!file) throw Error('Choisis un CSV.')
  const r = await request('import', await file.text(), 'text/csv')
  await load()
  notice(r.count + ' nouvelles fiches · ' + r.duplicates + ' doublons ignorés.')
})
async function cut(file, start, duration) {
  if (!file) throw Error('Choisis un fichier audio.')
  if (
    !Number.isInteger(start) ||
    start < 0 ||
    !Number.isInteger(duration) ||
    duration < 5 ||
    duration > 20
  )
    throw Error('Utilise des secondes entières et une durée de 5 à 20 s.')
  context ??= new AudioContext()
  const decoded = await context.decodeAudioData(await file.arrayBuffer())
  duration = Math.min(duration, Math.floor(decoded.duration - start))
  if (duration < 5)
    throw Error('Moins de cinq secondes disponibles après ce point.')
  const rate = 22050,
    n = rate * duration
  const offline = new OfflineAudioContext(1, n, rate),
    src = offline.createBufferSource()
  src.buffer = decoded
  src.connect(offline.destination)
  src.start(0, start, duration)
  const samples = (await offline.startRendering()).getChannelData(0)
  const out = new ArrayBuffer(44 + n * 2),
    view = new DataView(out)
  function tag(i, s) {
    for (let j = 0; j < s.length; j++) view.setUint8(i + j, s.charCodeAt(j))
  }
  tag(0, 'RIFF')
  tag(8, 'WAVEfmt ')
  tag(36, 'data')
  for (const [i, x] of [
    [4, 36 + n * 2],
    [16, 16],
    [24, rate],
    [28, rate * 2],
    [40, n * 2],
  ])
    view.setUint32(i, x, true)
  for (const [i, x] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    view.setUint16(i, x, true)
  for (let i = 0; i < n; i++)
    view.setInt16(
      44 + 2 * i,
      Math.max(-1, Math.min(1, samples[i])) * 32767,
      true,
    )
  return new Blob([out], { type: 'audio/wav' })
}
function allowed() {
  if (!$('rights').checked)
    throw Error('Confirme que tu peux diffuser ces extraits.')
}
async function publish(t, file, start, duration) {
  allowed()
  const blob = await cut(file, start, duration)
  await request('audio/' + t.id + '?start=' + start, blob, 'audio/wav')
  t.hasAudio = 1
}
action('preview', async () => {
  local(await cut($('file').files[0], +$('start').value, +$('seconds').value))
  await $('player').play()
})
action('send', async () => {
  const t = selected
  if (t.hasAudio && !confirm('Remplacer cet extrait ?')) return
  await publish(t, $('file').files[0], +$('start').value, +$('seconds').value)
  await load(t.id)
  notice('Extrait publié.')
})
action('upload', async () => {
  allowed()
  const files = Array.from($('batch').files)
  if (!files.length) throw Error('Choisis des fichiers audio.')
  const log = $('batchLog')
  log.textContent = ''
  let count = 0
  for (const file of files) {
    const key = normalize(file.name.replace(/\.[^.]+$/, ''))
    const matches = tracks.filter(
      (t) =>
        normalize(t.title) === key || normalize(t.artist + t.title) === key,
    )
    try {
      if (matches.length !== 1) throw Error('Correspondance absente ou ambiguë')
      if (matches[0].hasAudio || matches[0].stream || !matches[0].enabled)
        throw Error('Déjà jouable ou masqué')
      await publish(matches[0], file, 0, 20)
      count++
      log.textContent += '✓ ' + file.name + '\n'
    } catch (e) {
      log.textContent += file.name + ' · ' + e.message + '\n'
    }
  }
  await load()
  notice(count + ' extrait(s) ajouté(s) sur ' + files.length)
})

const linkState = (t) =>
  !t.ytId ? 'Sans lien' : t.ytConfirmed ? 'Validé' : 'À valider'
const queryFor = (t) =>
  [t.artist, t.title].filter(Boolean).join(' ').slice(0, 120)
function lookup(query) {
  return request(
    'youtube-search',
    JSON.stringify({ query }),
    'application/json',
  )
}
function button(label, fn) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label
  b.onclick = async () => {
    b.disabled = true
    notice('')
    try {
      await fn()
    } catch (e) {
      notice(e.message)
    } finally {
      b.disabled = false
    }
  }
  return b
}
function youtubePage(id) {
  const a = document.createElement('a')
  a.textContent = 'Voir sur YouTube ↗'
  a.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(id)
  a.rel = 'noopener noreferrer'
  a.target = '_blank'
  return a
}
async function associate(t, id, operation) {
  const data = await request(
    'youtube-link',
    JSON.stringify({ track: t.id, video: id, operation, previous: t.ytId }),
    'application/json',
  )
  if (operation === 'verify') {
    notice(data.channel + ' · ' + data.title)
    return
  }
  const current = tracks.find((x) => x.id === t.id)
  current.ytId = operation === 'remove' ? null : id
  current.ytConfirmed = Number(operation === 'confirm')
  render()
  showLink()
}
function showLink() {
  const t = selected,
    box = $('ytLinked')
  $('ytStats').textContent =
    tracks.filter((x) => x.ytConfirmed).length +
    ' liens validés · ' +
    tracks.filter((x) => x.ytId && !x.ytConfirmed).length +
    ' à valider · ' +
    tracks.filter((x) => !x.ytId).length +
    ' sans lien'
  $('ytTarget').textContent = t.id
    ? queryFor(t)
    : 'Enregistre la fiche avant de chercher.'
  $('ytQuery').value = queryFor(t)
  $('ytResults').replaceChildren()
  box.replaceChildren()
  $('ytOpen').disabled = !t.id
  if (!t.ytId) return
  const id = t.ytId
  box.append(
    linkState(t) + ' · ',
    youtubePage(id),
    button('Vérifier la vidéo', () => associate(t, id, 'verify')),
  )
  if (!t.ytConfirmed)
    box.append(button('Valider ce lien', () => associate(t, id, 'confirm')))
  box.append(
    button('Dissocier', async () => {
      if (confirm('Retirer le lien YouTube de cette fiche ?'))
        await associate(t, id, 'remove')
    }),
  )
}
$('ytOpen').onclick = () => {
  $('ytPanel').open = true
  $('ytPanel').scrollIntoView()
  if (!selected.ytId) $('ytCurrent').click()
}
$('ytCurrent').onclick = () => {
  $('ytQuery').value = queryFor(selected)
  $('ytLookup').click()
}
$('ytQuery').onkeydown = (e) => {
  if (e.key === 'Enter') $('ytLookup').click()
}
action('ytLookup', async () => {
  const out = $('ytResults'),
    t = selected
  out.replaceChildren()
  const rows = await lookup($('ytQuery').value)
  if (t !== selected) return
  if (!rows.length) out.textContent = 'Aucun résultat.'
  for (const x of rows) {
    const row = document.createElement('p'),
      meta = document.createElement('span')
    row.textContent = x.title
      .replaceAll('&amp;', '&')
      .replaceAll('&#39;', "'")
      .replaceAll('&quot;', '"')
    meta.textContent = x.channel + ' · ' + x.date
    row.append(meta, youtubePage(x.id))
    const other = tracks.find((y) => y.ytId === x.id)
    if (other) row.append(' · Déjà lié à ' + queryFor(other))
    else if (t.id)
      row.append(
        button('Associer', async () => {
          if (selected !== t) return
          if (
            confirm(
              'Associer cette vidéo à « ' +
                queryFor(t) +
                ' »' +
                (t.ytId ? ' à la place du lien actuel' : '') +
                ' ?',
            )
          )
            await associate(t, x.id, 'confirm')
        }),
      )
    out.append(row)
  }
})
let stop = false
$('ytStop').onclick = () => {
  stop = true
}
action('ytBatch', async () => {
  const batch = filtered()
    .filter((x) => x.enabled && !x.ytId)
    .slice(0, 5)
  stop = false
  const log = $('ytProgress')
  log.replaceChildren()
  $('ytStop').hidden = false
  let count = 0
  try {
    for (const t of batch) {
      if (stop) break
      const rows = await lookup(queryFor(t))
      if (stop) break
      const artist = normalize(t.artist.split(/ & | feat[. ]/i)[0]),
        title = normalize(t.title.split(' (')[0])
      const match = rows.find(
        (x) =>
          artist &&
          title &&
          normalize(x.title).includes(title) &&
          normalize(x.channel + ' ' + x.title).includes(artist) &&
          !tracks.some((y) => y.ytId === x.id) &&
          !/(cover|karaok|remix|sped up|slowed|reaction|tribute)/i.test(
            x.title,
          ),
      )
      if (match && !t.ytId) {
        await associate(t, match.id, 'suggest')
        count++
      }
      log.append(
        button(
          (match ? 'À vérifier · ' : 'Sans correspondance · ') + queryFor(t),
          () => openTrack(t),
        ),
      )
      if (t !== batch.at(-1))
        await new Promise((resolve) => setTimeout(resolve, 3000))
    }
    notice(
      count +
        ' proposition(s) enregistrée(s). Consulte le filtre « À valider ».',
    )
  } finally {
    $('ytStop').hidden = true
  }
})
