import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync('app/index.html','utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
class Element{
 constructor(id){this.id=id;this.listeners=new Map;this.style={setProperty(){}};this.classes=new Set;this.hidden=id==='plan'||id==='confetti';this.textContent='';this.children=[];this.classList={add:c=>this.classes.add(c),remove:c=>this.classes.delete(c),contains:c=>this.classes.has(c)};}
 addEventListener(type,fn){const l=this.listeners.get(type)||[];l.push(fn);this.listeners.set(type,l);}
 dispatch(type,props={}){const event={button:0,pointerId:1,pointerType:'touch',detail:1,clientX:280,clientY:420,preventDefault(){this.defaultPrevented=true;},stopPropagation(){},...props};for(const f of this.listeners.get(type)||[])f(event);return event;}
 removeAttribute(name){if(name==='style')this.style={setProperty(){}};}
 setAttribute(){} append(...children){this.children.push(...children);} replaceChildren(...children){this.children=children;}
 getBoundingClientRect(){const left=this.id==='yes'?90:Number.parseFloat(this.style.left)||250,top=this.id==='yes'?400:Number.parseFloat(this.style.top)||400,width=this.id==='yes'?148:112,height=52;return {left,top,x:left,y:top,width,height,right:left+width,bottom:top+height};}
 scrollIntoView(){} showModal(){this.open=true;} close(){this.open=false;}focus(){}
}
function setup({reduced=true}={}){let now=1000;let nextTimer=1;const timers=new Map,windowListeners=new Map;const elements=new Map;const get=id=>{if(id==='editor')return null;if(!elements.has(id))elements.set(id,new Element(id));return elements.get(id);};get('site-config').textContent=html.match(/id="site-config">([\s\S]*?)<\/script>/)[1];get('recipient').parentElement=get('heading');const events=[];
 const context={document:{getElementById:get,querySelector:()=>get('brand'),querySelectorAll:()=>[],createElement:id=>new Element(id),createTextNode:text=>({textContent:text}),body:new Element('body')},window:{addEventListener(type,fn){const list=windowListeners.get(type)||[];list.push(fn);windowListeners.set(type,list);},scrollTo(){},invitationAnalytics:{track(type){events.push({type});}}},location:{protocol:'https:',pathname:'/'},performance:{now:()=>now},innerWidth:390,innerHeight:844,Math,JSON,URL,URLSearchParams,crypto,sessionStorage:{getItem:()=>null,setItem(){}},fetch:async(_url,request)=>{events.push(JSON.parse(request.body));return {ok:true};},setTimeout:(fn,delay=0)=>{const id=nextTimer++;timers.set(id,{fn,at:now+delay});return id;},clearTimeout:id=>timers.delete(id),matchMedia:()=>({matches:reduced}),console};
 vm.runInNewContext(script,context);return {get,events,windowEvent:type=>{for(const fn of windowListeners.get(type)||[])fn();},advance:ms=>{const target=now+ms;for(let i=0;i<1000;i++){const due=[...timers].filter(([,t])=>t.at<=target).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;now=due[1].at;timers.delete(due[0]);due[1].fn();}now=target;}};}
for(const pointerType of ['mouse','touch','pen']){
 const app=setup(),no=app.get('no'),yes=app.get('yes');
 if(pointerType==='mouse')no.dispatch('pointerenter',{pointerType});
 no.dispatch('pointerdown',{pointerType});
 // Regression: the browser releases the No gesture over Yes.
 yes.dispatch('click',{pointerType,detail:1});
 yes.dispatch('click',{pointerType,detail:0});
 assert.equal(app.get('plan').hidden,true,`${pointerType} No must not reveal the plan`);
 assert.equal(app.events.filter(e=>e.type==='yes').length,0,'No must not log Yes');
 assert.equal(app.get('no-slot').style.width,'112px','No keeps a reserved place in the button row');
 const n=no.getBoundingClientRect(),y=yes.getBoundingClientRect();assert.ok(!(n.left<y.right+24&&n.right>y.left-24&&n.top<y.bottom+24&&n.bottom>y.top-24),'Moving No must avoid Yes');
 app.advance(400);
 yes.dispatch('pointerdown',{pointerType});yes.dispatch('click',{pointerType,detail:1});
 assert.equal(app.get('plan').hidden,false,'A separate Yes tap reveals the plan');
 assert.equal(app.events.filter(e=>e.type==='yes').length,1,'Only intentional Yes is logged');
}
const keyboard=setup();keyboard.get('yes').dispatch('click',{detail:0});assert.equal(keyboard.get('plan').hidden,false,'Keyboard Yes remains available');
console.log('Passed: mouse, touch, and pen No-to-Yes regression; stable button slot; safe movement; deliberate Yes; keyboard Yes.');

for(const reduced of [false,true]){
 const app=setup({reduced});app.get('yes').dispatch('click',{detail:0});app.advance(600);
 const stage=app.get('confetti');
 if(reduced){
  assert.equal(stage.hidden,true,'Reduced motion never leaves a full-screen decoration');
  assert.equal(stage.children.length,0);
  assert.ok(app.get('toast').textContent.includes('She said haan!'),'Reduced motion still celebrates');
 }else{
  assert.equal(stage.hidden,false);assert.equal(stage.children.length,43,'Mobile uses a small particle budget');
  assert.ok(stage.children.some(c=>c.style.left==='2%'));assert.ok(stage.children.some(c=>c.style.left==='98%'));
 }
 const yesCount=app.events.filter(e=>e.type==='yes').length;app.get('replay-party').dispatch('click');
 assert.equal(app.events.filter(e=>e.type==='yes').length,yesCount,'Replaying never records another answer');
 app.advance(4500);assert.equal(stage.hidden,true);assert.equal(stage.children.length,0,'Celebration always clears');
}
for(const event of ['pointerdown','touchmove','pagehide','pageshow']){
 const app=setup({reduced:false});app.get('yes').dispatch('click',{detail:0});app.advance(600);
 app.windowEvent(event);assert.equal(app.get('confetti').hidden,true,event+' clears a lingering overlay');
 assert.equal(app.get('confetti').children.length,0);
}
const interrupted=setup({reduced:false});interrupted.get('yes').dispatch('click',{detail:0});interrupted.windowEvent('touchmove');interrupted.advance(1000);assert.equal(interrupted.get('confetti').hidden,true,'Scrolling cancels a pending celebration');
assert.ok(!html.includes('date loading'),'Final date page does not claim to be loading');
console.log('Passed: lighter mobile celebration, automatic cleanup, reduced motion without overlays, touch/navigation cleanup, and replay without duplicate Yes tracking.');
