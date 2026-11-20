const headers = {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'same-origin','X-Content-Type-Options':'nosniff'};
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function owner(request,env){const email=request.headers.get('oai-authenticated-user-email');return Boolean(env.TRACKING_OWNER_EMAIL&&request.headers.get('oai-authenticated-user-id')&&email&&email.toLowerCase()===env.TRACKING_OWNER_EMAIL.toLowerCase());}
const ACTIVITY = `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Your Imagicaa invitation · Activity</title><style>*{box-sizing:border-box}body{background:#faf8ff;color:#43384f;font:16px/1.6 system-ui,sans-serif;margin:0;padding:40px 24px}main{max-width:850px;margin:auto}h1{font:44px/1.1 Georgia,serif;letter-spacing:-1.5px}p{color:#756a81}a{color:#7754a2}.tag{text-transform:uppercase;letter-spacing:2px;font-size:12px;color:#7754a2}.stats{display:flex;gap:20px;margin:30px 0}.stat{border:1px solid #e2d8ee;border-radius:16px;background:#fffdfd;padding:20px;flex:1}.stat strong{display:block;font:42px Georgia,serif;color:#7754a2}button{border:0;border-radius:12px;background:#7754a2;color:#faf8ff;padding:12px 20px;font:inherit;cursor:pointer}button:focus-visible{outline:3px solid #43384f;outline-offset:4px}.table-wrap{overflow-x:auto}table{border-collapse:collapse;width:100%;margin:24px 0;white-space:nowrap}th,td{text-align:left;border-bottom:1px solid #e2d8ee;padding:14px 12px}th{font-size:13px;color:#756a81}small{font-size:13px;color:#756a81}.empty{padding:35px 0}nav{display:flex;justify-content:space-between;gap:20px;align-items:center}#status{min-height:24px;font-size:13px}</style></head><body><main><nav><span class="tag">just for the sender</span><span><a href="/admin">Edit invitation</a> · <a href="/">Open the invitation</a></span></nav><h1>A little invitation.<br>A little update. ♡</h1><p>Anonymous visits and Yes taps on your Imagicaa date page.</p><div class="stats"><div class="stat"><strong id="opens">—</strong>Visits</div><div class="stat"><strong id="yeses">—</strong>Yes taps ♡</div></div><button id="refresh">Refresh activity</button><p id="status" role="status">Loading…</p><div class="table-wrap"><table><thead><tr><th>What happened</th><th>Time (India)</th><th>Visit</th></tr></thead><tbody id="events"></tbody></table></div><p id="empty" class="empty" hidden>No activity yet. Your little adventure is waiting.</p><small>One visit and one Yes per browser tab session. Repeat tabs, link previews, and other visitors may count too. This cannot confirm who opened the link. Your own visits while signed in are excluded. No IP addresses, screen recordings, or keystrokes are stored. Only the latest 100 events are shown.</small></main><script>async function load(){const status=document.getElementById('status');status.textContent='Checking for little updates…';try{const r=await fetch('/api/activity',{cache:'no-store'});if(!r.ok)throw Error(r.status===401?'Please sign in again to view activity.':'Activity is temporarily unavailable.');const d=await r.json();document.getElementById('opens').textContent=d.opens;document.getElementById('yeses').textContent=d.yeses;const tbody=document.getElementById('events');tbody.replaceChildren();d.events.forEach(e=>{const row=document.createElement('tr');[e.event_type==='yes'?'Said Yes ♡':'Opened the invitation',new Date(e.occurred_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}),e.session_id.slice(0,8)].forEach(value=>{const td=document.createElement('td');td.textContent=value;row.append(td);});tbody.append(row);});document.getElementById('empty').hidden=d.events.length!==0;status.textContent='Updated just now. Refresh to check again.';}catch(e){status.textContent=e.message;}}document.getElementById('refresh').addEventListener('click',load);load();</script></body></html>`;
const DENIED = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Private invitation activity</title><body style="font:17px/1.7 system-ui;background:#faf8ff;color:#43384f;max-width:540px;margin:15vh auto;padding:24px"><h1 style="font:40px Georgia">Just for the sender. ♡</h1><p>Sign in with the account that created this invitation to see activity.</p><a style="color:#7754a2" target="_top" href="/signin-with-chatgpt?return_to=%2Factivity">Sign in with ChatGPT</a><p><a style="color:#7754a2" href="/">Back to the invitation</a></p></body></html>`;

const DEFAULTS=JSON.parse(INVITATION.match(/<script type="application\/json" id="site-config">([\s\S]*?)<\/script>/)[1]);
async function invitation(env,admin=false){
 const stored=await env.DB.prepare("SELECT value FROM settings WHERE key='invitation'").first();
 let config={...DEFAULTS};try{if(stored)config={...config,...JSON.parse(stored.value)};}catch{}
 let html=INVITATION.replace(/(<script type="application\/json" id="site-config">)[\s\S]*?(<\/script>)/,(_match,start,end)=>start+JSON.stringify(config).replace(/</g,'\\u003c')+end);
 if(!admin){html=html.replace(/<dialog class="editor"[\s\S]*?<\/dialog>/,'').replace('<button id="personalize">Edit invitation</button>','');}
 else{html=html.replace('<span class="top-note">a little courage. a big adventure.</span>','<a href="/activity" class="top-note">Private activity</a>');}
 if(admin&&env.PUBLIC_INVITATION_URL){const publicUrl=new URL(env.PUBLIC_INVITATION_URL);if(publicUrl.protocol==='https:')html=html.replace("copy(location.origin+'/')",'copy('+JSON.stringify(publicUrl.origin+'/')+')');}
 return html;
}
function cleanSettings(data){
 const out={};for(const key of Object.keys(DEFAULTS)){if(typeof data?.[key]!=='string')throw Error('Missing field');const max=key==='message'?600:key.startsWith('photo')?2000:120;if(data[key].length>max)throw Error('Field too long');out[key]=data[key];}
 for(const key of ['name','nickname','sender','message'])if(!out[key].trim())throw Error('Please complete the required fields');
 for(const key of ['photo1','photo2'])if(out[key]){const url=new URL(out[key]);if(url.protocol!=='https:')throw Error('Photos must use HTTPS');}
 return out;
}

export default {async fetch(request,env){const url=new URL(request.url);try{

if(url.pathname==='/api/settings'){
 if(!owner(request,env))return json({error:'Sign in as the owner'},401);
 if(request.method!=='POST')return json({error:'Method not allowed'},405);
 if(request.headers.get('Origin')!==url.origin)return json({error:'Forbidden'},403);
 const raw=await request.text();if(raw.length>12000)return json({error:'Too large'},413);
 let config;try{config=cleanSettings(JSON.parse(raw));}catch{return json({error:'Invalid settings'},400);}
 await env.DB.prepare("INSERT INTO settings (key,value) VALUES ('invitation',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(JSON.stringify(config)).run();
 return json({saved:true});
}
if(url.pathname==='/admin'){
 if(!owner(request,env))return new Response(DENIED.replace('%2Factivity','%2Fadmin'),{status:401,headers});
 return new Response(await invitation(env,true),{headers});
}
if(url.pathname==='/api/event'){
 if(request.method!=='POST')return json({error:'Method not allowed'},405);
 const eventOrigin=request.headers.get('Origin');
 const publicOrigin=env.PUBLIC_INVITATION_URL?new URL(env.PUBLIC_INVITATION_URL).origin:null;
 if(eventOrigin!==url.origin&&(!publicOrigin||eventOrigin!==publicOrigin))return json({error:'Forbidden'},403);
 if(Number(request.headers.get('Content-Length')||0)>512)return json({error:'Too large'},413);
 if(owner(request,env))return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
 const raw=await request.text();if(raw.length>512)return json({error:'Too large'},413);
 let data;try{data=JSON.parse(raw);}catch{return json({error:'Invalid JSON'},400);}
 if(!/^[a-f0-9-]{36}$/i.test(data.session||'')||!['open','yes'].includes(data.type))return json({error:'Invalid event'},400);
 if(!env.DB)return json({error:'Tracking unavailable'},503);
 await env.DB.prepare('INSERT OR IGNORE INTO activity (id,session_id,event_type,occurred_at) VALUES (?,?,?,?)').bind(crypto.randomUUID(),data.session,data.type,new Date().toISOString()).run();
 return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
}
if(url.pathname==='/activity'||url.pathname==='/api/activity'){
 if(!owner(request,env))return url.pathname.startsWith('/api/')?json({error:'Sign in as the owner'},401):new Response(DENIED,{status:401,headers});
 if(url.pathname==='/activity')return new Response(ACTIVITY,{headers});
 if(!env.DB)return json({error:'Activity unavailable'},503);
 const totals=await env.DB.prepare("SELECT SUM(CASE WHEN event_type='open' THEN 1 ELSE 0 END) AS opens, SUM(CASE WHEN event_type='yes' THEN 1 ELSE 0 END) AS yeses FROM activity").first();
 const rows=await env.DB.prepare('SELECT session_id,event_type,occurred_at FROM activity ORDER BY occurred_at DESC LIMIT 100').all();
 return json({opens:totals?.opens||0,yeses:totals?.yeses||0,events:rows.results||[]});
}
if(request.method!=='GET'&&request.method!=='HEAD')return new Response('Method not allowed',{status:405});
if(url.pathname==='/robots.txt')return new Response('User-agent: *\nDisallow: /activity\nDisallow: /admin\nDisallow: /api/\n',{headers:{'Content-Type':'text/plain'}});
if(url.pathname==='/favicon.ico')return new Response(null,{status:204});
if(url.pathname!=='/')return new Response('Not found',{status:404});
return new Response(request.method==='HEAD'?null:await invitation(env),{headers});
}catch(error){return json({error:'Temporarily unavailable. Please try again.'},503);}}};
