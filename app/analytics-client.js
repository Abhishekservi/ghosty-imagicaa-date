(()=>{'use strict';
if(location.pathname!=='/'||location.protocol==='file:')return;
const $=id=>document.getElementById(id),KEY='imagicaa-analytics-v1',TTL=180*86400000;
let choice=null,visitor=null,session=null,startedAt=new Date().toISOString(),sharingStartedAt,sequence=0,activeMs=0,tickAt=performance.now(),lastInput=tickAt,lastActivityAt,timer,running=false,suspended=false,visible=document.visibilityState==='visible',focused=document.hasFocus();
const uuid=()=>crypto.randomUUID();
const storage={get(){try{return JSON.parse(localStorage.getItem(KEY));}catch{return null;}},set(v){try{localStorage.setItem(KEY,JSON.stringify(v));}catch{}},clear(){try{localStorage.removeItem(KEY);}catch{}}};
// Passive browser-provided information only; no high-entropy hints or fingerprint.
function device(){
 const u=navigator.userAgent||'',d={manufacturer:'Unknown',model:'Unknown',type:'Unknown',os:'Unknown',osVersion:'Unknown',browser:'Unknown',browserVersion:'Unknown',screen:screen.width&&screen.height?screen.width+' × '+screen.height+' CSS px':'Unknown'};
 let m;
 if(/iPhone/.test(u)){Object.assign(d,{manufacturer:'Apple',type:'mobile',os:'iOS'});m=u.match(/OS (\d+[\d_]*)/);if(m)d.osVersion=m[1].replaceAll('_','.');}
 else if(/iPad/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1)){Object.assign(d,{manufacturer:'Apple',type:'tablet',os:'iPadOS'});m=u.match(/CPU OS (\d+[\d_]*)/);if(m)d.osVersion=m[1].replaceAll('_','.');}
 else if(/Android/.test(u)){d.os='Android';d.type=/Mobile/.test(u)?'mobile':'tablet';m=u.match(/Android ([\d.]+)/);if(m)d.osVersion=m[1];m=u.match(/Android [^;)]*;\s*(?:[a-z]{2}[-_][a-z]{2};\s*)?([^;)]+?)(?: Build\/[^;)]+)?[;)]/i);if(m&&!/^(K|wv|[a-z]{2}[-_][a-z]{2})$/i.test(m[1].trim())){d.model=m[1].trim();if(/^SM-|^GT-|^SAMSUNG/i.test(d.model))d.manufacturer='Samsung';else if(/^Pixel\b/i.test(d.model))d.manufacturer='Google';else if(/^ONEPLUS/i.test(d.model))d.manufacturer='OnePlus';}}
 else if(/Windows NT/.test(u)){d.type='desktop';d.os='Windows';/* UA cannot distinguish Windows 10 from 11 reliably. */}
 else if(/Macintosh/.test(u)){d.type='desktop';d.os='macOS';/* Modern UAs may freeze this version. */}
 else if(/CrOS/.test(u)){d.type='desktop';d.os='ChromeOS';}
 else if(/Linux/.test(u)){d.type='desktop';d.os='Linux';}
 if(/Android 10; K[;)]/.test(u))d.osVersion='Unknown';
 for(const [name,re] of [['Edge',/(?:Edg|EdgA|EdgiOS)\/([\d.]+)/],['Opera',/(?:OPR|OPiOS)\/([\d.]+)/],['Samsung Internet',/SamsungBrowser\/([\d.]+)/],['Firefox',/(?:Firefox|FxiOS)\/([\d.]+)/],['Chrome',/(?:Chrome|CriOS)\/([\d.]+)/],['Safari',/Version\/([\d.]+).*Safari/]]){m=u.match(re);if(m){d.browser=name;d.browserVersion=m[1];break;}}
 return d;
}
const deviceInfo=device();
function connection(){const c=navigator.connection||navigator.mozConnection||navigator.webkitConnection;return {type:c?.type||'Unknown',effectiveType:c?.effectiveType||'Unknown'};}
function accrue(){const now=performance.now();if(running&&visible&&focused)activeMs+=Math.max(0,Math.min(now,lastInput+60000)-tickAt);tickAt=now;}
function emit(type,detail='',beacon=false){
 if(!running||suspended)return;accrue();const now=new Date().toISOString();
 const body=JSON.stringify({analyticsAllowed:true,visitor,session,eventId:uuid(),type,detail,sequence:++sequence,activeMs:Math.floor(activeMs),startedAt,sharingStartedAt,occurredAt:now,lastActivityAt,state:visible&&focused?(performance.now()-lastInput>=60000?'idle':'active'):'paused',device:deviceInfo,connection:connection()});
 if(beacon&&navigator.sendBeacon){try{if(navigator.sendBeacon('/api/event',new Blob([body],{type:'application/json'})))return;}catch{}}
 fetch('/api/event',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true}).catch(()=>{});
}
function schedule(){clearTimeout(timer);if(!running||!visible||!focused)return;timer=setTimeout(()=>{emit('heartbeat');schedule();},15000);}
function start(){if(running)return;if(session)startedAt=new Date().toISOString();session=uuid();sharingStartedAt=new Date().toISOString();lastActivityAt=sharingStartedAt;sequence=0;activeMs=0;tickAt=lastInput=performance.now();running=true;suspended=false;emit('open');schedule();}
function status(){const on=choice!=='deny';$('privacy-status').textContent=on?'Activity sharing is on.':'Activity sharing is off.';$('privacy-toggle').textContent=on?'Turn off activity sharing':'Turn on activity sharing';}
function choose(allow){
 if(running){emit('end','',true);running=false;clearTimeout(timer);}
 choice=allow?'allow':'deny';visitor=allow?visitor||uuid():null;storage.set({choice,visitor,expires:Date.now()+TTL});
 status();if(allow)start();
}
$('privacy-toggle').addEventListener('click',()=>choose(choice==='deny'));
window.addEventListener('storage',event=>{
 if(event.key!==KEY)return;
 const saved=storage.get();
 if(saved?.choice==='deny'){running=false;clearTimeout(timer);visitor=null;choice='deny';status();}
 else if(choice==='deny'&&saved?.visitor&&saved.expires>Date.now()){choice=saved.choice;visitor=saved.visitor;status();start();}
});
// This records only named controls, never text fields, clipboard contents or typed keys.
window.invitationAnalytics={track(type,detail){emit(type,detail);}};
for(const [id,label] of [['decline-choice','decline'],['back','back'],['copy-reply','copy_reply'],['replay-party','replay_party']])$(id)?.addEventListener('click',()=>emit('button',label));
$('no')?.addEventListener('pointerdown',()=>emit('button','no_attempt'));
$('no')?.addEventListener('click',e=>{if(e.detail===0)emit('button','no_dialog');});
document.querySelector('.brand')?.addEventListener('click',()=>emit('button','brand'));
document.querySelectorAll('[data-vibe]').forEach(b=>b.addEventListener('click',()=>emit('preference',b.dataset.vibe)));
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>emit('button','close_dialog')));
// Keep compatibility if a Maybe Later control is added by the owner in a future edit.
document.getElementById('maybe')?.addEventListener('click',()=>emit('maybe_later'));
function input(){accrue();lastInput=performance.now();if(running)lastActivityAt=new Date().toISOString();}
for(const name of ['pointerdown','keydown','scroll','touchstart'])window.addEventListener(name,input,{passive:true});
document.addEventListener('visibilitychange',()=>{accrue();visible=document.visibilityState==='visible';if(visible){focused=document.hasFocus();input();emit('resume');schedule();}else{emit('pause','',true);clearTimeout(timer);}});
window.addEventListener('blur',()=>{accrue();focused=false;emit('pause','',true);clearTimeout(timer);});
window.addEventListener('focus',()=>{accrue();focused=true;input();emit('resume');schedule();});
window.addEventListener('pagehide',()=>{emit('end','',true);suspended=true;clearTimeout(timer);});
window.addEventListener('pageshow',e=>{if(e.persisted){suspended=false;visible=document.visibilityState==='visible';focused=document.hasFocus();tickAt=lastInput=performance.now();if(running){lastActivityAt=new Date().toISOString();emit('resume');schedule();}}});
const saved=storage.get();
// Respect an earlier opt-out. Otherwise start automatically with the visible notice.
if(saved&&saved.expires>Date.now()&&['allow','deny','auto'].includes(saved.choice)){
 choice=saved.choice;visitor=typeof saved.visitor==='string'&&/^[a-f0-9-]{36}$/i.test(saved.visitor)?saved.visitor:null;
}else{choice='auto';storage.clear();}
if(choice!=='deny'){
 if(!visitor)visitor=uuid();
 storage.set({choice,visitor,expires:saved?.expires>Date.now()?saved.expires:Date.now()+TTL});
 status();start();
}else status();
})();
