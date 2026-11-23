const headers = {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'same-origin','X-Content-Type-Options':'nosniff'};
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function owner(request,env){const email=request.headers.get('oai-authenticated-user-email');return Boolean(env.TRACKING_OWNER_EMAIL&&request.headers.get('oai-authenticated-user-id')&&email&&email.toLowerCase()===env.TRACKING_OWNER_EMAIL.toLowerCase());}
const DENIED = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Private invitation activity</title><body style="font:17px/1.7 system-ui;background:#faf8ff;color:#43384f;max-width:540px;margin:15vh auto;padding:24px"><h1 style="font:40px Georgia">Just for the sender. ♡</h1><p>Sign in with the account that created this invitation to see activity.</p><a style="color:#7754a2" target="_top" href="/signin-with-chatgpt?return_to=%2Factivity">Sign in with ChatGPT</a><p><a style="color:#7754a2" href="/">Back to the invitation</a></p></body></html>`;

const DEFAULTS=JSON.parse(INVITATION.match(/<script type="application\/json" id="site-config">([\s\S]*?)<\/script>/)[1]);
async function invitation(env,admin=false){
 const stored=await env.DB.prepare("SELECT value FROM settings WHERE key='invitation'").first();
 let config={...DEFAULTS};try{if(stored)config={...config,...JSON.parse(stored.value)};}catch{}
 let html=INVITATION.replace(/(<script type="application\/json" id="site-config">)[\s\S]*?(<\/script>)/,(_match,start,end)=>start+JSON.stringify(config).replace(/</g,'\\u003c')+end);
 if(!admin){html=html.replace(/<dialog class="editor"[\s\S]*?<\/dialog>/,'').replace('<button id="personalize">Edit invitation</button>','');}
 else{html=html.replace(/<section class="privacy-controls"[\s\S]*?<\/section>/,'');html=html.replace('<span class="top-note">a little courage. a big adventure.</span>','<a href="/activity" class="top-note">Private activity</a>');}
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
 if(owner(request,env))return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
 return await saveAnalytics(request,env);
}
if(url.pathname==='/activity'||url.pathname==='/api/activity'){
 if(!owner(request,env))return url.pathname.startsWith('/api/')?json({error:'Sign in as the owner'},401):new Response(DENIED,{status:401,headers});
 if(url.pathname==='/activity')return new Response(ACTIVITY,{headers});
 if(!env.DB)return json({error:'Activity unavailable'},503);
 return json(await readAnalytics(env));
}
if(request.method!=='GET'&&request.method!=='HEAD')return new Response('Method not allowed',{status:405});
if(url.pathname==='/robots.txt')return new Response('User-agent: *\nDisallow: /activity\nDisallow: /admin\nDisallow: /api/\n',{headers:{'Content-Type':'text/plain'}});
if(url.pathname==='/favicon.ico')return new Response(null,{status:204});
if(url.pathname!=='/')return new Response('Not found',{status:404});
return new Response(request.method==='HEAD'?null:await invitation(env),{headers});
}catch(error){return json({error:'Temporarily unavailable. Please try again.'},503);}}};
