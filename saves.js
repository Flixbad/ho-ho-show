const fs = require('node:fs/promises')
const path = require('node:path')
const env = process.env
const ttl = 2 * 60 * 60 * 1000
const dir = path.join(__dirname, '.sessions')
const file = (code) => path.join(dir, code + '.json')
const disabled = env.NODE_ENV === 'test'
const pool =
  !disabled && env.HHS_DB && env.HHS_USER && env.HHS_PASSWORD
    ? require('mysql2/promise').createPool({
        host: '127.0.0.1',
        database: env.HHS_DB,
        user: env.HHS_USER,
        password: env.HHS_PASSWORD,
        connectionLimit: 2,
        charset: 'utf8mb4',
        connectTimeout: 5000,
      })
    : null
const pending = new Map()
async function load() {
  if (disabled) return []
  let rows = []
  if (pool) {
    await pool.query(
      'CREATE TABLE IF NOT EXISTS hhs_rooms (code CHAR(6) PRIMARY KEY, payload MEDIUMTEXT NOT NULL, updated BIGINT NOT NULL)',
    )
    await pool.execute('DELETE FROM hhs_rooms WHERE updated < ?', [
      Date.now() - ttl,
    ])
    const [data] = await pool.query(
      'SELECT payload FROM hhs_rooms ORDER BY updated DESC LIMIT 200',
    )
    rows = data.map((x) => x.payload)
  } else {
    await fs.mkdir(dir, { recursive: true, mode: 0o700 })
    for (const f of await fs.readdir(dir)) {
      if (!/^\d{6}\.json$/.test(f)) continue
      const p = path.join(dir, f)
      if ((await fs.stat(p)).mtimeMs < Date.now() - ttl) await fs.unlink(p)
      else rows.push(await fs.readFile(p, 'utf8'))
    }
  }
  return rows.map((text) => JSON.parse(text))
}
function save(r, remove = false) {
  if (disabled) return
  const code = r.code
  const text = remove
    ? null
    : JSON.stringify({
        ...r,
        timer: undefined,
        cleanup: undefined,
        answers: [...r.answers],
        remaining: r.paused ? r.remaining : Math.max(0, r.until - Date.now()),
      })
  const job = Promise.resolve(pending.get(code))
    .then(async () => {
      if (pool) {
        if (remove)
          await pool.execute('DELETE FROM hhs_rooms WHERE code=?', [code])
        else
          await pool.execute(
            'REPLACE INTO hhs_rooms (code,payload,updated) VALUES (?,?,?)',
            [code, text, Date.now()],
          )
      } else if (remove) await fs.rm(file(code), { force: true })
      else {
        await fs.writeFile(file(code) + '.tmp', text, { mode: 0o600 })
        await fs.rename(file(code) + '.tmp', file(code))
      }
      r.saveFailed = false
    })
    .catch((e) => {
      r.saveFailed = true
      console.error('Sauvegarde', e.code)
    })
    .finally(() => {
      if (pending.get(code) === job) pending.delete(code)
    })
  pending.set(code, job)
}
module.exports = { load, save, ttl }
