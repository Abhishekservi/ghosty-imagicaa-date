import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdirSync} from 'node:fs';
import worker from '../dist/server/index.js';
mkdirSync('.local',{recursive:true});
const port=Number(process.env.PORT||4174);
const db=new DatabaseSync('.local/preview-'+port+'.sqlite');
for(const file of ['0000_activity.sql','0001_settings.sql','0002_analytics.sql'])try{db.exec(readFileSync('drizzle/'+file,'utf8'));}catch(e){if(!e.message.includes('already exists'))throw e;}
const DB={async batch(stmts){db.exec('BEGIN');try{const r=[];for(const stmt of stmts)r.push(await stmt.run());db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}},prepare(sql){const stmt=db.prepare(sql);let values=[];return {bind(...v){values=v;return this;},async run(){return stmt.run(...values);},async first(){return stmt.get(...values);},async all(){return {results:stmt.all(...values)};}};}};
http.createServer(async(req,res)=>{try{const origin='http://127.0.0.1:'+port;const chunks=[];for await(const chunk of req)chunks.push(chunk);const headers=new Headers(req.headers);if(req.url.startsWith('/activity')||req.url.startsWith('/api/activity')||req.url.startsWith('/admin')||req.url.startsWith('/api/settings')){headers.set('oai-authenticated-user-id','preview-owner');headers.set('oai-authenticated-user-email','preview@example.test');}const request=new Request(origin+req.url,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks),duplex:'half'});const response=await worker.fetch(request,{DB,TRACKING_OWNER_EMAIL:'preview@example.test'});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));}catch{res.writeHead(500);res.end('Preview error');}}).listen(port,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:'+port));
