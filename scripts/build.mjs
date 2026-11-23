import {readFileSync,writeFileSync,mkdirSync,rmSync,copyFileSync} from 'node:fs';
const html=readFileSync('app/index.html','utf8').replace('<!-- analytics-client -->','<script>'+readFileSync('app/analytics-client.js','utf8')+'</script>');
const server=readFileSync('worker/index.js','utf8');
rmSync('dist',{recursive:true,force:true});
mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});
writeFileSync('dist/server/index.js','const INVITATION = '+JSON.stringify(html)+';\nconst ACTIVITY = '+JSON.stringify(readFileSync('app/activity.html','utf8'))+';\n'+readFileSync('worker/analytics.js','utf8')+'\n'+server);
const manifest=readFileSync('.openai/hosting.example.json','utf8');
try{copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');}catch(error){if(error.code!=='ENOENT')throw error;writeFileSync('dist/.openai/hosting.json',manifest);}
console.log('Built invitation and private activity page.');
