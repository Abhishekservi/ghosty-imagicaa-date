// Only allowlisted, disclosed analytics fields are persisted. No headers, IP, referrer or location.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const eventTypes=new Set(['open','yes','maybe_later','preference','button','heartbeat','pause','resume','end']);
const buttons=new Set(['no_attempt','no_dialog','decline','back','copy_reply','replay_party','brand','close_dialog']);
const preferences=new Set(['Rides & bakbak','Snacks mission','Cute photo breaks']);
const textField=(value,max=80)=>typeof value==='string'&&value.length<=max?value:'Unknown';
function metadata(data){
 const d=data.device||{},c=data.connection||{};
 return {
  device:JSON.stringify({manufacturer:textField(d.manufacturer),model:textField(d.model),type:['mobile','tablet','desktop'].includes(d.type)?d.type:'Unknown',os:textField(d.os),osVersion:textField(d.osVersion),browser:textField(d.browser),browserVersion:textField(d.browserVersion),screen:textField(d.screen,40)}),
  connection:JSON.stringify({type:['wifi','cellular','ethernet','bluetooth','wimax','none','other'].includes(c.type)?c.type:'Unknown',effectiveType:['slow-2g','2g','3g','4g'].includes(c.effectiveType)?c.effectiveType:'Unknown'})
 };
}
async function saveAnalytics(request,env){
 if(Number(request.headers.get('Content-Length')||0)>4096)return json({error:'Too large'},413);
 const raw=await request.text();if(raw.length>4096)return json({error:'Too large'},413);
 let d;try{d=JSON.parse(raw);}catch{return json({error:'Invalid JSON'},400);}
 if(d?.analyticsAllowed!==true)return json({error:'Analytics sharing is disabled'},400);
 if(!UUID.test(d.session||'')||!UUID.test(d.visitor||'')||!UUID.test(d.eventId||'')||!eventTypes.has(d.type)||!Number.isSafeInteger(d.sequence)||d.sequence<1||d.sequence>1000000||!Number.isSafeInteger(d.activeMs)||d.activeMs<0)return json({error:'Invalid event'},400);
 if(d.type==='preference'&&!preferences.has(d.detail)||d.type==='button'&&!buttons.has(d.detail))return json({error:'Invalid detail'},400);
 if(!env.DB)return json({error:'Analytics unavailable'},503);
 const now=Date.now(),iso=new Date(now).toISOString();
 const time=(s,min=now-86400000)=>{const t=Date.parse(s);return Number.isFinite(t)&&t>=min&&t<=now+5000?Math.min(t,now):null;};
 const start=time(d.startedAt),sharing=time(d.sharingStartedAt),occurred=time(d.occurredAt),lastActivity=time(d.lastActivityAt);
 if(start===null||sharing===null||occurred===null||lastActivity===null||sharing<start||occurred<sharing||lastActivity<sharing)return json({error:'Invalid timing'},400);
 const existing=await env.DB.prepare('SELECT visitor_id,sharing_started_at FROM analytics_sessions WHERE id=?').bind(d.session).first();
 if(existing&&(existing.visitor_id!==d.visitor||existing.sharing_started_at!==new Date(sharing).toISOString()))return json({error:'Session conflict'},409);
 const active=Math.min(d.activeMs,Math.max(0,now-sharing));
 const state=d.type==='end'?'ended':d.type==='pause'?'paused':['idle','paused'].includes(d.state)?d.state:'active';
 const meta=metadata(d),detail=d.type==='preference'||d.type==='button'?d.detail:'';
 const statements=[
 env.DB.prepare('INSERT OR IGNORE INTO analytics_visitors (id,first_seen) VALUES (?,?)').bind(d.visitor,iso),
 env.DB.prepare(`INSERT INTO analytics_sessions (id,visitor_id,started_at,sharing_started_at,last_received_at,last_activity_at,active_ms,sequence,state,device_json,connection_json) VALUES (?,?,?,?,?,?,?,?,?,?,?)
 ON CONFLICT(id) DO UPDATE SET last_received_at=CASE WHEN excluded.sequence>sequence THEN excluded.last_received_at ELSE last_received_at END,last_activity_at=MAX(last_activity_at,excluded.last_activity_at),active_ms=MAX(active_ms,excluded.active_ms),state=CASE WHEN excluded.sequence>sequence THEN excluded.state ELSE state END,connection_json=CASE WHEN excluded.sequence>sequence THEN excluded.connection_json ELSE connection_json END,sequence=MAX(sequence,excluded.sequence)`)
 .bind(d.session,d.visitor,new Date(start).toISOString(),new Date(sharing).toISOString(),iso,new Date(lastActivity).toISOString(),active,d.sequence,state,meta.device,meta.connection)
 ];
 // Heartbeats update session state without filling the interaction timeline.
 if(d.type!=='heartbeat')statements.push(env.DB.prepare('INSERT OR IGNORE INTO analytics_events (id,session_id,event_type,sequence,detail,occurred_at,received_at) VALUES (?,?,?,?,?,?,?)').bind(d.eventId,d.session,d.type,d.sequence,detail,new Date(occurred).toISOString(),iso));
 // Preserve existing aggregate counts. One open / Yes per session remains deduplicated.
 statements.push(env.DB.prepare("INSERT OR IGNORE INTO activity (id,session_id,event_type,occurred_at) VALUES (?,?,'open',?)").bind(crypto.randomUUID(),d.session,new Date(start).toISOString()));
 if(d.type==='yes')statements.push(env.DB.prepare("INSERT OR IGNORE INTO activity (id,session_id,event_type,occurred_at) VALUES (?,?,'yes',?)").bind(crypto.randomUUID(),d.session,new Date(occurred).toISOString()));
 await env.DB.batch(statements);
 return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
}
async function readAnalytics(env){
 const totals=await env.DB.prepare("SELECT SUM(CASE WHEN event_type='open' THEN 1 ELSE 0 END) AS opens,SUM(CASE WHEN event_type='yes' THEN 1 ELSE 0 END) AS yeses FROM activity").first();
 const legacy=await env.DB.prepare('SELECT session_id,event_type,occurred_at FROM activity ORDER BY occurred_at DESC LIMIT 100').all();
 const sessions=await env.DB.prepare(`SELECT s.*,
 (SELECT COUNT(*) FROM analytics_sessions v WHERE v.visitor_id=s.visitor_id) AS visit_count,
 (SELECT COUNT(*) FROM analytics_sessions v WHERE v.visitor_id=s.visitor_id AND (v.started_at<s.started_at OR (v.started_at=s.started_at AND v.id<=s.id))) AS visit_number,
 (SELECT MAX(v.started_at) FROM analytics_sessions v WHERE v.visitor_id=s.visitor_id AND v.started_at<s.started_at) AS previous_visit_at
 FROM analytics_sessions s ORDER BY s.started_at DESC,s.id DESC LIMIT 100`).all();
 const events=await env.DB.prepare(`SELECT * FROM (SELECT e.*,ROW_NUMBER() OVER (PARTITION BY session_id ORDER BY occurred_at DESC,sequence DESC,id DESC) AS rank,COUNT(*) OVER (PARTITION BY session_id) AS event_count FROM analytics_events e WHERE session_id IN (SELECT id FROM analytics_sessions ORDER BY started_at DESC,id DESC LIMIT 100)) WHERE rank<=200 ORDER BY occurred_at,sequence,id`).all();
 const now=Date.now();
 return {opens:totals?.opens||0,yeses:totals?.yeses||0,events:legacy.results||[],sessions:(sessions.results||[]).map(s=>{
 const stale=now-Date.parse(s.last_received_at)>45000;
 const end=s.state==='active'&&!stale?null:s.state==='idle'?new Date(Math.min(Date.parse(s.last_received_at),Date.parse(s.last_activity_at)+60000)).toISOString():s.last_received_at;
 return {...s,device:JSON.parse(s.device_json),connection:JSON.parse(s.connection_json),device_json:undefined,connection_json:undefined,returning:s.visit_number>1,status:stale&&s.state==='active'?'estimated ended':s.state,estimated_end_at:end,elapsed_ms:Math.max(0,Date.parse(end||s.last_received_at)-Date.parse(s.started_at)),events:(events.results||[]).filter(e=>e.session_id===s.id)};
 })};
}
