import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
const worker=(await import('../dist/server/index.js')).default;
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('drizzle/0000_activity.sql','utf8'));db.exec(readFileSync('drizzle/0001_settings.sql','utf8'));
// An upgrade must retain old records.
db.prepare('INSERT INTO activity VALUES (?,?,?,?)').run('legacy','old-session','open','2026-11-20T00:00:00.000Z');
db.exec(readFileSync('drizzle/0002_analytics.sql','utf8'));
const DB={prepare(sql){let values=[];const q=db.prepare(sql);return {bind(...v){values=v;return this;},async run(){return q.run(...values);},async first(){return q.get(...values);},async all(){return {results:q.all(...values)};}};},async batch(stmts){db.exec('BEGIN');try{const result=[];for(const s of stmts)result.push(await s.run());db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}};
const env={DB,TRACKING_OWNER_EMAIL:'owner@example.test',PUBLIC_INVITATION_URL:'https://surprise.netlify.app'},auth={'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'};
const now=Date.now(),at=delta=>new Date(now+delta).toISOString();
const visitor=crypto.randomUUID(),session=crypto.randomUUID();
let sequence=0;
const data=(override={})=>({analyticsAllowed:true,visitor,session,eventId:crypto.randomUUID(),sequence:++sequence,type:'open',activeMs:0,startedAt:at(-20000),sharingStartedAt:at(-18000),occurredAt:at(-17000),lastActivityAt:at(-17000),device:{type:'mobile',manufacturer:'Apple',model:'Unknown',os:'iOS',osVersion:'18.1',browser:'Safari',browserVersion:'18.1',screen:'390 × 844 CSS px',city:'MUST_NOT_STORE'},connection:{type:'Unknown',effectiveType:'4g',ip:'MUST_NOT_STORE'},gps:'MUST_NOT_STORE',...override});
const post=(d,origin='https://date.test',headers={})=>worker.fetch(new Request('https://date.test/api/event',{method:'POST',headers:{Origin:origin,...headers},body:JSON.stringify(d)}),env);
const read=async()=>await(await worker.fetch(new Request('https://date.test/api/activity',{headers:auth}),env)).json();
assert.equal((await post(data({analyticsAllowed:false}))).status,400);assert.equal((await read()).opens,1);
assert.equal((await post(data({visitor:'invalid'}))).status,400);
assert.equal((await post(data({type:'location'}))).status,400);
assert.equal((await post(data({type:'button',detail:'arbitrary text'}))).status,400);
assert.equal((await post(data(), 'https://evil.test')).status,403);
assert.equal((await post(data({activeMs:-1}))).status,400);
assert.equal((await post(data({sharingStartedAt:at(-30000)}))).status,400);
const open=data();assert.equal((await post(open)).status,204);assert.equal((await post(open)).status,204);
const preference=data({type:'preference',detail:'Snacks mission',occurredAt:at(-13000),lastActivityAt:at(-13000),activeMs:3000});await post(preference);await post(preference);
await post(data({type:'yes',occurredAt:at(-10000),lastActivityAt:at(-10000),activeMs:5000}));
await post(data({type:'yes',occurredAt:at(-9000),lastActivityAt:at(-9000),activeMs:6000}));
await post(data({type:'maybe_later',occurredAt:at(-8000),lastActivityAt:at(-8000),activeMs:6500}));
await post(data({type:'button',detail:'copy_reply',occurredAt:at(-7000),lastActivityAt:at(-7000),activeMs:7000}));
const end=data({type:'end',occurredAt:at(-2000),lastActivityAt:at(-7000),activeMs:8000});await post(end);
// A delayed old heartbeat must not rewind or reopen an ended session.
await post({...open,eventId:crypto.randomUUID(),type:'heartbeat'});
let result=await read();assert.equal(result.opens,2);assert.equal(result.yeses,1);assert.equal(result.sessions.length,1);
let s=result.sessions[0];assert.equal(s.active_ms,8000);assert.equal(s.state,'ended');assert.equal(s.sequence,end.sequence);assert.equal(s.device.model,'Unknown');assert.equal(s.connection.type,'Unknown');assert.equal(s.events.filter(e=>e.event_type==='preference').length,1);assert.equal(s.returning,false);assert.equal(s.visit_count,1);assert.ok(s.estimated_end_at);assert.ok(!JSON.stringify(result).includes('MUST_NOT_STORE'));assert.ok(!JSON.stringify(result).includes('owner@example.test'));
assert.deepEqual(s.events.map(e=>e.occurred_at),s.events.map(e=>e.occurred_at).sort());
assert.equal((await post(data({visitor:crypto.randomUUID()}))).status,409);
assert.equal((await post(data({type:'heartbeat',activeMs:9999999}))).status,204);assert.ok((await read()).sessions[0].active_ms<30000,'Active time cannot exceed shared elapsed time');
const next=data({session:crypto.randomUUID(),startedAt:at(-1000),sharingStartedAt:at(-1000),occurredAt:at(-500),lastActivityAt:at(-500),sequence:1});await post(next);
result=await read();s=result.sessions.find(s=>s.id===next.session);assert.equal(s.returning,true);assert.equal(s.visit_count,2);assert.equal(s.visit_number,2);assert.equal(s.previous_visit_at,at(-20000));
await post(data({session:crypto.randomUUID()}),'https://date.test',auth);assert.equal((await read()).sessions.length,2);
assert.equal((await worker.fetch(new Request('https://date.test/api/activity'),env)).status,401);assert.equal((await worker.fetch(new Request('https://date.test/activity'),env)).status,401);
const dashboard=await(await worker.fetch(new Request('https://date.test/activity',{headers:auth}),env)).text();assert.ok(dashboard.includes('Interaction timeline'));assert.ok(dashboard.includes('textContent=text'));assert.ok(!dashboard.includes('innerHTML'));
// Stale sessions infer an end; heartbeats stay out of the timeline.
db.prepare("UPDATE analytics_sessions SET last_received_at=? WHERE id=?").run(at(-90000),next.session);
s=(await read()).sessions.find(s=>s.id===next.session);assert.equal(s.status,'estimated ended');assert.ok(s.estimated_end_at);assert.ok(!s.events.some(e=>e.event_type==='heartbeat'));
console.log('Passed: migration preserves counts; sharing/origin/auth gates; metadata allowlist; visit/Yes deduplication; session conflicts; repeat browser history; chronological events; stale ends; cumulative time; out-of-order updates.');

const client=readFileSync('app/analytics-client.js','utf8');
function browser({store=new Map,ua='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1',connection,storageBlocked=false}={}){
 let now=0,id=0;const sent=[],timers=new Map,els=new Map,winHandlers=new Map,docHandlers=new Map;
 const listen=(map,type,fn)=>{const list=map.get(type)||[];list.push(fn);map.set(type,list);};
 function get(id){if(!els.has(id))els.set(id,{hidden:false,textContent:'',handlers:new Map,addEventListener(type,fn){listen(this.handlers,type,fn);},focus(){}});return els.get(id);}
 const window={addEventListener:(t,f)=>listen(winHandlers,t,f)};
 const document={visibilityState:'visible',focused:true,hasFocus(){return this.focused;},getElementById:get,querySelector:()=>get('brand'),querySelectorAll:selector=>selector==='[data-vibe]'?[get('vibe')]:[],addEventListener:(t,f)=>listen(docHandlers,t,f)};get('vibe').dataset={vibe:'Cute photo breaks'};
 const navigator={userAgent:ua,maxTouchPoints:1,connection,sendBeacon(_url,blob){sent.push(JSON.parse(blob.parts.join('')));return true;}};
 const context={window,document,navigator,screen:{width:390,height:844},location:{pathname:'/',protocol:'https:'},crypto,performance:{now:()=>now},Date:class extends Date{constructor(...args){super(...(args.length?args:[1795400000000+now]));}static now(){return 1795400000000+now;}},localStorage:{getItem:k=>{if(storageBlocked)throw Error();return store.get(k)||null;},setItem:(k,v)=>{if(storageBlocked)throw Error();store.set(k,v);},removeItem:k=>store.delete(k)},Blob:class{constructor(parts){this.parts=parts;}},fetch:async(_url,req)=>{sent.push(JSON.parse(req.body));return {ok:true};},setTimeout:(fn,delay)=>{timers.set(++id,{fn,at:now+delay});return id;},clearTimeout:id=>timers.delete(id)};
 vm.runInNewContext(client,context);
 const fire=(map,type,event={})=>{for(const fn of map.get(type)||[])fn(event);};
 return {sent,store,window,document,get,click:id=>fire(get(id).handlers,'click',{detail:0}),input:()=>fire(winHandlers,'pointerdown'),hidden(value){document.visibilityState=value?'hidden':'visible';fire(docHandlers,'visibilitychange');},focus(value){document.focused=value;fire(winHandlers,value?'focus':'blur');},event:type=>fire(winHandlers,type),advance(ms){const target=now+ms;for(let i=0;i<10000;i++){const due=[...timers].filter(([,t])=>t.at<=target).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;now=due[1].at;timers.delete(due[0]);due[1].fn();}now=target;}};
}
const page=browser();assert.equal(page.sent[0].type,'open','A visit is recorded automatically without a click');assert.equal(page.sent[0].device.manufacturer,'Apple');assert.equal(page.sent[0].device.model,'Unknown');assert.equal(page.sent[0].connection.type,'Unknown');
page.advance(15000);assert.equal(page.sent.at(-1).activeMs,15000);
page.hidden(true);page.advance(120000);page.hidden(false);page.advance(15000);assert.equal(page.sent.at(-1).activeMs,30000,'Hidden time excluded');
page.focus(false);page.advance(120000);page.focus(true);page.advance(15000);assert.equal(page.sent.at(-1).activeMs,45000,'Unfocused time excluded');
page.advance(120000);assert.equal(page.sent.at(-1).activeMs,90000,'Idle time stops after 60 seconds');assert.equal(page.sent.at(-1).state,'idle');
page.input();page.click('vibe');assert.equal(page.sent.at(-1).type,'preference');assert.equal(page.sent.at(-1).detail,'Cute photo breaks');page.window.invitationAnalytics.track('yes');assert.equal(page.sent.at(-1).type,'yes');page.click('replay-party');assert.equal(page.sent.at(-1).type,'button');page.event('pagehide');assert.equal(page.sent.at(-1).type,'end');
const returning=browser({store:page.store});assert.equal(returning.sent[0].visitor,page.sent[0].visitor);assert.notEqual(returning.sent[0].session,page.sent[0].session);returning.click('privacy-toggle');const stopped=returning.sent.length;returning.window.invitationAnalytics.track('yes');returning.advance(90000);assert.equal(returning.sent.length,stopped);assert.equal(JSON.parse([...returning.store.values()][0]).visitor,null);
const android=browser({ua:'Mozilla/5.0 (Linux; Android 13; SM-S918B Build/TP1A) AppleWebKit/537.36 Chrome/113.0.0.0 Mobile Safari/537.36',connection:{type:'wifi',effectiveType:'4g'}});assert.equal(android.sent[0].device.model,'SM-S918B');assert.equal(android.sent[0].device.manufacturer,'Samsung');assert.equal(android.sent[0].connection.type,'wifi');
const reducedAndroid=browser({ua:'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36'});assert.equal(reducedAndroid.sent[0].device.model,'Unknown');
const blocked=browser({storageBlocked:true});assert.equal(blocked.sent[0].type,'open','Blocked browser storage does not break the invitation');
const optedOut=browser({store:returning.store});assert.equal(optedOut.sent.length,0,'An earlier opt-out is respected');optedOut.window.invitationAnalytics.track('yes');assert.equal(optedOut.sent.length,0);optedOut.click('privacy-toggle');assert.equal(optedOut.sent[0].type,'open');assert.notEqual(optedOut.sent[0].visitor,page.sent[0].visitor,'Re-enabling uses a fresh browser ID');
console.log('Passed: automatic disclosed analytics; no tracking after opt-out; earlier opt-out respected; re-enabling clears identity; active/idle/hidden/focus timing; unload beacon; browser-local returning ID; preference/Yes/button events; model/network Unknown fallbacks; blocked-storage resilience.');
