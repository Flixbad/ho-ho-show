const clips = `Variété française
oiKj0Z_Xnjc|Stromae|Papaoutai|2013
VHoT4N43jK8|Stromae|Alors on danse|2009
CAMWdvo71ls|Stromae|Tous les mêmes|2013
-boDeijWuOY|Jean-Jacques Goldman|Quand la musique est bonne|1982
M7X6oYg6iro|Indochine|L’Aventurier|1982
Hi7Rx3En7-k|Angèle|Balance ton quoi|2018
Rap français
4bPGxLxogvw|Gims & Niska|Sapés comme jamais|2015
7ceNf9qJjgc|IAM|Je danse le Mia|1993
oGdhZyS2ozo|Orelsan|La Terre est ronde|2011
3r9vJI5OiV8|Naps|La Kiffance|2021
OC2R5fvJsxo|Diam’s|La Boulette|2006
8NyParAaNos|Soprano & Vincenzo|Le Coach|2018
Rock
fJ9rUzIMcZQ|Queen|Bohemian Rhapsody|1975
L_jWHffIx5E|Smash Mouth|All Star|1999
6Ejga4kJUts|The Cranberries|Zombie|1994
0J2QdDbelmY|The White Stripes|Seven Nation Army|2003
hT_nvWreIhg|OneRepublic|Counting Stars|2013
RBumgq5yVrA|Passenger|Let Her Go|2012
Pop internationale
Zi_XLOBDo_Y|Michael Jackson|Billie Jean|1982
dQw4w9WgXcQ|Rick Astley|Never Gonna Give You Up|1987
rYEDA3JcQqw|Adele|Rolling in the Deep|2010
YQHsXMglC9A|Adele|Hello|2015
JGwWNGJdvx8|Ed Sheeran|Shape of You|2017
09R8_2nJtjg|Maroon 5|Sugar|2014
Dance et soirée
kJQP7kiw5Fk|Luis Fonsi & Daddy Yankee|Despacito|2017
OPf0YbXqDm0|Mark Ronson & Bruno Mars|Uptown Funk|2014
60ItHLz5WEA|Alan Walker|Faded|2015
5NV6Rdv1a3I|Daft Punk|Get Lucky|2013
pRpeEdMmmQ0|Shakira|Waka Waka|2010
4NRXx6U8ABQ|The Weeknd|Blinding Lights|2019`
let category
const catalog = []
for (const line of clips.split('\n')) {
  if (!line.includes('|')) {
    category = line
    continue
  }
  const [id, artist, title, year] = line.split('|')
  catalog.push({ id, artist, title, year: +year, category })
}
function plan(cfg, mix) {
  const count = Number(cfg.count)
  if (![1, 3, 5, 10, 15].includes(count))
    throw Error('Nombre de clips invalide.')
  const field = cfg.byArtist ? 'artist' : 'title'
  const list = catalog.filter(
    (t) =>
      (!cfg.categories?.length || cfg.categories.includes(t.category)) &&
      t.year >= Number(cfg.from || 1970) &&
      t.year <= Number(cfg.to || 2026) &&
      (!cfg.artist ||
        t.artist.toLowerCase().includes(String(cfg.artist).toLowerCase())),
  )
  if (!list.length) throw Error('Aucun clip pour ces filtres.')
  const history = Array.isArray(cfg.history) ? cfg.history.slice(-100) : []
  const selected = mix(list)
    .sort((a, b) => history.lastIndexOf(a.id) - history.lastIndexOf(b.id))
    .slice(0, count)
  const choices = [...new Set(list.map((t) => t[field]))]
  const pool =
    choices.length >= 4 ? choices : [...new Set(catalog.map((t) => t[field]))]
  return selected.map((video, i) => ({
    mode: 'YouTube',
    i,
    count: selected.length,
    block: 0,
    q: {
      video,
      text: cfg.byArtist ? 'Qui chante ?' : 'Quel est le titre ?',
      seconds: 15,
      correct: video[field],
      pool,
    },
  }))
}
module.exports = { plan, catalog }
