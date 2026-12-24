const express = require('express')
const crypto = require('node:crypto')
const { parse } = require('csv-parse/sync')
const mysql = require('mysql2/promise')
const originals = require('./music.json').map((t) => ({
  ...t,
  category: 'Noël',
  artist: '',
  work: '',
  level: 1,
}))
let playable = originals
const links = new Map()
function trackURL(t) {
  if (t.url) return t.url
  const id = crypto.randomUUID()
  links.set(id, t.id)
  setTimeout(() => links.delete(id), 120000).unref()
  return '/clip/' + id
}
function catalog() {
  return playable
}
function clean(x) {
  const str = (v, n = 190) =>
    String(v ?? '')
      .trim()
      .slice(0, n)
  const title = str(x.title),
    artist = str(x.artist),
    category = str(x.category, 80) || 'Divers'
  const year = Number(x.year) || null
  if (
    !title ||
    (year && (!Number.isInteger(year) || year < 1000 || year > 2100))
  )
    throw Error('Titre ou année invalide')
  const key = crypto
    .createHash('sha256')
    .update(
      [artist, title]
        .map((v) =>
          v
            .normalize('NFD')
            .replace(/\p{M}/gu, '')
            .toLowerCase()
            .replace(/[^\p{L}\p{N}]/gu, ''),
        )
        .join('|'),
    )
    .digest('hex')
  const link = (v) => {
    if (!v) return ''
    const url = new URL(v)
    if (url.protocol !== 'https:' || url.username || url.password)
      throw Error('Lien HTTPS requis')
    return str(url.href, 1000)
  }
  return [
    key,
    title,
    artist,
    category,
    year,
    str(x.work),
    [1, 2, 3].includes(+x.level) ? +x.level : 1,
    link(x.source),
    link(x.cover),
  ]
}
const cols =
  'fingerprint,title,artist,category,yr,workname,difficulty,source,cover'
const fields =
  'id,title,artist,category,yr AS year,workname AS work,difficulty AS level,source,cover,enabled,start_sec AS startSec,seconds,stream,has_audio AS hasAudio'
