const app = require('express')(),
  http = require('http').createServer(app)
const io = new (require('socket.io').Server)(http),
  qr = require('qrcode')
const rooms = new Map()
app.use(require('express').static(require('path').join(__dirname, 'public')))
app.get('/qr', async (req, res) => {
  const url = String(req.query.url)
  if (url.length > 300) return res.sendStatus(400)
  res.type('svg').send(await qr.toString(url, { type: 'svg' }))
})
const engine = require('./engine')
engine(io, rooms, process.env.NODE_ENV === 'test' ? 0.04 : 1)
app.get('/catalogue', (req, res) =>
  res.json({
    games: engine.games,
    categories: [...new Set(engine.bank.map((q) => q.category))],
  }),
)
module.exports = { http, io }
