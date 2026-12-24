const app = require('express')(),
  http = require('http').createServer(app)
const io = new (require('socket.io').Server)(http),
  qr = require('qrcode')
const rooms = new Map()
const publicDir = require('path').join(__dirname, 'public')
const read = (file) =>
  require('fs').readFileSync(require('path').join(publicDir, file))
let page = read('index.html').toString()
for (const file of ['game.js', 'style.css', 'toys.js']) {
  const data = read(file)
  const version = require('crypto')
    .createHash('sha256')
    .update(data)
    .digest('hex')
    .slice(0, 16)
  const url = '/' + version + '.' + file
  page = page.replace('/' + file, url)
  app.get(url, (req, res) => res.type(file).send(data))
}
app.get(['/', '/index.html'], (req, res) =>
  res.set('Cache-Control', 'no-store').type('html').send(page),
)
app.use(require('express').static(publicDir))
app.get('/qr', async (req, res) => {
  const url = String(req.query.url)
  if (url.length > 300) return res.sendStatus(400)
  res.type('svg').send(await qr.toString(url, { type: 'svg' }))
})
require('./library').attach(app)
app.get('/clips', (req, res) =>
  res.json(
    require('./youtube').catalog.map(({ artist, category, year }) => ({
      artist,
      category,
      year,
    })),
  ),
)
const engine = require('./engine')
engine(io, rooms, process.env.NODE_ENV === 'test' ? 0.04 : 1)
app.get('/catalogue', (req, res) =>
  res.json({
    games: engine.games,
    drawingCategories:Object.keys(require('./dessins').groups),
    categories: [...new Set(engine.bank.map((q) => q.category))],
  }),
)
module.exports = { http, io }
