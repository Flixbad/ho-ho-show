const { randomInt } = require('node:crypto')
const groups = require('./dessins.json')
const subjects = Object.entries(groups).flatMap(([category, list]) =>
  list.map((word, i) => ({
    word,
    category,
    level: 1 + Math.floor((i * 3) / list.length),
  })),
)
function draw(room) {
  const pool = subjects.filter(
    (x) =>
      (!room.drawCategory || room.drawCategory === x.category) &&
      (!room.drawLevel || x.level === room.drawLevel),
  )
  const played = new Set(room.drawPlayed || [])
  const seen = new Set(room.drawSeen || [])
  if (pool.every((x) => played.has(x.word)))
    for (const x of pool) played.delete(x.word)
  const options = []
  for (let i = 0; i < 3; i++) {
    const remaining = pool.filter((x) => !options.includes(x))
    const fresh = remaining.filter((x) => !played.has(x.word))
    const available = fresh.length ? fresh : remaining
    if (available.every((x) => seen.has(x.word)))
      for (const x of available) seen.delete(x.word)
    const unseen = available.filter((x) => !seen.has(x.word))
    const pick = unseen[randomInt(unseen.length)]
    options.push(pick)
    seen.add(pick.word)
  }
  room.drawPlayed = [...played]
  room.drawSeen = [...seen]
  return options
}
function clean(t) {
  return t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/^(un|une|le|la|des|les)\s+|^l['’]/, '')
    .replace(/œ/g, 'oe')
    .replace(/[^a-z0-9]/g, '')
}
const known = new Set(subjects.map((x) => clean(x.word)))
function matches(guess, word) {
  const a = clean(guess),
    b = clean(word)
  if (a === b) return true
  const limit = b.length >= 12 ? 2 : b.length >= 5 ? 1 : 0
  if (!limit || known.has(a) || Math.abs(a.length - b.length) > limit)
    return false
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => i || j),
  )
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]),
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  return d[a.length][b.length] <= limit
}
function hint(r) {
  if (r.phase !== 'Jeu' || r.mode !== 'Dessin' || !r.drawTopic) return ''
  const left = (r.paused ? r.remaining : r.until - Date.now()) / r.duration
  if (left > 2 / 3) return ''
  if (left > 1 / 3) return r.drawTopic
  const mask = r.word.replace(/[\p{L}\d]+/gu, (w) =>
    w.length <= 2 ? '•'.repeat(w.length) : w[0] + '•'.repeat(w.length - 1),
  )
  return r.drawTopic + ' · ' + mask
}
module.exports = { subjects, groups, draw, matches, clean, hint }
