process.env.NODE_ENV = 'test'
const test = require('node:test'),
  assert = require('node:assert/strict')
const { http, io } = require('./app'),
  connect = require('socket.io-client').io
const { plan, bank, games } = require('./engine')
test('500 questions uniques et programmes', () => {
  assert.equal(new Set(bank.map((x) => x.text)).size, 500)
  for (const q of bank) {
    assert.equal(new Set(q.pool).size, 5)
    assert(q.pool.includes(q.correct))
    assert([1, 2, 3].includes(q.level))
  }
  const people = [1, 2, 3]
  for (const mode of ['Express', 'Grande soirée', 'Réveillon'])
    assert(plan({ mode }, people).length >= 12)
  assert.deepEqual(
    new Set(plan({ mode: 'Réveillon' }, people).map((r) => r.mode)),
    new Set(games),
  )
  for (const category of new Set(bank.map((q) => q.category))) {
    const qs = plan({ list: 'Quiz:50', category }, people)
    assert.equal(new Set(qs.map((r) => r.q.text)).size, 50)
  }
  assert.throws(() =>
    plan({ list: 'Quiz:50', category: 'Noël', level: '1' }, people),
  )
})
test(
  'Salon, télécommande, pause, quiz automatique, finale et podium',
  { timeout: 18000 },
  async (t) => {
    await new Promise((resolve) => http.listen(0, '127.0.0.1', resolve))
    const url = 'http://127.0.0.1:' + http.address().port
    const [tv, a, b] = [0, 1, 2].map(() => connect(url))
    t.after(() => {
      for (const x of [tv, a, b]) x.close()
      io.close()
    })
    const next = (x, check = () => true) =>
      new Promise((resolve) => {
        function f(v) {
          if (check(v)) {
            x.off('state', f)
            resolve(v)
          }
        }
        x.on('state', f)
      })
    const act = (event, data, x = tv) => {
      const wait = next(tv)
      x.emit(event, data)
      return wait
    }
    for (const x of [tv, a, b])
      x.on('ticket', (resume) => {
        x.auth = { resume }
      })
    const outdated = new Promise((resolve) => tv.once('notice', resolve))
    tv.emit('create')
    assert.match(await outdated, /Actualise/)
    const { code, pin } = await act('create', { avatarPodium: true })
    assert.match(await (await fetch(url + '/qr?url=' + url)).text(), /<svg/)
    assert.equal(
      (await act('join', { code, name: 'A', avatar: '122222' }, a)).players[0]
        .avatar,
      '122222',
    )
    assert.equal(
      (await act('join', { code, name: 'B', avatar: 'invalid' }, b)).players[1]
        .avatar,
      '001000',
    )
    const snow = new Promise((resolve) => tv.once('fun', resolve))
    a.emit('fun', { kind: 'snow', target: b.id })
    assert.deepEqual(await snow, { kind: 'snow', target: b.id, from: a.id })
    await act('pair', pin, a)
    assert.equal((await act('control', { cmd: 'lock' }, a)).locked, true)
    assert.equal((await act('control', { cmd: 'lock' }, a)).locked, false)
    assert.equal(
      (await act('control', { cmd: 'family', value: 'Famille Noël' }, a))
        .family,
      'Famille Noël',
    )
    assert.equal((await act('outfit', '207000', b)).players[1].avatar, '207000')
    await act('start', { mode: 'Dessin' })
    const [chooser, other, display] = await Promise.all(
      [a, b, tv].map((x) => next(x, (v) => v.phase === 'Choix')),
    )
    assert.equal(chooser.choices.length, 3)
    assert.equal(other.choices, undefined)
    assert.equal(display.choices, undefined)
    assert.equal(display.secret, '')
    b.emit('chooseDrawing', { step: chooser.step, index: 0 })
    await act('chooseDrawing', { step: chooser.step, index: 2 }, a)
    const [artist, viewer, screen] = await Promise.all(
      [a, b, tv].map((x) => next(x, (v) => v.phase === 'Jeu')),
    )
    assert.equal(artist.secret, chooser.choices[2].word)
    assert.equal(viewer.secret, '')
    assert.equal(screen.secret, '')
    const drawing = await act(
      'guess',
      { text: artist.secret.toUpperCase(), step: artist.step },
      b,
    )
    assert.deepEqual(
      drawing.players.map((x) => x.gain),
      [50, 100],
    )
    assert.equal(
      (
        await act(
          'control',
          { cmd: 'points', value: { id: b.id, delta: -25 } },
          a,
        )
      ).players[1].score,
      75,
    )
    assert.equal(
      (await act('control', { cmd: 'program', value: 'Vote:2' }, a)).total,
      4,
    )
    const awards = await act('control', { cmd: 'end' })
    assert.equal(awards.players[0].stats.snow, 1)
    assert.equal(awards.players[0].token, undefined)
    await act('control', { cmd: 'reset' })
    await act('start', { list: 'Quiz:2,Finale:1' })
    await act('control', { cmd: 'pause' }, a)
    await new Promise((r) => setTimeout(r, 250))
    assert.equal(
      (await act('control', { cmd: 'pause' }, a)).phase,
      'Introduction',
    )
    const seen = new Set()
    for (let n = 0; n < 3; n++) {
      const q = await next(tv, (v) => v.phase === 'Jeu' && v.idx === n)
      if (n === 1) {
        const paused = next(a, (v) => v.paused)
        const resumed = next(tv, (v) => v.phase === 'Jeu' && !v.paused)
        tv.io.engine.close()
        assert.equal((await paused).idx, n)
        const back = await resumed
        assert.equal(back.title, q.title)
        assert.equal(back.step, q.step)
      }
      assert.equal(q.correct, undefined)
      seen.add(q.title)
      const i = q.options.indexOf(bank.find((x) => x.text === q.title).correct)
      await act('answer', { step: q.step, i }, a)
      await act('answer', { step: q.step, i: (i + 1) % 4 }, b)
      const res = await next(tv, (v) => v.phase === 'Résultats')
      assert(res.players[0].gain >= (n === 2 ? 200 : 100))
      assert.equal(res.players[1].score, 0)
    }
    assert.equal(seen.size, 3)
    await next(tv, (v) => v.phase === 'Podium')
    await act('control', { cmd: 'reset' })
    await act('start', { mode: 'Réveillon' })
    for (const mode of games) {
      const q = await next(tv, (v) => v.phase === 'Jeu')
      assert.equal(q.mode, mode)
      if (mode === 'Dessin') {
        const artist = q.actor === a.id ? a : b
        const line = new Promise((resolve) => tv.once('line', resolve))
        artist.emit('line', [0, 0, 1, 1, 2])
        assert.deepEqual(await line, [0, 0, 1, 1, 2])
      }
      await act('control', { cmd: 'block' }, a)
    }
    await act('control', { cmd: 'reset' })
    const host = next(a, (v) => v.phase === 'Lecteur')
    const guest = next(b, (v) => v.phase === 'Lecteur')
    await act('start', { mode: 'YouTube', artist: 'Stromae', count: 1 })
    const clip = await host
    assert.equal(clip.video.artist, 'Stromae')
    assert.equal((await guest).video, undefined)
    const game = await act('playing', clip.step, a)
    assert.equal(game.phase, 'Jeu')
    assert.equal(game.video, undefined)
    const i = game.options.indexOf(clip.video.title)
    assert(i >= 0)
    await act('answer', { step: game.step, i }, b)
    const result = await next(tv, (v) => v.phase === 'Résultats')
    assert.equal(result.players[0].score, 0)
    assert(result.players[1].score >= 100)
    await next(tv, (v) => v.phase === 'Podium')
    const restored = next(b, (v) => v.phase === 'Podium')
    b.io.engine.close()
    assert.equal((await restored).players[1].score, result.players[1].score)
    const hostBack = next(tv, (v) => v.phase === 'Podium')
    tv.io.engine.close()
    assert.equal((await hostBack).code, code)
  },
)

