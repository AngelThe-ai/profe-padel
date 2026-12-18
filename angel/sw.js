const C='profe-padel-v4';
const FILES=['./','./index.html','./manifest.json','./icon.svg','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
  e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});

/* ===== Aviso diario: llega un "toque" vacío a las 19 hs y acá se arma el resumen con los datos del celular ===== */
const BLOQ=[[8,10],[10,12],[12,14],[14,16],[16,18],[18,20],[20,22],[22,24]];
const DL=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const fn=n=>String(n||'').trim().split(/\s+/)[0];
function leer(){return new Promise(res=>{const r=indexedDB.open('profepadel',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('kv');
  r.onsuccess=()=>{try{const q=r.result.transaction('kv').objectStore('kv').get(self.registration.scope);q.onsuccess=()=>res(q.result||null);q.onerror=()=>res(null)}catch(e){res(null)}};
  r.onerror=()=>res(null)})}
function resumen(D){
  const m=new Date();m.setDate(m.getDate()+1);const f=ymd(m),dow=m.getDay(),dia=`${DL[dow]} ${m.getDate()}/${m.getMonth()+1}`;
  const al=id=>D.alumnos.find(a=>a.id===id);
  const cl=D.clases.filter(c=>c.profe===D.profe&&c.fecha===f),ca=D.canchas.filter(c=>c.profe===D.profe&&c.fecha===f);
  const ev=[...cl.map(c=>({h:c.hora,t:(c.tipo==='Grupal'?'Grupal: ':'Clase con ')+c.alumnos.map(al).filter(Boolean).map(a=>fn(a.nombre)).join(', ')+' · C'+c.cancha})),
            ...ca.map(c=>({h:c.hora,t:`Cancha abierta ${c.cat}ª (${c.jugadores.length}/4)`}))].sort((a,b)=>a.h.localeCompare(b.h));
  if(ev.length)return{title:`Mañana tenés ${ev.length} turno${ev.length===1?'':'s'} 🎾`,
    body:ev.slice(0,6).map(e=>`${e.h} · ${e.t}`).join('\n')+(ev.length>6?`\n+${ev.length-6} más`:'')};
  const ya=new Set();D.clases.concat(D.canchas).forEach(c=>{if(c.fecha===f)(c.alumnos||c.jugadores).forEach(x=>ya.add(x))});
  const ult=id=>{let u='';D.clases.forEach(c=>{if(c.alumnos.includes(id)&&c.fecha<f&&c.fecha>u)u=c.fecha});return u};
  const lib=D.alumnos.filter(a=>a.profe===D.profe&&!ya.has(a.id)&&(a.disp[dow]||[]).length)
    .map(a=>({a,u:ult(a.id)})).sort((x,y)=>x.u.localeCompare(y.u));
  if(!lib.length)return{title:`Mañana (${dia}) no tenés clases`,body:'Nadie tiene disponibilidad cargada para mañana. ¡Aprovechá a descansar! 😉'};
  const top=lib.slice(0,4).map(x=>`${fn(x.a.nombre)} (${x.a.disp[dow].slice().sort((p,q)=>p-q).map(b=>BLOQ[b][0]).join('/')} hs)`);
  let best=null;BLOQ.forEach(([s],b)=>{const n=lib.filter(x=>x.a.disp[dow].includes(b)).length;if(!best||n>best.n)best={s,n}});
  return{title:'Mañana no tenés clases agendadas 📅',
    body:`Podés ofrecerle clase a: ${top.join(', ')}${lib.length>4?` y ${lib.length-4} más`:''}.`+(best&&best.n>=4?`\nA las ${best.s} hs pueden ${best.n}: ¡armá una cancha abierta!`:'')};
}
self.addEventListener('push',e=>{
  e.waitUntil(leer().then(x=>{let r;try{r=x&&x.D?resumen(x.D):null}catch(err){r=null}
    r=r||{title:'Profe Pádel 🎾',body:'Revisá tu agenda de mañana.'};
    return self.registration.showNotification(r.title,{body:r.body,icon:'icon-192.png',badge:'icon-192.png',tag:'agenda-manana',renotify:true,
      vibrate:[80,40,80],data:{url:self.registration.scope+'?v=manana'}})}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();const url=(e.notification.data&&e.notification.data.url)||self.registration.scope;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
    const c=cs.find(w=>w.url.startsWith(self.registration.scope));
    if(c){c.postMessage({v:'manana'});return c.focus()}
    return self.clients.openWindow(url)}));
});
