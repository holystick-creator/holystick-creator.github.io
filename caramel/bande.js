/* La bande : un petit code à partager, et les téléphones se retrouvent tout seuls.
   Tout est chiffré avec ce code : le relais ne voit passer que des octets illisibles.
   Dès que c'est possible, les téléphones se parlent directement, sans relais. */
window.BANDE=(()=>{
 const K='ile-caramel-v1-bande',AL='ABCDEFGHJKMNPQRSTUVWXYZ23456789',E=new TextEncoder(),D=new TextDecoder(),now=()=>performance.now();
 const RELAIS=window.__relais||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
 const GLACE=[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}];
 const hasard=n=>crypto.getRandomValues(new Uint8Array(n)),hex=u=>[...u].map(x=>x.toString(16).padStart(2,'0')).join('');
 const lis=()=>{try{return propre(localStorage.getItem(K)||'')}catch(e){return''}};
 /* retrouve un code dans ce que l'on tape ou colle : lien, message entier, ou juste les huit signes */
 const propre=t=>{t=String(t||'').toUpperCase();const R=`[${AL}]{4}`,m=new RegExp(`AMIS=(${R})-?(${R})(?![A-Z0-9])`).exec(t)||new RegExp(`(?:^|[^A-Z0-9])(${R})\\s?[-–—]\\s?(${R})(?![A-Z0-9])`).exec(t)||new RegExp(`^(${R})(${R})$`).exec(t.replace(/[^A-Z0-9]/g,''));return m?m[1]+'-'+m[2]:''};
 const neuf=()=>{let s='';while(s.length<8){const b=hasard(1)[0];if(b<AL.length*8)s+=AL[b%AL.length]}return s.slice(0,4)+'-'+s.slice(4)};
 const cles=async code=>{const b=await crypto.subtle.importKey('raw',E.encode(code),'PBKDF2',false,['deriveBits']),d=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:E.encode('ile-de-caramel/bande/1'),iterations:250000},b,384));return{sujet:'caramel1/'+hex(d.slice(0,12))+'/',k:await crypto.subtle.importKey('raw',d.slice(16,48),'AES-GCM',false,['encrypt','decrypt'])}};
 /* ---------- le relais : juste ce qu'il faut de MQTT ---------- */
 const txt=s=>{const b=E.encode(s),u=new Uint8Array(b.length+2);u[0]=b.length>>8;u[1]=b.length&255;u.set(b,2);return u},avecL=b=>{const u=new Uint8Array(b.length+2);u[0]=b.length>>8;u[1]=b.length&255;u.set(b,2);return u};
 const paquet=(h,...L)=>{let n=0;for(const p of L)n+=p.length;const T=[];let x=n;do{let b=x%128;x=Math.floor(x/128);if(x)b|=128;T.push(b)}while(x);const u=new Uint8Array(1+T.length+n);u[0]=h;u.set(T,1);let o=1+T.length;for(const p of L){u.set(p,o);o+=p.length}return u};
 const relais=(url,S)=>{const r={url,ok:false,bon:0};let ws=null,att=900,mort=false,buf=new Uint8Array(0),tp=0,tr=0,tv=0;
  const coupe=()=>{clearInterval(tp);clearTimeout(tv);const a=r.ok;r.ok=false;if(ws){ws.onopen=ws.onmessage=ws.onclose=ws.onerror=null;try{ws.close()}catch(e){}ws=null}if(a)S.lien()},encore=()=>{coupe();if(mort)return;clearTimeout(tr);tr=setTimeout(va,att*(.8+Math.random()*.4));att=Math.min(20000,att*1.7)};
  const va=()=>{if(mort||ws)return;buf=new Uint8Array(0);try{ws=new WebSocket(url,'mqtt')}catch(e){encore();return}ws.binaryType='arraybuffer';tv=setTimeout(encore,9000);
   ws.onopen=()=>{const w=S.adieu;ws.send(paquet(0x10,Uint8Array.of(0,4,77,81,84,84,4,w?6:2,0,40),txt('c'+hex(hasard(9))),...(w?[txt(S.sujet+S.moi),avecL(w)]:[])))};
   ws.onclose=ws.onerror=encore;
   ws.onmessage=e=>{const n=new Uint8Array(e.data),u=new Uint8Array(buf.length+n.length);u.set(buf);u.set(n,buf.length);buf=u;for(;;){if(buf.length<2)return;let L=0,m=1,i=1,b;do{if(i>=buf.length)return;b=buf[i++];L+=(b&127)*m;m*=128}while(b&128&&i<6);if(buf.length<i+L)return;const t=buf[0]>>4,p=buf.subarray(i,i+L),q=buf[0]>>1&3;
     if(t===2){if(p[1]){encore();return}ws.send(paquet(0x82,Uint8Array.of(0,1),txt(S.sujet+'+'),Uint8Array.of(0)))}
     else if(t===9){clearTimeout(tv);r.ok=true;att=900;tp=setInterval(()=>{try{ws.send(Uint8Array.of(0xc0,0))}catch(x){encore()}},25000);S.lien()}
     else if(t===3){const k=p[0]<<8|p[1],qui=D.decode(p.subarray(2,2+k)).slice(S.sujet.length);if(qui!==S.moi)S.recu(p.slice(2+k+(q?2:0)),r)}
     buf=buf.slice(i+L)}}};
  r.pub=b=>{if(!r.ok||ws.bufferedAmount>6e4)return false;try{ws.send(paquet(0x30,txt(S.sujet+S.moi),b));return true}catch(e){return false}};r.fin=()=>{mort=true;clearTimeout(tr);if(r.ok)try{ws.send(Uint8Array.of(0xe0,0))}catch(e){}coupe()};r.vite=f=>{if(!r.ok||f){att=900;clearTimeout(tr);coupe();va()}};va();return r};
 /* ---------- la salle : même langage que le jeu en ligne ---------- */
 const salle=async code=>{const {sujet,k}=await cles(code),moi=hex(hasard(8)),S={sujet,moi,adieu:null},P=new Map();let etat={},seq=0,sale=true,fini=false,tE=0,vif=false,cbP=null,cbC=null,cbF=null,tc=0;
  const chif=async o=>{const iv=hasard(12),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},k,E.encode(JSON.stringify(o)))),u=new Uint8Array(12+c.length);u.set(iv);u.set(c,12);return u},dech=async b=>JSON.parse(D.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12)},k,b.subarray(12))));
  S.adieu=await chif({p:moi,bye:1,h:Date.now()});
  const dit=(j=[],u=[],l=[])=>{if(cbP&&!fini)cbP({joined:j,updated:u,left:l,peers:[]})},vue=q=>({peer:q.id,kind:'human',presence:q.e});
  const part=(q,n=0)=>{if(!P.delete(q.id))return;coupeD(q);dit([],[],[vue(q)]);S.partis.set(q.id,{q:n||q.q,t:now()})};S.partis=new Map();
  const etatR=(id,m)=>{let q=P.get(id),j=false;if(!q){const a=S.partis.get(id);if(a&&m.q<=a.q&&now()-a.t<6e4)return;if(P.size>10)return;q={id,q:0,e:{},vu:0,d:null,pc:null,es:0,tE:0,tp:0};P.set(id,q);j=true;sale=true}if(!(m.q>q.q))return;q.q=m.q;q.vu=now();q.e=m.e&&typeof m.e==='object'?m.e:{};dit(j?[vue(q)]:[],j?[]:[vue(q)]);if(j)direct(q)};
  S.recu=async(b,r)=>{if(fini||b.length<29||b.length>6e4)return;let m;try{m=await dech(b)}catch(e){return}if(!m||typeof m.p!=='string'||m.p===moi||!/^[0-9a-f]{16}$/.test(m.p))return;if(r)r.bon=now();if(m.bye){const q=P.get(m.p);/* un relais qui lâche n'est pas un départ : on vérifie que l'ami ne parle plus ailleurs */if(q){const v=q.vu;setTimeout(()=>{if(P.get(m.p)===q&&q.vu===v)part(q)},m.h&&!m.fin?3500:0)}return}if(m.s){if(m.a===moi)signe(m.p,m.s);return}etatR(m.p,m)};
  const R=RELAIS.map(u=>relais(u,S));S.lien=()=>{const v=R.some(r=>r.ok)||[...P.values()].some(q=>q.d);clearTimeout(tc);if(v){sale=true;if(!vif){vif=true;cbC?.(true)}}else if(vif)tc=setTimeout(()=>{vif=false;cbC?.(false)},1500)};
  /* on publie sur deux relais à la fois : si l'un tombe, l'autre porte déjà la voix */
  const pub=async o=>{const b=await chif(o);let n=0;const t=now(),L=R.filter(r=>r.ok).sort((a,c)=>(t-c.bon<9e3)-(t-a.bon<9e3));for(const r of L)if(n<2||!P.size)n+=r.pub(b)?1:0;return n};
  /* ---------- parler directement, de téléphone à téléphone ---------- */
  const coupeD=q=>{q.d=null;if(q.pc){const c=q.pc;q.pc=null;c.onconnectionstatechange=c.ondatachannel=null;try{c.close()}catch(e){}}clearTimeout(q.tp)};
  const canal=(q,d)=>{d.onopen=()=>{q.d=d;q.es=0;q.vd=now();sale=true;S.lien()};d.onclose=()=>{if(q.d===d){q.d=null;sale=true;reprend(q,4000)}};d.onmessage=e=>{q.vd=now();try{const m=JSON.parse(e.data);if(m&&P.get(q.id)===q)etatR(q.id,m)}catch(x){}}};
  const reprend=(q,ms)=>{clearTimeout(q.tp);if(moi>q.id&&q.es<6)q.tp=setTimeout(()=>{if(P.get(q.id)===q&&!q.d)direct(q)},ms)};
  const glace=c=>new Promise(r=>{if(c.iceGatheringState==='complete')return r();const f=()=>{if(c.iceGatheringState==='complete')r()};c.addEventListener('icegatheringstatechange',f);setTimeout(r,1800)});
  const fil=q=>{coupeD(q);const c=q.pc=new RTCPeerConnection({iceServers:GLACE});c.onconnectionstatechange=()=>{if(q.pc!==c)return;const s=c.connectionState;if(s==='failed'||s==='closed'){coupeD(q);sale=true;reprend(q,9000*(q.es+1))}else if(s==='disconnected'){q.d=null;sale=true}else if(s==='connected'&&!q.d&&q.dc?.readyState==='open'){q.d=q.dc}};return c};
  const direct=async q=>{if(!window.RTCPeerConnection||window.__sansP2P||moi<q.id)return;q.es++;try{const c=fil(q),d=q.dc=c.createDataChannel('c');canal(q,d);await c.setLocalDescription(await c.createOffer());await glace(c);if(q.pc!==c)return;await pub({p:moi,a:q.id,s:{t:'o',n:q.es,d:c.localDescription.sdp}});q.tp=setTimeout(()=>{if(q.pc===c&&!q.d){coupeD(q);reprend(q,15000*q.es)}},14000)}catch(e){coupeD(q);reprend(q,30000)}};
  const signe=async(id,s)=>{const q=P.get(id);if(!q||typeof s.d!=='string'||!window.RTCPeerConnection)return;try{if(s.t==='o'&&moi<id){if(q.so===s.d)return;q.so=s.d;const c=fil(q);c.ondatachannel=e=>{q.dc=e.channel;canal(q,e.channel);if(e.channel.readyState==='open')e.channel.onopen()};await c.setRemoteDescription({type:'offer',sdp:s.d});await c.setLocalDescription(await c.createAnswer());await glace(c);if(q.pc===c)await pub({p:moi,a:id,s:{t:'r',d:c.localDescription.sdp}})}else if(s.t==='r'&&q.pc&&q.pc.signalingState==='have-local-offer')await q.pc.setRemoteDescription({type:'answer',sdp:s.d})}catch(e){coupeD(q)}};
  /* ---------- le rythme ---------- */
  const bat=()=>{if(fini)return;const t=now();for(const q of[...P.values()]){if(q.d&&t-q.vd>6000){q.d=null;sale=true}if(t-q.vu>(q.d?9000:14000))part(q)}
   const L=[...P.values()],di=L.filter(q=>q.d),pr=di.length===L.length&&L.length>0;let o=null;const msg=()=>o||(o={p:moi,q:++seq,e:etat});
   if(di.length&&(sale&&t-(S.td||0)>=32||t-(S.td||0)>1000)){const j=JSON.stringify(msg());S.td=t;for(const q of di)if(q.d.bufferedAmount<3e4)try{q.d.send(j)}catch(e){q.d=null}if(pr)sale=false}
   const g=pr?4000:L.length?sale?92:1500:sale?1200:5000;if(R.some(r=>r.ok)&&t-tE>=g){tE=t;sale=false;pub(msg())}};
  const iv=setInterval(bat,16);
  let cache=0;const vis=()=>{if(document.hidden){cache=now();return}const long=cache&&now()-cache>8000;cache=0;for(const r of R)r.vite(long);for(const q of P.values())q.vu=Math.max(q.vu,now()-6000);sale=true};document.addEventListener('visibilitychange',vis);addEventListener('online',vis);const adieu=()=>{if(fini)return;for(const r of R)if(r.ok)r.pub(S.adieuF)};S.adieuF=await chif({p:moi,bye:1,fin:1,h:Date.now()});addEventListener('pagehide',adieu);
  return{moi,code,presence:async p=>{for(const c in p)if(p[c]===null)delete etat[c];else etat[c]=p[c];sale=true},onPeers:f=>{cbP=f;dit([{peer:moi,kind:'human',sameTab:true,presence:{}},...[...P.values()].map(vue)])},onConnection:(f,g)=>{cbC=f;cbF=g;if(vif)f(true)},
   ferme:()=>{if(fini)return;adieu();fini=true;clearInterval(iv);clearTimeout(tc);document.removeEventListener('visibilitychange',vis);removeEventListener('online',vis);removeEventListener('pagehide',adieu);for(const q of P.values())coupeD(q);setTimeout(()=>R.forEach(r=>r.fin()),250);cbF?.()},
   etatL:()=>({relais:R.map(r=>[r.url.replace(/^wss?:\/\/|[:/].*$/g,''),r.ok]),amis:[...P.values()].map(q=>[q.id.slice(0,4),q.d?'direct':'relais',q.es])})}};
 let cur=null,att9=null;
 return{lis,propre,neuf,code:lis,
  garde:c=>{try{c?localStorage.setItem(K,c):localStorage.removeItem(K)}catch(e){}cur?.ferme();cur=null;att9=null},
  ouvre:()=>{const c=lis();if(!c||!window.crypto?.subtle||!window.WebSocket)return Promise.resolve(null);return att9||=salle(c).then(s=>{if(lis()!==c){s.ferme();return null}return cur=s}).catch(()=>null)},
  etat:()=>cur?.etatL()}})();
