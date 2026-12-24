const bank = require('./questions')
const { randomInt } = require('crypto')
const games = [
  'Quiz',
  'Vote',
  'Cadeaux',
  'Dessin',
  'Blind test',
  'Photo',
  'Buzzer',
  'Mime',
  'Imposteur',
  'Défi',
  'Bombe',
  'Bluff',
  'Finale',
]
const plans = {
  Dessin: 'Dessin:0',
  Express: 'Quiz:6,Vote:3,Finale:3',
  'Grande soirée': 'Quiz:10,Blind test:5,Vote:5,Cadeaux:3,Dessin:0,Finale:5',
  Réveillon:
    'Quiz:10,Vote:5,Cadeaux:3,Dessin:0,Blind test:5,Photo:4,Buzzer:3,Mime:0,Imposteur:2,Défi:3,Bombe:3,Bluff:0,Finale:5',
}
function mix(a) {
  a = [...a]
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const drawings = require('./dessins')
const words = [
  'Un renne enrhumé',
  'Une luge',
  'Une cheminée',
  'Une boule de neige',
  'Un sapin qui danse',
  'Une dinde',
  'Un bonhomme de neige',
  'Un cadeau',
  'Une guirlande',
  'Un patin à glace',
]
const prompts = {
  Vote: [
    'Qui finirait les chocolats en cachette ?',
    'Qui oublierait son cadeau ?',
    'Qui survivrait au pôle Nord ?',
    'Qui ferait le meilleur lutin ?',
    'Qui chanterait jusqu’au matin ?',
  ],
  Défi: [
    'Chante un refrain en miaulant',
    'Imite le Père Noël',
    'Vends une boule de neige en 20 secondes',
  ],
  Buzzer: [
    'Cite trois fruits rouges',
    'Donne cinq prénoms en M',
    'Cite quatre pays d’Europe',
  ],
  Bluff: ['Deux vérités et un mensonge. Qui saura le démasquer ?'],
  Bombe: ['Cite un plat de fête', 'Nomme un animal', 'Cite une ville'],
  Imposteur: ['Un indice chacun, puis votez pour le suspect'],
  Photo: ['Qui reconnaît cette photo ?'],
  'Blind test': ['Quel est ce morceau ?'],
  Cadeaux: ['Choisis ton paquet !'],
  Dessin: ['Fais deviner ton dessin'],
  Mime: ['Mime le mot secret'],
}
const missions = [
  'Fais applaudir la table',
  'Fais dire « raclette » à quelqu’un',
  'Fais chanter un refrain',
  'Place « ornithorynque » deux fois',
  'Obtiens trois tope-là',
]
const quiz = (m) => ['Quiz', 'Finale'].includes(m)
function plan(cfg, players) {
  if (cfg.mode === 'YouTube') return require('./youtube').plan(cfg, mix)
  const list = plans[cfg.mode] || cfg.list
  if (typeof list !== 'string' || list.length > 400)
    throw Error('Choisis tes jeux.')
  const rounds = []
  for (const [block, item] of list.split(',').entries()) {
    const [mode, v] = item.split(':'),
      count = v === '0' ? players.length : Number(v)
    if (
      !games.includes(mode) ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > 50 ||
      rounds.length + count > 250
    )
      throw Error('Prévois 1 à 50 tours par jeu et 250 au total.')
    for (let i = 0; i < count; i++) rounds.push({ mode, block, i, count })
  }
  const pool = bank.filter(
    (q) =>
      (!cfg.category || cfg.category === q.category) &&
      (!cfg.level || Number(cfg.level) === q.level),
  )
  const seen = new Set(),
    later = [],
    deck = []
  for (const q of mix(pool)) {
    const key = bank.indexOf(q),
      id = Math.floor(key / 10) * 5 + (key % 5)
    if (seen.has(id)) later.push(q)
    else deck.push(q)
    seen.add(id)
  }
  deck.push(...later)
  if (cfg.custom) {
    const [text, correct, ...wrong] = String(cfg.custom)
      .slice(0, 350)
      .split('|')
      .map((v) => v.trim())
    if (
      !text ||
      wrong.length !== 3 ||
      !correct ||
      wrong.includes('') ||
      new Set([correct, ...wrong]).size !== 4
    )
      throw Error(
        'Question personnalisée attendue avec quatre choix différents.',
      )
    deck.unshift({
      text,
      correct,
      pool: [correct, ...wrong],
      category: 'Maison',
      level: 1,
    })
  }
  for (const r of rounds)
    if (quiz(r.mode)) {
      const q = deck.shift()
      if (!q)
        throw Error(
          'Seulement ' +
            (pool.length + (cfg.custom ? 1 : 0)) +
            ' questions disponibles. Élargis les filtres.',
        )
      r.q = q
    }
  if (!cfg.localMusic) {
    const questions = {
      title: 'Quel morceau entends-tu ?',
      artist: 'Quel artiste écoute-t-on ?',
      work: 'Dans quelle œuvre entend-on cette mélodie ?',
      year: 'Quelle est l’année de cette édition ?',
    }
    const field = Object.hasOwn(questions, cfg.challenge)
      ? cfg.challenge
      : 'title'
    const cats = Array.isArray(cfg.genres) ? cfg.genres : []
    const all = require('./library')
      .catalog()
      .filter((x) => x[field])
    const songs = all.filter(
      (x) =>
        (!cats.length || cats.includes(x.category)) &&
        (!cfg.difficulty || Number(cfg.difficulty) === x.level),
    )
    const choices = [
      ...new Set([...songs, ...all].map((x) => String(x[field]))),
    ]
    if (
      rounds.some((x) => x.mode === 'Blind test') &&
      (!songs.length || choices.length < 4)
    )
      throw Error(
        'Pas assez d’extraits jouables pour ce défi. Choisis un autre filtre ou le défi Titre.',
      )
    const pool = [...new Set(songs.map((x) => String(x[field])))]
    if (pool.length < 4) pool.push(...choices.filter((x) => !pool.includes(x)))
    let deck = mix(songs),
      last
    for (const round of rounds.filter((x) => x.mode === 'Blind test')) {
      if (!deck.length) {
        deck = mix(songs)
        if (deck[0] === last) deck.push(deck.shift())
      }
      const track = deck.shift()
      last = track
      round.q = {
        track,
        text: questions[field],
        seconds: cfg.flash ? 5 : track.seconds || 20,
        correct: String(track[field]),
        pool,
      }
    }
  }
  return rounds
}
module.exports = function attach(io, rooms, scale = 1) {
  const pending = new Map()
  const saves = require('./saves')
  if (process.env.NODE_ENV !== 'test') {
    const heartbeat = setInterval(() => {
      for (const r of rooms.values())
        if (io.sockets.sockets.has(r.host)) saves.save(r)
    }, 300000)
    heartbeat.unref()
    io.httpServer.once('close', () => clearInterval(heartbeat))
  }
  const ready = saves
    .load()
    .then((saved) => {
      for (const room of saved) {
        if (!room.hostToken || !/^\d{6}$/.test(room.code)) continue
        room.answers = new Map(room.answers)
        if (room.duration && !room.paused) {
          room.waitingTV = true
          room.paused = true
        }
        rooms.set(room.code, room)
        const timeout = setTimeout(() => {
          if (!pending.has(room.hostToken) || rooms.get(room.code) !== room)
            return
          rooms.delete(room.code)
          saves.save(room, true)
          for (const x of room.players) io.to(x.id).emit('closed')
          for (const [key, entry] of pending)
            if (entry.room === room) pending.delete(key)
        }, saves.ttl)
        timeout.unref()
        pending.set(room.hostToken, { room, id: room.host, timeout })
        for (const player of room.players)
          pending.set(player.token, { room, player, id: player.id })
      }
    })
    .catch((e) => console.error('Reprise', e.code))
  io.use((socket, next) => ready.then(() => next()))
  io.on('connection', (s) => {
    const token = require('node:crypto').randomUUID()
    function ticket() {
      if (p) p.token = token
      else r.hostToken = token
      s.emit('ticket', token)
    }
    let r, p
    const tv = () => r?.host === s.id,
      admin = () => tv() || (!!p && r.remote === p.id)
    const emit = (msg) => s.emit('notice', msg)
    const alive = () => r && rooms.get(r.code) === r
    function send() {
      saves.save(r)
      for (const me of [null, ...r.players]) {
        const control = !me || me.id === r.remote
        const {
          code,
          phase,
          players,
          idx,
          actor,
          mode,
          options,
          title,
          result,
          paused,
          volume,
          ranking,
          step,
          media,
          rounds,
        } = r
        const round = rounds[idx]
        io.to(me?.id || r.host).emit('state', {
          host: !me,
          locked: !!r.locked,
          family: r.family,
          gameId: r.gameId,
          started: r.started,
          saveFailed: r.saveFailed,
          seconds: r.seconds,
          midnight: r.midnight,
          code,
          phase,
          idx,
          actor,
          mode,
          options,
          title,
          result,
          paused,
          volume,
          ranking,
          step,
          media,
          total: rounds.length,
          video:
            me && me.id === r.remote && ['Lecteur', 'Jeu'].includes(phase)
              ? round?.q?.video
              : undefined,
          track:
            !me && ['Décompte', 'Jeu'].includes(phase)
              ? round?.q?.playURL
              : undefined,
          playedClip:
            !me && phase === 'Résultats' ? round?.q?.video?.id : undefined,
          source: phase === 'Résultats' ? round?.q?.track?.source : undefined,
          count: round?.count,
          i: round?.i,
          block: round?.block,
          category: round?.q?.category,
          level: round?.q?.level,
          control,
          pin: !me ? r.pin : undefined,
          remote: r.remote,
          mission: me?.mission,
          left: paused ? r.remaining : Math.max(0, r.until - Date.now()),
          duration: r.duration,
          answer: r.answers.get(me?.id),
          correct: phase === 'Résultats' ? r.correct : undefined,
          choices:
            phase === 'Choix' && me?.id === actor ? r.drawChoices : undefined,
          hint: drawings.hint(r),
          secret:
            phase !== 'Jeu' || !me
              ? ''
              : mode === 'Imposteur'
                ? me.id === r.spy
                  ? 'Tu es l’imposteur'
                  : r.word
                : me.id === actor && ['Dessin', 'Mime'].includes(mode)
                  ? r.word
                  : '',
          players: players.map(({ id, name, score, gain, avatar }) => ({
            avatar,
            stats:
              phase === 'Podium'
                ? players.find((x) => x.id === id).stats
                : undefined,
            id,
            name,
            score,
            gain,
            done: r.answers.has(id),
          })),
        })
      }
    }
    function schedule(ms) {
      clearTimeout(r.timer)
      r.until = Date.now() + ms
      r.remaining = ms
      if (!r.paused && ms >= 0)
        r.timer = setTimeout(() => {
          if (alive()) advance()
        }, ms)
    }
    function phase(name, seconds) {
      r.phase = name
      r.step++
      r.duration = seconds * 1000 * scale
      r.ranking = false
      schedule(seconds ? r.duration : -1)
      send()
    }
    function begin() {
      const item = r.rounds[r.idx]
      if (!item || !r.players.length) return finish()
      const { mode, i, q } = item
      r.lines = []
      r.mode = mode
      r.answers.clear()
      r.result = ''
      r.correct = null
      r.options = []
      r.players.forEach((x) => (x.gain = 0))
      r.actor = r.players[i % r.players.length].id
      r.spy = mix(r.players)[0].id
      r.word = words[(r.seed + r.idx) % words.length]
      r.media = i
      if (q) {
        if (q.track) q.playURL = require('./library').trackURL(q.track)
        r.title = q.text
        r.options = mix([
          q.correct,
          ...mix(q.pool.filter((x) => x !== q.correct)).slice(0, 3),
        ])
        r.correct = r.options.indexOf(q.correct)
      } else {
        const a = prompts[mode]
        r.title = a[i % a.length]
        if (['Vote', 'Imposteur', 'Bombe'].includes(mode))
          r.options = r.players.map((x) => x.name)
        if (mode === 'Cadeaux') {
          r.options = ['🎁 Rouge', '🎁 Or', '🎁 Vert']
          r.values = mix([0, 100, 300])
        }
      }
      if (mode === 'Dessin') {
        r.word = ''
        r.drawTopic = ''
        r.drawChoices = drawings.draw(r)
        return phase('Choix', 12)
      }
      if (q?.video) return phase('Lecteur', 0)
      phase('Décompte', 3)
    }
    function reveal(winner, skip = false) {
      const { mode, players, options, answers } = r
      const tally = options.map(
        (_, i) => [...answers.values()].filter((x) => x === i).length,
      )
      const name = (id) => players.find((x) => x.id === id)?.name || '—'
      r.result = skip
        ? 'Tour passé'
        : r.correct !== null
          ? (r.rounds[r.idx]?.q?.video
              ? [
                  r.rounds[r.idx].q.video.artist,
                  r.rounds[r.idx].q.video.title,
                ].join(' · ')
              : options[r.correct]) +
            (r.rounds[r.idx]?.q?.track?.work &&
            r.rounds[r.idx].q.track.work === options[r.correct]
              ? ' · ' + r.rounds[r.idx].q.track.title
              : '')
          : mode === 'Vote'
            ? options.map((x, i) => x + ' × ' + tally[i]).join(' · ')
            : mode === 'Imposteur'
              ? 'Imposteur · ' + name(r.spy) + ' · ' + r.word
              : mode === 'Bombe'
                ? '💥 ' + name(r.actor)
                : mode === 'Cadeaux'
                  ? r.values.join(' / ') + ' pts'
                  : ['Mime', 'Dessin'].includes(mode)
                    ? r.word +
                      (mode === 'Dessin' && winner
                        ? ' · Bravo ' + name(winner)
                        : '')
                    : winner
                      ? name(winner)
                      : 'Temps écoulé'
      for (const x of players) {
        const i = answers.get(x.id)
        let pts =
          x.id === winner
            ? 100
            : mode === 'Dessin' && winner && x.id === r.actor
              ? 50
              : 0
        if (r.correct !== null) pts = i === r.correct ? x.pending : 0
        if (mode === 'Vote')
          pts = tally[i] && tally[i] === Math.max(...tally) ? 100 : 0
        if (mode === 'Cadeaux') pts = r.values[i] || 0
        if (mode === 'Bombe') pts = x.id === r.actor ? 0 : 100
        if (mode === 'Imposteur')
          pts = options[i] === name(r.spy) && x.id !== r.spy ? 100 : 0
        x.gain = skip ? 0 : pts * (mode === 'Finale' ? 2 : 1)
        x.score += x.gain
        if (x.gain && r.correct !== null) {
          x.stats.correct = (x.stats.correct || 0) + 1
          x.stats.fast = Math.min(x.stats.fast || Infinity, x.speed)
        }
        if (x.gain && mode === 'Cadeaux')
          x.stats.gifts = (x.stats.gifts || 0) + 1
      }
      for (const x of players) {
        const rank = 1 + players.filter((y) => y.score > x.score).length
        x.stats.worst = Math.max(rank, x.stats.worst || 1)
        x.stats.climb = Math.max(x.stats.climb || 0, x.stats.worst - rank)
      }
      phase('Résultats', 5)
    }
    function finish() {
      r.paused = false
      phase('Podium', 0)
    }
    function selectDrawing(index) {
      const choice = r.drawChoices[index]
      r.word = choice.word
      r.drawTopic = choice.category
      r.drawPlayed.push(r.word)
      r.drawChoices = []
      phase('Décompte', 3)
    }
    s.on('chooseDrawing', (d) => {
      if (
        !alive() ||
        !p ||
        r.actor !== p.id ||
        r.phase !== 'Choix' ||
        r.paused ||
        d?.step !== r.step ||
        Date.now() >= r.until ||
        !Number.isInteger(d.index) ||
        !r.drawChoices[d.index]
      )
        return
      selectDrawing(d.index)
    })
    s.on('drawingHint', (step) => {
      if (!alive() || r.step !== step) return
      const hint = drawings.hint(r)
      if (hint) s.emit('drawingHint', { step, hint })
    })
    function advance() {
      if (!alive() || r.paused) return
      switch (r.phase) {
        case 'Choix':
          return selectDrawing(randomInt(3))
        case 'Introduction':
        case 'Classement':
          begin()
          break
        case 'Lecteur':
        case 'Décompte':
          phase(
            'Jeu',
            r.correct !== null
              ? (quiz(r.mode) ? r.seconds : 0) ||
                  r.rounds[r.idx].q?.seconds ||
                  20
              : r.mode === 'Bombe'
                ? randomInt(14, 31)
                : r.options.length && r.mode !== 'Imposteur'
                  ? 25
                  : 60,
          )
          break
        case 'Jeu':
          reveal()
          break
        case 'Résultats':
          if (++r.idx >= r.rounds.length) return finish()
          if (r.rounds[r.idx].block !== r.rounds[r.idx - 1].block)
            phase('Classement', 7)
          else begin()
      }
    }
    s.on('create', (client) => {
      if (!client?.avatarPodium)
        return emit(
          'La version TV est ancienne. Actualise la page sur la TV puis recrée le salon pour afficher les avatars.',
        )
      if (r || rooms.size >= 200) return emit('Salon indisponible')
      let code
      do code = String(randomInt(100000, 1000000))
      while (rooms.has(code))
      r = {
        host: s.id,
        code,
        pin: String(randomInt(100000, 1000000)),
        players: [],
        phase: 'Salon',
        answers: new Map(),
        rounds: [],
        idx: 0,
        volume: 35,
        step: 0,
        until: 0,
      }
      rooms.set(code, r)
      ticket()
      send()
    })
    s.on('join', (d) => {
      if (rooms.get(d?.code)?.locked)
        return emit('Le salon est verrouillé par l’organisateur.')
      const room = rooms.get(d?.code),
        name = String(d?.name || '')
          .trim()
          .slice(0, 30)
      if (
        r ||
        !room ||
        !name ||
        room.locked ||
        room.players.length >= 30 ||
        room.phase !== 'Salon' ||
        room.players.some((x) => x.name === name)
      )
        return emit(
          'Vérifie le code, choisis un pseudo unique et rejoins avant le départ.',
        )
      r = room
      p = {
        id: s.id,
        name,
        avatar:
          typeof d.avatar === 'string' &&
          /^[0-5][0-5][0-7][0-4][0-3][0-4]$/.test(d.avatar)
            ? d.avatar
            : '001000',
        score: 0,
        mission: mix(missions)[0],
        stats: {},
      }
      r.players.push(p)
      ticket()
      send()
    })
    let tries = 0
    s.on('pair', (pin) => {
      if (!p || !alive() || r.remote || ++tries > 5 || pin !== r.pin)
        return emit('Code organisateur incorrect ou télécommande déjà prise.')
      r.remote = p.id
      send()
    })
    s.on('launch', () => {
      if (alive() && p && admin() && r.phase === 'Salon')
        io.to(r.host).emit('launch')
    })
    s.on('outfit', (avatar) => {
      if (
        !alive() ||
        !p ||
        r.phase !== 'Salon' ||
        typeof avatar !== 'string' ||
        !/^[0-5][0-5][0-7][0-4][0-3][0-4]$/.test(avatar)
      )
        return
      p.avatar = avatar
      send()
    })
    s.on('start', (cfg) => {
      if (!alive() || !admin() || r.phase !== 'Salon' || !r.players.length)
        return emit('Il faut au moins un joueur.')
      try {
        if (cfg?.mode === 'YouTube' && !r.remote)
          return emit(
            'Associe le téléphone organisateur avec le code de la TV avant de lancer YouTube.',
          )
        const rounds = plan(cfg || {}, r.players)
        if (
          rounds.some((x) => x.mode === 'Dessin') &&
          r.players.length < 2 &&
          rounds.every((x) => x.mode === 'Dessin')
        )
          return emit('Il faut deux joueurs pour dessiner et deviner.')
        r.drawCategory =
          typeof cfg.drawCategory === 'string' &&
          Object.hasOwn(drawings.groups, cfg.drawCategory)
            ? cfg.drawCategory
            : ''
        r.drawLevel = [1, 2, 3].includes(cfg.drawLevel) ? cfg.drawLevel : 0
        r.rounds = rounds
      } catch (e) {
        return emit(e.message)
      }
      r.idx = 0
      r.seed = randomInt(words.length)
      r.started = Date.now()
      r.gameId = require('node:crypto').randomUUID()
      r.players.forEach((x) => {
        x.score = 0
        x.gain = 0
      })
      phase('Introduction', Math.max(5, 2 + r.players.length * 1.35))
    })
    s.on('playing', (step) => {
      if (
        alive() &&
        p &&
        r.remote === p.id &&
        r.phase === 'Lecteur' &&
        step === r.step
      )
        advance()
    })
    s.on('answer', (d) => {
      if (r?.mode === 'Dessin' || (r?.mode === 'YouTube' && r.remote === s.id))
        return
      if (
        !alive() ||
        !p ||
        r.paused ||
        r.phase !== 'Jeu' ||
        d?.step !== r.step ||
        r.answers.has(p.id) ||
        Date.now() >= r.until
      )
        return
      const i = d.i
      if (
        !Number.isInteger(i) ||
        (r.options.length ? !r.options[i] : r.answers.size || i !== 0)
      )
        return
      if (r.mode === 'Bombe') {
        const target = r.players.find((x) => x.name === r.options[i])
        if (p.id !== r.actor || !target || target === p) return
        r.actor = target.id
      } else {
        p.speed = Math.max(1, Math.round(r.duration - (r.until - Date.now())))
        p.pending =
          100 +
          Math.round(100 * Math.min(1, (r.until - Date.now()) / r.duration))
        r.answers.set(p.id, i)
        if (
          r.correct !== null &&
          r.answers.size === r.players.length - (r.mode === 'YouTube' ? 1 : 0)
        )
          schedule(Math.min(800 * scale, r.until - Date.now()))
      }
      send()
    })
    let lastFun = 0,
      lastGuess = 0
    s.on('fun', (data) => {
      const { kind, target } = data || {}
      if (
        !p ||
        !alive() ||
        r.phase !== 'Salon' ||
        Date.now() - lastFun < 900 ||
        !['snow', 'heart', 'laugh', 'clap'].includes(kind)
      )
        return
      if (
        kind === 'snow' &&
        (!r.players.some((x) => x.id === target) || target === p.id)
      )
        return
      lastFun = Date.now()
      const key = kind === 'snow' ? 'snow' : 'cheers'
      p.stats[key] = (p.stats[key] || 0) + 1
      for (const id of [r.host, ...r.players.map((x) => x.id)])
        io.to(id).emit('fun', {
          from: p.id,
          kind,
          target: kind === 'snow' ? target : null,
        })
    })
    s.on('guess', (d) => {
      if (
        !p ||
        !alive() ||
        r.mode !== 'Dessin' ||
        r.phase !== 'Jeu' ||
        r.paused ||
        p.id === r.actor ||
        d?.step !== r.step ||
        typeof d.text !== 'string' ||
        d.text.length > 70 ||
        Date.now() >= r.until
      )
        return
      if (Date.now() - lastGuess < 350) return
      lastGuess = Date.now()
      if (drawings.matches(d.text, r.word)) reveal(p.id)
      else s.emit('miss')
    })
    s.on('line', (a) => {
      if (
        alive() &&
        !r.paused &&
        r.phase === 'Jeu' &&
        r.mode === 'Dessin' &&
        s.id === r.actor &&
        Array.isArray(a) &&
        (a.length === 0 ||
          (a.length === 5 &&
            Number.isInteger(a[4]) &&
            a[4] >= 0 &&
            a[4] <= 5 &&
            a.slice(0, 4).every((x) => Number.isFinite(x) && x >= 0 && x <= 1)))
      ) {
        if (!a.length) r.lines = []
        else if (r.lines.length < 5000) r.lines.push(a)
        io.to(r.host).emit('line', a)
        if (!a.length || r.lines.length % 80 === 0) saves.save(r)
      }
    })
    function remove(id) {
      r.players = r.players.filter((x) => x.id !== id)
      r.answers.delete(id)
      if (id === r.remote) {
        r.remote = null
        if (r.rounds[0]?.q?.video) return finish()
      }
      if (!r.players.length && r.phase !== 'Salon') return finish()
      if (r.actor === id) r.actor = r.players[0]?.id
      if (r.spy === id && r.mode === 'Imposteur' && r.phase === 'Jeu')
        return reveal(null, true)
      send()
    }
    s.on('control', (d) => {
      if (!alive() || !admin() || !d || r.waitingTV) return
      const { cmd, value } = d
      if (cmd === 'lock' && r.phase === 'Salon') r.locked = !r.locked
      else if (
        cmd === 'family' &&
        r.phase === 'Salon' &&
        typeof value === 'string'
      )
        r.family = value.trim().slice(0, 40)
      else if (cmd === 'midnight') r.midnight = !r.midnight
      else if (cmd === 'fire') {
        for (const x of [r.host, ...r.players.map((p) => p.id)])
          io.to(x).emit('fire')
        return
      } else if (
        cmd === 'points' &&
        r.phase !== 'Podium' &&
        Number.isInteger(value?.delta) &&
        Math.abs(value.delta) <= 10000
      ) {
        const player = r.players.find((x) => x.id === value.id)
        if (player) player.score = Math.max(0, player.score + value.delta)
      } else if (
        cmd === 'seconds' &&
        [10, 15, 20, 30, 45, 60].includes(value)
      ) {
        r.seconds = value
        if (r.phase === 'Jeu' && quiz(r.mode) && r.correct !== null) {
          const elapsed =
            r.duration - (r.paused ? r.remaining : r.until - Date.now())
          r.duration = value * 1000 * scale
          schedule(Math.max(1000 * scale, r.duration - elapsed))
        }
      } else if (
        cmd === 'program' &&
        !['Salon', 'Podium'].includes(r.phase) &&
        typeof value === 'string' &&
        /^(Quiz|Vote|Cadeaux|Dessin|Buzzer|Mime|Défi|Finale):([1-9]|10)$/.test(
          value,
        )
      ) {
        try {
          const extra = plan({ list: value }, r.players)
          const block = r.rounds[r.idx].block + 1
          if (r.idx + 1 + extra.length > 250)
            return emit('Limite de 250 tours.')
          r.rounds.splice(r.idx + 1, 0, ...extra.map((x) => ({ ...x, block })))
          for (const x of r.rounds.slice(r.idx + 1 + extra.length)) x.block += 2
        } catch (e) {
          return emit(e.message)
        }
      } else if (cmd === 'volume' && Number.isFinite(value))
        r.volume = Math.max(0, Math.min(100, value))
      else if (cmd === 'kick' && r.players.some((x) => x.id === value)) {
        const live = io.sockets.sockets.get(value)
        if (live) return live.disconnect(true)
        const key = r.players.find((x) => x.id === value).token
        clearTimeout(pending.get(key)?.timeout)
        pending.delete(key)
        return remove(value)
      } else if (cmd === 'reset' && r.phase === 'Podium') {
        r.rounds = []
        r.players.forEach((x) => (x.stats = {}))
        r.answers.clear()
        r.mode = ''
        r.players.forEach((x) => (x.score = x.gain = 0))
        return phase('Salon', 0)
      } else if (cmd === 'unpair' && tv() && r.phase === 'Salon')
        r.remote = null
      else if (['Salon', 'Podium'].includes(r.phase)) return
      else if (cmd === 'pause' && r.phase === 'Lecteur') return
      else if (cmd === 'pause') {
        if (r.paused) {
          r.paused = false
          schedule(r.remaining)
        } else {
          r.remaining = Math.max(0, r.until - Date.now())
          r.paused = true
          clearTimeout(r.timer)
        }
      } else if (cmd === 'rank') r.ranking = !r.ranking
      else if (cmd === 'end') return finish()
      else if (!r.paused) {
        if (
          cmd === 'winner' &&
          r.mode !== 'Dessin' &&
          r.phase === 'Jeu' &&
          !r.options.length
        )
          return reveal(value)
        if (cmd === 'manualYT' && tv() && r.phase === 'Lecteur')
          return advance()
        if (cmd === 'next' && r.phase !== 'Lecteur') return advance()
        if (
          cmd === 'skip' &&
          ['Choix', 'Jeu', 'Décompte', 'Lecteur'].includes(r.phase)
        )
          return reveal(null, true)
        if (cmd === 'block') {
          const b = r.rounds[r.idx].block
          while (r.rounds[r.idx]?.block === b) r.idx++
          return begin()
        }
      }
      send()
    })
    const previous = s.handshake.auth?.resume
    if (previous) {
      const entry = pending.get(previous)
      if (
        !entry ||
        rooms.get(entry.room.code) !== entry.room ||
        (entry.player && !entry.room.players.includes(entry.player))
      ) {
        s.emit('expired')
        return
      }
      clearTimeout(entry.timeout)
      pending.delete(previous)
      r = entry.room
      p = entry.player
      const old = entry.id
      for (const field of ['host', 'remote', 'actor', 'spy'])
        if (r[field] === old) r[field] = s.id
      if (p) p.id = s.id
      if (r.answers.has(old)) {
        r.answers.set(s.id, r.answers.get(old))
        r.answers.delete(old)
      }
      ticket()
      if (tv() && r.waitingTV) {
        r.waitingTV = false
        r.paused = false
        schedule(r.remaining)
      }
      send()
      if (
        r.phase === 'Jeu' &&
        r.mode === 'Dessin' &&
        (tv() || r.actor === s.id)
      )
        s.emit('repaint', r.lines || [])
    }
    s.on('disconnect', (reason) => {
      if (!alive()) return
      if (
        reason === 'server namespace disconnect' ||
        reason === 'client namespace disconnect'
      )
        return expire()
      if (p) saves.save(r)
      if (tv() && !r.paused && r.duration > 0) {
        r.remaining = Math.max(0, r.until - Date.now())
        r.waitingTV = true
        r.paused = true
        clearTimeout(r.timer)
        send()
      }
      const timeout = setTimeout(() => {
        pending.delete(token)
        expire()
      }, saves.ttl)
      timeout.unref()
      pending.set(token, { room: r, player: p, id: s.id, timeout })
    })
    function expire() {
      if (!alive()) return
      if (tv()) {
        clearTimeout(r.timer)
        rooms.delete(r.code)
        saves.save(r, true)
        for (const [key, entry] of pending)
          if (entry.room === r) pending.delete(key)
        for (const x of r.players) io.to(x.id).emit('closed')
      } else remove(s.id)
    }
  })
}
module.exports.plan = plan
module.exports.games = games
module.exports.bank = bank
