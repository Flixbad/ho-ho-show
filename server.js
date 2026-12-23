const app=require('express')(), http=require('http').createServer(app)
const io=new (require('socket.io').Server)(http), qr=require('qrcode')
const rooms=new Map()
app.use(require('express').static('public'))
app.get('/qr',async(req,res)=>{
  const url=String(req.query.url)
  if(url.length>300)return res.sendStatus(400)
  res.type('svg').send(await qr.toString(url,{type:'svg'}))
})
const quiz=[
 ['Combien de faces a un cube ?','6','4','8','12'],
 ['Quel pays a pour capitale Helsinki ?','Finlande','Norvège','Suède','Islande'],
 ['Quel animal accompagne le Père Noël ?','Renne','Cerf','Élan','Daim'],
 ['Combien de minutes en deux heures et quart ?','135','125','145','150'],
 ['Quel ingrédient fait gonfler une brioche ?','Levure','Sel','Beurre','Lait'],
 ['Quel océan borde le Portugal ?','Atlantique','Indien','Pacifique','Arctique']]
const pick=a=>a[Math.floor(Math.random()*a.length)]
const missions=['Fais applaudir la table','Fais dire « raclette » à quelqu’un','Fais chanter un refrain','Place « ornithorynque » deux fois','Obtiens trois tope-là']
const words=['Une dinde en patins','Un sapin qui danse','Une luge','Une cheminée','Un renne enrhumé']
io.on('connection',s=>{
 let r,p
 const host=()=>r?.host===s.id
 function send(){
  for(const id of [r.host,...r.players.map(x=>x.id)]){
   const me=r.players.find(x=>x.id===id)
   io.to(id).emit('state',{code:r.code,phase:r.phase,n:r.n,mode:r.mode,title:r.title,options:r.options,
    players:r.players.map(({id,name,score})=>({id,name,score,done:r.answers.has(id)})),
    actor:r.actor,secret:r.mode==='Imposteur'?(id===r.spy?'Tu es l’imposteur':me?r.word:''):['Mime','Dessin'].includes(r.mode)&&id===r.actor?r.word:'',
    mission:me?.mission,result:r.result,locked:r.answers.has(id),double:r.double})
  }
 }
 s.on('create',()=>{
  if(r||rooms.size>=200)return
  let code
  do code=String(require('crypto').randomInt(100000,1000000));while(rooms.has(code))
  r={host:s.id,code,players:[],phase:'Salon',answers:new Map(),n:0}
  rooms.set(code,r);send()
 })
 s.on('join',data=>{
  if(r)return
  const room=rooms.get(data?.code),name=String(data?.name||'').trim().slice(0,24)
  if(!room||!name||room.players.length>=30||room.phase==='Podium')return s.emit('notice','Vérifie ton code et ton pseudo, ou la disponibilité du salon.')
  r=room;p={id:s.id,name,score:0,mission:pick(missions)}
  r.players.push(p);send()
 })
 s.on('start',data=>{
  if(!host()||!r.players.length||r.phase==='Jeu')return
  const m=data?.mode
  if(!['Quiz','Bombe','Bluff','Vote','Cadeaux','Buzzer','Mime','Dessin','Imposteur','Défi','Photo','Blind test'].includes(m))return
  r.mode=m;r.phase='Jeu';r.n++;r.double=!!data.double;r.answers.clear();r.result=''
  r.actor=pick(r.players).id;r.spy=pick(r.players).id;r.word=pick(words)
  r.options=[];r.title=m
  if(m==='Bluff')r.title='Deux vérités et un mensonge · Qui saura le démasquer ?'
  if(m==='Bombe'){
   r.title='💣 Cite un plat de fête et passe la bombe !'
   r.options=r.players.map(x=>x.name)
   r.timer=setTimeout(()=>{
    r.phase='Résultats'
    r.result='💥 '+(r.players.find(x=>x.id===r.actor)?.name||'Boum !')
    for(const x of r.players)if(x.id!==r.actor)x.score+=r.double?200:100
    send()
   },12000+Math.random()*18000)
  }
  if(m==='Quiz'){
   const custom=String(data.custom||'').slice(0,300).split('|').map(x=>x.trim())
   const [q,...a]=custom.length===5&&custom.every(Boolean)?custom:quiz[(r.n-1)%quiz.length]
   r.title=q;r.correct=a[0];r.options=a.sort(()=>Math.random()-.5)
  }
  if(m==='Vote')r.title=pick(['Qui finirait les chocolats en cachette ?','Qui oublierait son cadeau dans la voiture ?','Qui survivrait le mieux au pôle Nord ?'])
  if(m==='Imposteur'){r.title='Donnez chacun un indice puis votez pour le suspect';r.word=pick(['Flocon','Chocolat','Traîneau','Guirlande'])}
  if(['Vote','Imposteur'].includes(m))r.options=r.players.map(x=>x.name)
  if(m==='Cadeaux'){r.options=['🎁 Rouge','🎁 Or','🎁 Vert'];r.values=[0,100,300].sort(()=>Math.random()-.5)}
  if(m==='Défi')r.title=pick(['Chante un refrain en miaulant','Imite le rire du Père Noël','Vends une boule de neige en 20 secondes'])
  send()
 })
 s.on('answer',i=>{
  if(!p||r.phase!=='Jeu'||r.answers.has(s.id)||!Number.isInteger(i))return
  if(r.options.length? !r.options[i] : r.answers.size)return
  if(r.mode==='Bombe'){
   if(r.actor===p.id&&r.players[i]){r.actor=r.players[i].id;send()}
   return
  }
  r.answers.set(s.id,i);send()
 })
 s.on('line',a=>{
  if(r?.phase==='Jeu'&&r.mode==='Dessin'&&s.id===r.actor&&Array.isArray(a)&&a.length===4&&a.every(x=>Number.isFinite(x)&&x>=0&&x<=1))io.to(r.host).emit('line',a)
 })
 s.on('reveal',winner=>{
  if(!host()||r.phase!=='Jeu')return
  clearTimeout(r.timer);const tally=r.options.map((_,i)=>[...r.answers.values()].filter(v=>v===i).length)
  const spy=r.players.find(x=>x.id===r.spy)?.name
  r.result=({Quiz:r.correct,Vote:r.options.map((v,i)=>v+' × '+tally[i]).join(' · '),Imposteur:'Imposteur → '+spy+' · '+r.word,Cadeaux:r.values?.join(' / ')+' pts',Mime:r.word,Dessin:r.word})[r.mode]||'Manche terminée'
  for(const x of r.players){
   const i=r.answers.get(x.id),a=r.options[i]
   let pts=x.id===winner?100:0
   if(r.mode==='Quiz')pts=a===r.correct?100:0
   if(r.mode==='Vote')pts=tally[i]&&tally[i]===Math.max(...tally)?100:0
   if(r.mode==='Imposteur')pts=a===spy&&x.id!==r.spy?100:0
   if(r.mode==='Cadeaux')pts=r.values[i]||0
   x.score+=pts*(r.double?2:1)
  }
  r.phase='Résultats';send()
 })
 s.on('end',()=>{if(host()){r.phase='Podium';send()}})
 s.on('disconnect',()=>{
  if(!r)return
  if(host()){clearTimeout(r.timer);rooms.delete(r.code);for(const x of r.players)io.to(x.id).emit('closed')}
  else{r.players=r.players.filter(x=>x!==p);r.answers.delete(s.id);send()}
 })
})
if(require.main===module)http.listen(process.env.PORT||3000)
module.exports={http,io}
