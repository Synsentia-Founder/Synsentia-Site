const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const folder=__dirname,ctx=vm.createContext({console,Math,window:null});ctx.window=ctx;
for(const name of ['beginner-realms.js','beginner-engine.js'])vm.runInContext(fs.readFileSync(path.join(folder,name),'utf8'),ctx);
const E=ctx.BeginnerRealms,areas=ctx.CONFLUENCE_BEGINNER_REALMS,rooms={courtyard:{exits:{}},guildhall:{exits:{}}};
E.install(rooms);assert.equal(Object.keys(rooms).length,162);assert.equal(areas.length,4);
const s={room:'courtyard',guilds:[],items:[],journal:[],marks:12,insight:0};const logs=[];const run=(v,t='')=>E.command(s,rooms,v,t,x=>logs.push(x),()=>{});
function walk(dest){assert(E.allowed(s,dest,rooms));E.move(s);s.room=dest}
function fight(){for(let i=0;i<20&&!E.state(s).defeated[s.room];i++)run('attack');assert(E.state(s).defeated[s.room])}
for(const a of areas){const k=n=>'begin_'+a.key+'_'+String(n).padStart(2,'0');assert.equal(a.rooms.length,40);const seen=new Set(),q=[k(1)];while(q.length){const r=q.pop();if(seen.has(r)||r==='courtyard')continue;seen.add(r);for(const d of Object.values(rooms[r].exits)){assert(rooms[d]);q.push(d)}}assert.equal(seen.size,40);walk(k(30));assert(!E.allowed(s,k(31),rooms));s.room='courtyard'}
s.guilds=['mages'];
for(const a of areas){const k=n=>'begin_'+a.key+'_'+String(n).padStart(2,'0');walk(k(16));run('search');walk(k(26));run('search');assert(E.state(s).regional[a.key]);walk(k(38));run('rest');walk(k(40));fight();run('claim','fragment');const count=s.items.length;run('claim','fragment');assert.equal(s.items.length,count)}
s.room='guildhall';run('unite','fragments');assert(E.state(s).complete);const marks=s.marks;run('unite','fragments');assert.equal(s.marks,marks);const copy=JSON.parse(JSON.stringify(s));assert(E.state(copy).complete);
console.log('PASS 160 rooms, graph reachability, guild gates, four regional investigations, guardians, fragment collection, idempotence and save serialization');
