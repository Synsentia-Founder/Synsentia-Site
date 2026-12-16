const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const nodes=new Map(),timers=[];
function element(){return {textContent:'',children:[],value:'',max:0,hidden:false,append(x){this.children.push(x)},replaceChildren(){this.children=[]},addEventListener(){},focus(){}}}
const document={hidden:false,querySelector(k){if(!nodes.has(k))nodes.set(k,element());return nodes.get(k)},createElement:element};
const ctx=vm.createContext({document,console,window:null,localStorage:{setItem(){},getItem(){return null}},setInterval(fn){timers.push(fn)},confirm:()=>false});ctx.window=ctx;
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
for(const m of html.matchAll(/<script src="([^"]+)"><\/script>/g))vm.runInContext(fs.readFileSync(path.join(__dirname,'..',m[1].split('?')[0]),'utf8'),ctx);
vm.runInContext(html.match(/<script>\s*([\s\S]*?)<\/script>/)[1],ctx);
const shortcuts=()=>document.querySelector('#shortcuts').children.map(x=>x.textContent);
assert(shortcuts().includes('eat gateway mushroom'));assert(shortcuts().includes('examine board'));assert(shortcuts().includes('talk traveler'));assert(shortcuts().includes('go wilds'));assert(!shortcuts().includes('go briarveil'));assert(!shortcuts().includes('ring bell'));assert(document.querySelector('#vitalText').textContent.includes('HP 30/30'));assert(document.querySelector('#resonanceText').textContent.includes('5/5'));assert.equal(timers.length,1);timers[0]();
ctx.run('eat gateway mushroom');assert(shortcuts().includes('enter portal'));assert(!shortcuts().includes('eat gateway mushroom'));ctx.run('enter portal');assert(shortcuts().includes('eat gateway mushroom'));
ctx.run('go threshold');ctx.run('go commons');assert(shortcuts().includes('ring bell'));assert(shortcuts().includes('examine bell'));assert(!shortcuts().includes('repair bell'));ctx.run('go market');assert(shortcuts().includes('take cord'));ctx.run('take cord');assert(!shortcuts().includes('take cord'));
ctx.run('go commons');ctx.run('examine bell');assert(shortcuts().includes('repair bell'));
vm.runInContext("RealmAbilities.resource=()=>{throw Error('simulated vitals error')};render()",ctx);assert(shortcuts().includes('ring bell'));assert(document.querySelector('#vitalText').textContent.includes('HP'));
console.log('PASS: actual inline initialization, vitals without combat, heartbeat, local action navigation, prerequisite gating, inventory refresh and isolated vitals failure (mock DOM; not browser)');