test('Blind test en ligne sans doublons et fichiers locaux', () => {
  const rounds = plan({ list: 'Blind test:15' }, [1])
  assert.equal(new Set(rounds.map((x) => x.q.correct)).size, 15)
  for (const x of rounds)
    assert(x.q.track.url.startsWith('https://upload.wikimedia.org/'))
  assert.equal(
    plan({ list: 'Blind test:1', localMusic: true }, [1])[0].q,
    undefined,
  )
})

test('Fiches musicales et filtres', () => {
  const { clean } = require('./library')
  assert.equal(
    clean({ title: 'Noël', artist: 'Test' })[0],
    clean({ title: ' NOEL ', artist: 'Test' })[0],
  )
  assert.throws(() => clean({ title: 'Test', source: 'javascript:alert(1)' }))
  assert.throws(() => plan({ list: 'Blind test:2', genres: ['Inconnu'] }, [1]))
  assert.equal(plan({ list: 'Blind test:5', flash: true }, [1])[0].q.seconds, 5)
})

test('YouTube : priorité aux clips inédits puis aux plus anciens', () => {
  const cfg = { mode: 'YouTube', categories: ['Rap français'], count: 3 }
  const get = (c) => plan(c, [1, 2]).map((r) => r.q.video.id)
  const first = get(cfg),
    second = get({ ...cfg, history: first })
  assert.equal(new Set([...first, ...second]).size, 6)
  assert.deepEqual(get({ ...cfg, history: [...first, ...second] }), first)
})
test('Dessins uniques, tirage et indices', () => {
  const d = require('./dessins')
  assert.equal(d.subjects.length, 1000)
  assert.equal(new Set(d.subjects.map((x) => d.clean(x.word))).size, 1000)
  for (const category of Object.keys(d.groups))
    for (const level of [1, 2, 3]) {
      const room = { drawCategory: category, drawLevel: level }
      const offers = Array.from({ length: 5 }, () => d.draw(room)).flat()
      assert(offers.every((x) => x.category === category && x.level === level))
      assert.equal(new Set(offers.map((x) => x.word)).size, 15)
    }
  assert(d.matches('une cheminee', 'cheminée'))
  assert(d.matches('girfae', 'girafe'))
  assert(!d.matches('chat', 'rat'))
  assert(!d.matches('poire', 'poireau'))
  const room = {
    phase: 'Jeu',
    mode: 'Dessin',
    duration: 60,
    paused: true,
    remaining: 50,
    drawTopic: 'Animaux',
    word: 'girafe',
  }
  assert.equal(d.hint(room), '')
  room.remaining = 35
  assert.equal(d.hint(room), 'Animaux')
  room.remaining = 15
  assert.equal(d.hint(room), 'Animaux · g•••••')
})
