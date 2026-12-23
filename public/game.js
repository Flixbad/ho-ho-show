const $=id=>document.getElementById(id),s=io(),v=$('view'),mode=$('mode'),file=$('file')
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let host=false,last='',active=false
for(let i=0;i<55;i++){
 const flake=document.createElement('i');flake.textContent='•'
 flake.style.cssText='left:'+Math.random()*96+'%;animation-delay:-'+Math.random()*14+'s;animation-duration:'+(5+Math.random()*9)+'s'
 document.body.append(flake)
}
const logo='<h1>Ho Ho<br>Show</h1>'
const code=new URLSearchParams(location.search).get('code')
function join(){
 v.innerHTML=logo+'<form><input id="code" inputmode="numeric" placeholder="Code du salon" required pattern="[0-9]{6}"><br><select id="avatar">'+['🎅','🦌','🐻','⛄','🧝','🐧','🦊','🐼'].map(x=>'<option>'+x+'</option>').join('')+'</select><input id="name" required maxlength="18" placeholder="Ton pseudo" style="width:60%"><button>Entrer dans le chalet</button></form>'
 $('code').value=code||''
 v.querySelector('form').onsubmit=e=>{e.preventDefault();s.emit('join',{code:$('code').value,name:$('avatar').value+' '+$('name').value})}
}
if(code)join()
else{
 v.innerHTML=logo+'<button class="red" id="create">Créer une partie sur la TV</button><button id="join">Rejoindre sur téléphone</button>'
 $('create').onclick=()=>{host=true;s.emit('create')}
 $('join').onclick=join
}
for(const m of ['Quiz','Bombe','Bluff','Vote','Cadeaux','Buzzer','Mime','Dessin','Imposteur','Défi','Photo','Blind test'])mode.add(new Option(m,m))
mode.onchange=()=>{
 $('custom').hidden=mode.value!=='Quiz'
 file.hidden=!['Photo','Blind test'].includes(mode.value)
 file.accept=mode.value==='Photo'?'image/*':'audio/*';file.value=''
}
mode.onchange()
$('start').onclick=()=>{
 $('media').replaceChildren()
 if(!file.hidden){
  if(!file.files.length)return alert('Choisis un fichier sur cet appareil.')
  const el=document.createElement(mode.value==='Photo'?'img':'audio')
  el.controls=true;el.src=URL.createObjectURL(file.files[0]);$('media').append(el)
 }
 s.emit('start',{mode:mode.value,custom:$('custom').value,double:$('dbl').checked})
}
$('end').onclick=()=>s.emit('end')
s.on('notice',msg=>alert(msg))
s.on('closed',()=>location.reload())
s.on('disconnect',()=>{if(active)location.reload()})
function line([x,y,a,b]){
 const c=$('pad')?.getContext('2d');if(!c)return
 c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(x*600,y*360);c.lineTo(a*600,b*360);c.stroke()
}
s.on('line',line)
s.on('state',r=>{
 active=true;$('box').className=''
 const play=r.phase==='Jeu',end=r.phase==='Podium',actor=r.players.find(x=>x.id===r.actor),mine=r.actor===s.id
 const url=location.origin+'/?code='+r.code
 $('controls').hidden=!host||play||end||!r.players.length
 if(!play)$('media').replaceChildren()
 const old=$('pad')
 let h='<small>HO HO SHOW · '+r.code+' · '+r.phase.toUpperCase()+'</small>'
 if(!host&&!end)h+='<details><summary>🤫 Mission secrète</summary>'+r.mission+'</details>'
 if(r.phase==='Salon')h+=host?'<img width="190" alt="QR code du salon" src="/qr?url='+encodeURIComponent(url)+'"><h2>Code '+r.code+'</h2>Scanne pour entrer dans le chalet':'<h2>Bienvenue au chalet !</h2>La partie va commencer…'
 if(play){
  h+='<small>Manche '+r.n+' · '+r.mode+(r.double?' ×2':'')+'</small><h2>'+esc(r.title)+'</h2>'
  if(['Bluff','Bombe','Mime','Dessin','Défi'].includes(r.mode))h+='Au tour de '+esc(actor?.name||'joueur déconnecté')
  if(r.secret)h+='<p>🤫 '+esc(r.secret)+'</p>'
  if(r.mode==='Dessin'&&(host||mine))h+='<br><canvas id="pad" width="600" height="360"></canvas>'
  if(host){
   if(r.options.length)h+='<p>'+r.options.map(esc).join(' · ')+'</p>'
   else{
    const first=r.players.find(x=>x.done)
    if(first)h+='<h2>⚡ '+esc(first.name)+'</h2>'
    h+='<p>Attribuer les points à</p>'+r.players.map((x,i)=>'<button data-win="'+i+'">'+esc(x.name)+'</button>').join('')
   }
   h+='<div><button id="reveal">'+(r.options.length?'Révéler':'Aucun gagnant')+'</button></div>'
  }else if(r.mode==='Bombe'&&!mine)h+='<p>Prépare-toi !</p>';else if(r.locked)h+='<p>✓ Réponse enregistrée</p>'
  else if(r.options.length||!r.players.some(x=>x.done))h+='<div>'+(r.options.length?r.options:['⚡ Buzz !']).map((x,i)=>'<button data-i="'+i+'">'+esc(x)+'</button>').join('')+'</div>'
 }
 if(r.phase==='Résultats')h+='<h2>'+esc(r.result)+'</h2>'
 if(end)h+='<h2>🏆 Joyeux Noël !</h2><button onclick="location.href=location.pathname">Accueil</button>'
 if(host||!play)h+=[...r.players].sort((a,b)=>b.score-a.score).map((x,i)=>'<p>'+(end?(['🥇','🥈','🥉'][i]||''):'')+esc(x.name)+' · <b>'+x.score+' pts</b>'+(play&&x.done?' ✓':'')+'</p>').join('')
 v.innerHTML=h
 if($('reveal'))$('reveal').onclick=()=>s.emit('reveal')
 v.querySelectorAll('[data-win]').forEach(b=>b.onclick=()=>s.emit('reveal',r.players[b.dataset.win].id))
 v.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>s.emit('answer',+b.dataset.i))
 const pad=$('pad')
 if(pad&&old&&last===r.n)pad.getContext('2d').drawImage(old,0,0)
 last=r.n
 if(pad&&mine){
  let prev
  const point=e=>{const b=pad.getBoundingClientRect();return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height]}
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);prev=point(e)}
  pad.onpointermove=e=>{if(!prev)return;const next=point(e),a=prev.concat(next);line(a);s.emit('line',a);prev=next}
  pad.onpointerup=pad.onpointercancel=()=>prev=null
 }
})