async function add(db, rows) {
  const values = rows.map(clean)
  let count = 0
  for (let i = 0; i < values.length; i += 100) {
    const [res] = await db.query(
      'INSERT INTO hhs_tracks (' +
        cols +
        ') VALUES ? ON DUPLICATE KEY UPDATE id=id',
      [values.slice(i, i + 100)],
    )
    count += res.affectedRows
  }
  return count
}
function attach(app) {
  const env = process.env
  const ui = require('fs').readFileSync(__dirname + '/public/admin-ui.js')
  const uiURL =
    '/' +
    crypto.createHash('sha256').update(ui).digest('hex').slice(0, 16) +
    '.admin-ui.js'
  app.get(uiURL, (req, res) => res.type('js').send(ui))
  app.get('/admin', (req, res) =>
    res
      .set({
        'Cache-Control': 'no-store',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy':
          "default-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self' blob: https://upload.wikimedia.org; img-src https:; frame-ancestors 'none'; base-uri 'none'",
      })
      .type('html')
      .send(
        require('fs')
          .readFileSync(__dirname + '/admin.html', 'utf8')
          .replace('/admin-ui.js', uiURL),
      ),
  )
  app.get('/music-availability', (req, res) => {
    const fields = ['title', 'artist', 'work', 'year'].filter(
      (f) => new Set(playable.map((x) => x[f]).filter(Boolean)).size >= 4,
    )
    const groups = new Map()
    for (const x of playable) {
      const key = JSON.stringify([x.category, x.level])
      if (!groups.has(key))
        groups.set(key, { category: x.category, level: x.level, counts: {} })
      const counts = groups.get(key).counts
      for (const field of fields)
        if (x[field]) counts[field] = (counts[field] || 0) + 1
    }
    res.set('Cache-Control', 'no-store').json([...groups.values()])
  })
  app.get('/music-options', (req, res) =>
    res
      .set('Cache-Control', 'no-store')
      .json([...new Set(playable.map((t) => t.category))]),
  )
  if (!env.HHS_USER || !env.HHS_DB || !env.HHS_PASSWORD || !env.HHS_ADMIN_HASH)
    return
  const pool = mysql.createPool({
    host: '127.0.0.1',
    user: env.HHS_USER,
    password: env.HHS_PASSWORD,
    database: env.HHS_DB,
    charset: 'utf8mb4',
    connectionLimit: 4,
    flags: '-FOUND_ROWS',
    connectTimeout: 7000,
  })
  async function refresh() {
    const [rows] = await pool.query(
      'SELECT ' +
        fields +
        ' FROM hhs_tracks WHERE enabled=1 AND (stream IS NOT NULL OR has_audio=1)',
    )
    playable = rows.map((x) => ({ ...x, url: x.hasAudio ? null : x.stream }))
  }
  let ready
  async function init() {
    await pool.query(`CREATE TABLE IF NOT EXISTS hhs_tracks (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,fingerprint CHAR(64) NOT NULL UNIQUE,
  title VARCHAR(190) NOT NULL,artist VARCHAR(190) NOT NULL,category VARCHAR(80) NOT NULL,
  yr SMALLINT,workname VARCHAR(190),difficulty TINYINT,source VARCHAR(1000),cover VARCHAR(1000),
  enabled TINYINT DEFAULT 1,stream VARCHAR(1000),has_audio TINYINT DEFAULT 0,
  start_sec INT DEFAULT 0,seconds INT DEFAULT 20,clip MEDIUMBLOB
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
    await pool.query(`CREATE TABLE IF NOT EXISTS hhs_youtube_links (
 track_id INT UNSIGNED PRIMARY KEY, video_id CHAR(11) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
 confirmed TINYINT NOT NULL DEFAULT 0, checked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (track_id) REFERENCES hhs_tracks(id) ON DELETE CASCADE
 ) ENGINE=InnoDB`)
    const [[{ n }]] = await pool.query('SELECT COUNT(*) n FROM hhs_tracks')
    if (!n) {
      const rows = originals.map((x) => [...clean(x), x.url])
      await pool.query(
        'INSERT INTO hhs_tracks (' +
          cols +
          ',stream) VALUES ? ON DUPLICATE KEY UPDATE id=id',
        [rows],
      )
    }
    await refresh()
  }
  function ensure() {
    return (ready ??= init().catch((e) => {
      ready = null
      console.error('MySQL', e.code)
      throw e
    }))
  }
  ensure().catch(() => {})
  async function clip(res, id) {
    const [[row]] = await pool.execute(
      'SELECT clip FROM hhs_tracks WHERE id=?',
      [id],
    )
    if (!row?.clip) return res.sendStatus(404)
    res
      .set({
        'Content-Type': 'audio/wav',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      })
      .send(row.clip)
  }
  app.get('/clip/:token', (req, res) =>
    links.has(req.params.token)
      ? clip(res, links.get(req.params.token))
      : res.sendStatus(404),
  )
  const router = express.Router()
  app.use('/private', router)
  router.use(async (req, res, next) => {
    res.set('Cache-Control', 'private, no-store')
    const h = crypto
      .createHash('sha256')
      .update(req.get('X-HoHo-Key') || '')
      .digest()
    const expected = Buffer.from(env.HHS_ADMIN_HASH, 'hex')
    if (expected.length !== 32 || !crypto.timingSafeEqual(h, expected))
      return res.sendStatus(401)
    await ensure()
    next()
  })
  let lastSearch = 0
  const memo = new Map()
  router.post(
    '/youtube-search',
    express.json({ limit: '2kb' }),
    async (req, res) => {
      const key = process.env.YOUTUBE_API_KEY?.trim()
      if (!key)
        return res
          .status(503)
          .json({ error: 'Clé YouTube absente du serveur.' })
      const q = String(req.body?.query || '')
        .trim()
        .slice(0, 120)
      if (q.length < 2)
        return res.status(400).json({ error: 'Saisis un artiste ou un titre.' })
      const now = Date.now(),
        term = q.toLowerCase()
      for (const [k, v] of memo) if (v.until <= now) memo.delete(k)
      if (memo.has(term)) return res.json(memo.get(term).items)
      if (now - lastSearch < 2500)
        return res
          .status(429)
          .json({ error: 'Patiente trois secondes avant une autre recherche.' })
      lastSearch = now
      const params = new URLSearchParams({
        part: 'snippet',
        type: 'video',
        q,
        relevanceLanguage: 'fr',
        safeSearch: 'strict',
        maxResults: 6,
        fields: 'items(id(videoId),snippet(title,channelTitle,publishedAt))',
      })
      try {
        const response = await fetch(
          'https://www.googleapis.com/youtube/v3/search?' + params,
          {
            headers: { 'X-Goog-Api-Key': key },
            signal: AbortSignal.timeout(9000),
            redirect: 'error',
          },
        )
        const data = await response.json()
        if (!response.ok) {
          const reason = data.error?.errors?.[0]?.reason
          return res.status(502).json({
            error:
              reason === 'quotaExceeded'
                ? 'Quota YouTube atteint.'
                : 'Google a refusé la recherche (' +
                  response.status +
                  '). Vérifie la clé et ses restrictions.',
          })
        }
        const items = (data.items || []).map((x) => ({
          id: x.id.videoId,
          title: x.snippet.title,
          channel: x.snippet.channelTitle,
          date: x.snippet.publishedAt.slice(0, 10),
        }))
        memo.set(term, { items, until: now + 900000 })
        return res.json(items)
      } catch {
        return res
          .status(502)
          .json({ error: 'YouTube ne répond pas. Réessaie dans un instant.' })
      }
    },
  )
  router.post(
    '/youtube-link',
    express.json({ limit: '2kb' }),
    async (req, res) => {
      const { track, video, operation, previous } = req.body || {}
      if (
        !Number.isSafeInteger(track) ||
        !['suggest', 'confirm', 'remove', 'verify'].includes(operation) ||
        !/^[a-zA-Z0-9_-]{11}$/.test(video) ||
        typeof video !== 'string'
      )
        return res.status(400).json({ error: 'Référence invalide.' })
      if (operation === 'remove') {
        await pool.execute(
          'DELETE FROM hhs_youtube_links WHERE track_id=? AND video_id=?',
          [track, video],
        )
        return res.json({ ok: true })
      }
      if (operation !== 'suggest') {
        const params = new URLSearchParams({
          part: 'snippet,status',
          id: video,
          fields: 'items(id,snippet(title,channelTitle),status(privacyStatus))',
        })
        let data
        try {
          const response = await fetch(
            'https://www.googleapis.com/youtube/v3/videos?' + params,
            {
              headers: { 'X-Goog-Api-Key': process.env.YOUTUBE_API_KEY },
              signal: AbortSignal.timeout(9000),
              redirect: 'error',
            },
          )
          if (!response.ok) throw Error()
          data = (await response.json()).items?.[0]
        } catch {
          return res
            .status(502)
            .json({ error: 'Vérification indisponible. Réessaie plus tard.' })
        }
        if (!data || data.status.privacyStatus !== 'public')
          return res
            .status(422)
            .json({ error: 'Cette vidéo est privée ou indisponible.' })
        if (operation === 'verify')
          return res.json({
            title: data.snippet.title,
            channel: data.snippet.channelTitle,
          })
      } else if (
        ![...memo.values()].some(
          (entry) =>
            entry.until > Date.now() && entry.items.some((x) => x.id === video),
        )
      )
        return res.status(400).json({ error: 'Relance la recherche.' })
      if (previous && operation === 'confirm') {
        const [update] = await pool.execute(
          'UPDATE hhs_youtube_links SET video_id=?, confirmed=1, checked_at=NOW() WHERE track_id=? AND video_id=?',
          [video, track, previous],
        )
        if (!update.affectedRows)
          return res
            .status(400)
            .json({ error: 'Fiche modifiée. Actualise le catalogue.' })
      } else
        await pool.execute(
          'INSERT INTO hhs_youtube_links (track_id,video_id,confirmed) VALUES (?,?,?)',
          [track, video, operation === 'confirm' ? 1 : 0],
        )
      res.json({ ok: true })
    },
  )
  router.get('/list', async (req, res) => {
    const [rows] = await pool.query(
      'SELECT ' +
        fields +
        ',video_id AS ytId,confirmed AS ytConfirmed FROM hhs_tracks LEFT JOIN hhs_youtube_links ON track_id=id ORDER BY title',
    )
    res.json(rows)
  })
  router.post(
    '/import',
    express.text({ type: 'text/csv', limit: '5mb' }),
    async (req, res) => {
      const rows = parse(req.body, {
        bom: true,
        columns: true,
        skip_empty_lines: true,
        trim: true,
        delimiter: req.body.split('\n')[0].includes(';') ? ';' : ',',
      })
      if (!rows.length || rows.length > 6000) return res.sendStatus(400)
      const count = await add(pool, rows)
      res.json({ count, duplicates: rows.length - count })
    },
  )
  router.post('/track', express.json({ limit: '16kb' }), async (req, res) => {
    const x = req.body,
      values = clean(x)
    let id = x.id
    if (x.id) {
      await pool.execute(
        'UPDATE hhs_tracks SET ' +
          cols
            .split(',')
            .map((k) => k + '=?')
            .join(',') +
          ',enabled=? WHERE id=?',
        [...values, x.enabled ? 1 : 0, Number(x.id)],
      )
    } else {
      const [result] = await pool.execute(
        'INSERT INTO hhs_tracks (' +
          cols +
          ',enabled) VALUES (?,?,?,?,?,?,?,?,?,?)',
        [...values, x.enabled ? 1 : 0],
      )
      id = result.insertId
    }
    await refresh()
    res.json({ ok: true, id })
  })
  router.get('/audio/:id', (req, res) => clip(res, +req.params.id))
  router.post(
    '/audio/:id',
    express.raw({ type: 'audio/wav', limit: '1mb' }),
    async (req, res) => {
      const data = req.body,
        start = Number(req.query.start)
      if (
        !Buffer.isBuffer(data) ||
        data.length < 44 ||
        data.toString('ascii', 0, 4) !== 'RIFF' ||
        data.toString('ascii', 8, 16) !== 'WAVEfmt ' ||
        data.readUInt32LE(24) !== 22050 ||
        data.readUInt16LE(20) !== 1 ||
        data.readUInt16LE(22) !== 1 ||
        data.readUInt16LE(34) !== 16 ||
        data.readUInt32LE(40) !== data.length - 44 ||
        !Number.isInteger(start) ||
        start < 0 ||
        start > 86400
      )
        return res.sendStatus(400)
      const seconds = (data.length - 44) / 44100
      if (!Number.isInteger(seconds) || seconds < 5 || seconds > 20)
        return res.sendStatus(400)
      const [result] = await pool.execute(
        'UPDATE hhs_tracks SET clip=?,start_sec=?,seconds=?,has_audio=1,enabled=1 WHERE id=? AND stream IS NULL',
        [data, start, seconds, +req.params.id],
      )
      if (!result.affectedRows) return res.sendStatus(409)
      await refresh()
      res.json({ ok: true })
    },
  )
  router.use((err, req, res, next) => {
    console.error('Administration', err.code || err.name)
    res.status(400).json({
      error:
        err.code === 'ER_DUP_ENTRY'
          ? 'Ce titre ou cette référence YouTube existe déjà.'
          : 'Opération impossible. Vérifie le format et la connexion MySQL.',
    })
  })
}
module.exports = { attach, catalog, trackURL, clean }
