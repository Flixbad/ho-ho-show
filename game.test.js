const test=require('node:test'),assert=require('node:assert/strict')
const {http,io}=require('./server'),connect=require('socket.io-client').io
test('TV et deux téléphones', {timeout:10000},async t=>{
 await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve))
 const url='http://127.0.0.1:'+http.address().port
 const [tv,a,b]=[0,1,2].map(()=>connect(url))
 t.after(()=>{for(const x of [tv,a,b])x.close();io.close()})
 const next=x=>new Promise(resolve=>x.once('state',resolve))
 const act=(event,data,x=tv)=>{const wait=next(tv);x.emit(event,data);return wait}
 const {code}=await act('create')
 assert.match(await (await fetch(url+'/qr?url='+url)).text(),/<svg/)
 await act('join',{code,name:'A'},a)
 await act('join',{code,name:'B'},b)
 const q=await act('start',{mode:'Quiz',double:true})
 await act('answer',q.options.indexOf('6'),a)
 await act('answer',q.options.indexOf('4'),b)
 assert.deepEqual((await act('reveal')).players.map(x=>x.score),[200,0])
 for(const mode of ['Bombe','Bluff','Vote','Cadeaux','Buzzer','Mime','Dessin','Imposteur','Défi','Photo','Blind test']){
  assert.equal((await act('start',{mode})).mode,mode)
  assert.equal((await act('reveal')).phase,'Résultats')
 }
 assert.equal((await act('end')).phase,'Podium')
})