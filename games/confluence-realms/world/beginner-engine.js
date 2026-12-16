// Additive, local-only beginner adventure engine. No existing rooms overwritten.
(function(root){
'use strict';
const areas=root.CONFLUENCE_BEGINNER_REALMS;
const A=root.RealmAbilities;
const id=(a,n)=>'begin_'+a.key+'_'+String(n).padStart(2,'0');
const camps=new Set([1,10,20,34,38]),clues=new Set([16,26]),safe=new Set([1,4,10,16,20,26,29,30,31,34,38]);
const level=c=>1+Math.floor(c.xp/60),maxHp=c=>30+5*(level(c)-1);
function install(rooms){
 for(const a of areas){
  if(rooms.courtyard.exits[a.exit])throw Error('exit collision');
  rooms.courtyard.exits[a.exit]=id(a,1);
  a.rooms.forEach((r,i)=>{
   const n=i+1,exits={};if(n>1)exits.west=id(a,n-1);else exits.courtyard='courtyard';
   if(n<40)exits.east=id(a,n+1);
   // Side routes form loops without bypassing the guild boundary.
   for(const [x,y] of [[3,7],[6,11],[12,17],[15,19],[21,25],[24,28],[32,36],[35,38]]){if(n===x)exits.north=id(a,y);if(n===y)exits.south=id(a,x)}
   const k=id(a,n);if(rooms[k])throw Error('room collision');
   rooms[k]={name:r.name,desc:r.desc,exits,features:['surroundings'],npc:null,beginner:{key:a.key,n}};
  });
 }
}
function state(s){
 if(!s.beginner||typeof s.beginner!=='object'||!Number.isSafeInteger(s.beginner.xp)||s.beginner.xp<0||s.beginner.xp>100000||!Number.isFinite(s.beginner.hp)||!s.beginner.defeated||!s.beginner.discovered||!s.beginner.fragments||!s.beginner.regional)s.beginner={xp:0,hp:30,defeated:{},discovered:{},fragments:{},regional:{},fight:null,complete:false};
 const c=s.beginner;c.hp=Math.max(1,Math.min(maxHp(c),c.hp));return c;
}
const areaFor=r=>areas.find(a=>a.key===r?.beginner?.key);
const initiated=s=>Array.isArray(s.guilds)&&s.guilds.length>0;
function allowed(s,dest,rooms){const r=rooms[dest];return !r?.beginner||r.beginner.n<=30||initiated(s)|| (rooms[s.room]?.beginner?.key===r.beginner.key&&rooms[s.room].beginner.n>30&&r.beginner.n<rooms[s.room].beginner.n)}
function gear(s){return {attack:s.items.includes('calibrated pulse blade')?2:0,guard:(s.items.includes('living bark shield')?1:0)+(s.items.includes('mantle of possibilities')?1:0),cleanse:s.items.includes('dreamweaver charm')?2:0}}
function foe(r,c){const a=areaFor(r);if(!a)return null;const n=r.beginner.n,k=id(a,n);if(safe.has(n)||c.defeated[k])return null;return {name:n===40?a.guardian:a.mobs[(n-2)%a.mobs.length],hp:n===40?36:8+Math.floor(n/7),power:n===40?5:2+Math.floor(n/15),boss:n===40,type:({wild:'nature',circuit:'science',arcane:'arcane',dream:'fae'})[a.key]}}
function describe(s,rooms){const r=rooms[s.room],a=areaFor(r);if(!a)return '';const c=state(s),n=r.beginner.n,f=foe(r,c);return [camps.has(n)?'Safe campsite: REST restores health.':'',f?'A '+f.name+' blocks your attention. ATTACK, PACIFY or CAST an ability to confront it.':'',clues.has(n)?'A regional clue is here. SEARCH to investigate.':'',n===24?'A faint glimmer suggests a hidden cache. SEARCH to investigate.':'',n===30?'A dormant seal: '+a.clue+' '+(initiated(s)?'Your guild affiliation awakens it.':'Join any guild at the Hall of Many Paths to open the eastern passage.'): '',n===40&&c.defeated[s.room]?'The guardian is resolved. CLAIM FRAGMENT when ready.':''].filter(Boolean).join('\n')}
function move(s){state(s).fight=null}
function command(s,rooms,verb,target,print,look){
 const r=rooms[s.room],a=areaFor(r),n=r?.beginner?.n,c=state(s);
 const say=t=>{print(t);return true};
 const gain=(amount)=>{const old=level(c);c.xp+=amount;if(level(c)>old){c.hp=maxHp(c);print('Level '+level(c)+'! Your maximum health increases.')}};
 if(verb==='quest')return say('Echoes of the First Confluence: '+(initiated(s)?'Return to the four dormant seals and investigate their inner realms.':'Join any guild to awaken the seals.')+' Fragments '+Object.keys(c.fragments).length+'/4. Regional clues '+Object.keys(c.discovered).filter(k=>/_16$|_26$/.test(k)).length+'/8.');
 if(verb==='rest'){if(!camps.has(n)&&!['courtyard','guildhall','commons'].includes(s.room))return say('Find a safe camp or return to town to rest.');c.hp=maxHp(c);c.fight=null;return say('You rest. Health restored to '+c.hp+'.')}
 if(verb==='search'&&a&&n===24){if(c.discovered[s.room])return say('You already found the hidden cache.');c.discovered[s.room]=true;s.marks+=5;s.items.push(a.key+' hidden keepsake');return say('You uncover a concealed cache! +5 marks and a keepsake. A suspicious mushroom appears to wink.');}
 if(verb==='search'&&a){if(!clues.has(n))return say('You find no hidden quest clue here.');if(c.discovered[s.room])return say('You have already recorded this clue.');c.discovered[s.room]=true;s.journal.push(a.name+': '+r.desc);s.insight+=3;const count=[16,26].filter(x=>c.discovered[id(a,x)]).length;if(count===2&&!c.regional[a.key]){c.regional[a.key]=true;s.marks+=8;gain(12);return say('Regional investigation completed! +8 marks, +12 XP. '+a.clue)}return say('Clue recorded. +3 Insight.')}
 if(['attack','pacify','cast'].includes(verb)){ 
  if(!a)return say('There is no hostile encounter here.');
  const f=foe(r,c);if(!f)return say('No unresolved creature here.');
  if(verb==='cast'&&(!A||!A.known(s.guilds||[],s.items).includes(target)))return say('That ability is not available through your guilds.');
  if(verb!=='cast'&&target&&target!==f.name.toLowerCase()&&target!=='monster')return say('Try '+verb.toUpperCase()+' '+f.name+'.');
  if(!c.fight||c.fight.room!==s.room)c.fight={room:s.room,hp:f.hp,battle:A?A.battle():null};
  if(A&&!c.fight.battle)c.fight.battle=A.battle();
  const B=c.fight.battle;if(B)B.round++;
  const g=gear(s);let damage=5+Math.min(8,level(c)-1)+Math.floor(Math.random()*3)+(verb==='attack'?g.attack:g.cleanse);
  if(verb==='cast'){const x=A.act(B,'player',target,c.hp,maxHp(c),A.resource(c));if(!x.ok){B.round--;return say(x.reason)}if(x.kind==='heal'){c.hp+=x.healing;damage=0;print('Restored '+x.healing+' HP.')}else if(x.kind==='guard'){damage=0;print(target+' protects you for two rounds.')}else if(x.kind==='frenzy'){damage=0;print('Triple Moon Frenzy: your next three rounds are empowered.')}else damage+=x.power;}
  if(B&&verb==='attack'&&s.items.includes('lash of the triple moon')){damage*=A.whip(B.round,B);if(A.whip(B.round,B)===2)print('Triple Moon: two strikes!');}
  if(damage)c.fight.hp-=B?A.mitigate(B,'enemy',damage):damage;
  if(c.fight.hp<=0){c.defeated[s.room]=true;c.fight=null;gain(f.boss?35:10);s.marks+=f.boss?15:3;s.journal.push((verb==='pacify'?'Calmed ':'Defeated ')+f.name+' at '+r.name);return say((verb==='pacify'?({wild:'You cleanse ',circuit:'You restore autonomy to ',arcane:'You free ',dream:'You transform '}[a.key]):'You defeat ')+f.name+'! '+(f.boss?'+35 XP, +15 marks. CLAIM FRAGMENT.':'+10 XP, +3 marks.'))}
  let retaliation=f.power;if(B){const action=A.enemyAction(B,f.type,c.fight.hp,f.hp);if(action){print(f.name+' uses '+action.name+'.');if(action.kind==='guard')retaliation=0;else if(action.kind==='heal'){c.fight.hp+=action.healing;retaliation=0}else retaliation+=action.power;}}
  const received=retaliation?(B?A.mitigate(B,'player',Math.max(1,retaliation-gear(s).guard)):Math.max(1,retaliation-gear(s).guard)):0;c.hp-=received;if(c.hp<=0){c.hp=maxHp(c);c.fight=null;s.room='courtyard';print('You retreat to the Arrival Courtyard, restored. No items or XP lost.');look();return true}
  return say((verb==='attack'?'You strike for ':'You weaken the corruption by ')+damage+'. '+f.name+' resolve: '+c.fight.hp+'/'+f.hp+'. You take '+received+' damage. HP '+c.hp+'/'+maxHp(c)+'.');
 }
 if(verb==='claim'&&target==='fragment'){
  if(!a||n!==40||!initiated(s)||!c.defeated[s.room])return say('Resolve an inner guardian while guild-affiliated to claim its fragment.');
  if(c.fragments[a.key])return say('This fragment is already yours.');
  c.fragments[a.key]=true;s.items.push(a.fragment,a.reward);s.journal.push('Recovered '+a.fragment+' from '+a.name);s.insight+=15;
  return say('You recover '+a.fragment+' and '+a.reward+' (+15 Insight). '+Object.keys(c.fragments).length+'/4 fragments. Return to the Hall of Many Paths when all four are recovered.');
 }
 if(verb==='unite'&&target==='fragments'){
  if(s.room!=='guildhall'||!initiated(s)||!areas.every(a=>c.fragments[a.key]))return say('Bring all four fragments to the Hall of Many Paths while guild-affiliated.');
  if(c.complete)return say('The First Confluence has already awakened.');
  c.complete=true;s.items.push('Echo of the First Confluence');s.insight+=40;s.marks+=30;gain(60);s.journal.push('Echoes of the First Confluence — chapter complete.');
  return say('✦ ECHOES OF THE FIRST CONFLUENCE — COMPLETE ✦\nThe fragments resonate together, revealing a distant unopened doorway. +40 Insight, +30 marks, +60 XP. A future chapter awaits.');
 }
 return false;
}
root.BeginnerRealms={install,state,allowed,describe,move,command,level,maxHp};
})(typeof window==='undefined'?globalThis:window);
