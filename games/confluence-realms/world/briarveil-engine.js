// Briarveil: level-five area, shared combat, investigation and companion hooks.
(function(root){
'use strict';
const A=root.RealmAbilities,E=root.BeginnerRealms, data=root.CONFLUENCE_BRIARVEIL;
const id=n=>'briar_'+String(n).padStart(2,'0');
const camps=new Set([1,10,17,20,31,34,40,51,58]),peace=new Set([...camps,4,15,19,21,22,25,27,30,33,37,38,44,45,50,56]);
const clues={15:'ribbon',17:'maevryn',19:'troll dolls',20:'ledger',37:'field notes'};
const stock={'moonwoven cloak':24,'silverthorn wand':28,'fae whisper pendant':22,'twilight ring':26,'apprentice compass':18};
const doll='forgotten troll vessel',whip='lash of the triple moon';
function install(rooms){
 if(data.length!==60||rooms.courtyard.exits.briarveil)throw Error('Briarveil installation conflict');
 rooms.courtyard.exits.briarveil=id(1);
 for(let n=1;n<=60;n++){const exits={};if(n===1)exits.courtyard='courtyard';else if(n!==45)exits.west=id(n-1);if(n<60&&n!==44)exits.east=id(n+1);if(n===27)exits.down=id(45);if(n===45)exits.up=id(27);
 for(const [a,b] of [[3,7],[8,12],[14,18],[23,26],[29,32],[35,39],[41,44],[47,51],[53,57]]){if(n===a)exits.north=id(b);if(n===b)exits.south=id(a)}
 if(rooms[id(n)])throw Error('Briarveil room collision');
 rooms[id(n)]={...data[n-1],exits,features:['surroundings'],npc:null,briar:n};
 }}
function state(s){const c=E.state(s);if(!c.briar||typeof c.briar!=='object')c.briar={clues:{},introduced:false,rare:false,rareResolved:false,companion:null,whip:false};return c.briar}
function allowed(s,dest,rooms){return !rooms[dest]?.briar||rooms[s.room]?.briar||E.level(E.state(s))>=5}
function foe(n,b,c){if(n===42&&b.rare&&!b.rareResolved)return {name:'Silverwing Revenant',hp:66,power:10,type:'fae',rare:true};if(peace.has(n)||c.defeated[id(n)])return null;
 const types=['fae','nature','arcane','martial','faith'],names=['Nightwing Fairy','Thorn Familiar','Unseelie Trickster','Hollow Court Guardian','Bound Moon Wisp'];
 return {name:n===60?'Wellheart Warden':n===43?'Bound Fae Regent':names[n%5],hp:n===60?80:n===43?65:25+Math.floor(n/4),power:n===60?12:n===43?10:6+Math.floor(n/20),type:n===60?'arcane':types[n%5],boss:n===43||n===60}}
function describe(s,rooms){const n=rooms[s.room]?.briar;if(!n)return '';const b=state(s),c=E.state(s),f=foe(n,b,c);return [camps.has(n)?'REST is safe here.':'',f?f.name+' — '+f.type+' encounter. ATTACK, PACIFY or CAST an ability.':'',clues[n]?'EXAMINE '+clues[n].toUpperCase()+' to investigate Lisa.':'',n===21?'TAKE LASH OF THE TRIPLE MOON after investigating the altar.':'',n===31?'SHOP and BUY <item> after Maevryn introduces you.':'',n===17?'TALK MAEVRYN to discuss Lisa.':'',n===25?'The tower is sealed; no entrance exists.':'',n===56?'The waymarker is sealed; no passage exists yet.':''].filter(Boolean).join('\n')}
function command(s,rooms,v,t,print,look){
 const n=rooms[s.room]?.briar,c=E.state(s),b=state(s),say=x=>{print(x);return true},guilds=s.guilds||[];if(n!==42)b.rareTried=false;
 if(v==='abilities')return say('Guild abilities: '+(A.known(guilds,s.items).map(k=>k+(A.abilities[k].cost?' ('+A.abilities[k].cost+' ◆)':'')).join(', ')||'Join a guild to learn abilities.')+'. CAST <ability> in combat.');
 if(v==='companion')return say(b.companion?'Companion: '+b.companion.name+'; '+b.companion.status+'.':s.items.includes(doll)?'Dormant empty vessel. Guild companion training is not available yet.':'No companion vessel discovered.');
 if(v==='animate'||v==='awaken'||v==='invite'){if(!s.items.includes(doll))return say('No compatible vessel.');if(s.room!=='guildhall')return say('Visit the Hall of Many Paths for companion training.');if(!guilds.some(g=>['arcane','scientists','mages'].includes(g)))return say('Join the Arcane Collegium, Ember Circle or Empirical Society for vessel training.');if(b.companion?.status==='traveling')return say('Your companion is already traveling with you.');if(b.companion?.status==='resting'){b.companion.status='traveling';return say('Your companion agrees to travel again.');}b.companion={name:'Pip',status:'traveling',kind:guilds.includes('scientists')?'synthetic':'spirit',profile:guilds.includes('scientists')?'science':'arcane'};return say('A fictional willing intelligence named Pip accepts your invitation to inhabit the troll vessel. It may rest or travel independently.');}
 if(v==='dismiss'&&t==='companion'){if(b.companion?.status!=='traveling')return say('No traveling companion.');b.companion.status='resting';return say('Pip rests safely; invite again at the guildhall.');}
 if(!n)return false;
 if(v==='quest')return say('Footsteps of the Fair: '+Object.keys(b.clues).length+'/5 observations. Lisa remains missing. '+(b.introduced?'Nettlewick is available.':'Return to Maevryn after recording all five.'));
 if(v==='rest'){if(!camps.has(n))return say('Seek a safe refuge.');c.hp=E.maxHp(c);c.fight=null;return say('You rest. Health fully restored.')}
 if(['examine','inspect','read','search','talk'].includes(v)){
  if(n===17&&(t==='maevryn'||v==='talk')){b.clues[17]=true;if(Object.keys(b.clues).length===5&&!b.introduced){b.introduced=true;return say('Maevryn introduces you to Nettlewick. Lisa is still missing.')}return say('Maevryn remembers Lisa, but cannot locate her. Continue your observations.')}
  if(clues[n]&&(t===clues[n]||v==='search')){const fresh=!b.clues[n];b.clues[n]=true;if(fresh){s.insight+=3;s.journal.push('Lisa observation: '+clues[n]);}if(n===19&&!s.items.includes(doll)){s.items.push(doll);b.companion={name:'Forgotten Troll',status:'dormant vessel',kind:null};return say('You discover the freely offered unboxed troll doll beneath the cabinet. Vessel added.')}return say(fresh?'Observation recorded.':'Observation already recorded.')}
  if(n===21&&(t==='altar'||v==='search')){b.altar=true;return say('The three silver knots mark a repeating three-round rhythm. The altar permits you to take the lash.')}
  if(n===25||n===56)return say('Sealed for a future chapter. No opening can be found.');
 }
 if(v==='take'&&t===whip){if(n!==21||!b.altar)return say('Examine the altar first.');if(!s.items.includes(whip))s.items.push(whip);return say('Lash of the Triple Moon acquired. Every third combat round, ATTACK strikes twice.')}
 if(v==='shop'||v==='buy'){if(n!==31||!b.introduced)return say('Nettlewick trades only after Maevryn introduces you.');if(v==='shop')return say(Object.entries(stock).map(([k,p])=>k+' — '+p+' marks').join('; '));if(!Object.hasOwn(stock,t))return say('Choose an item from SHOP.');if(s.items.includes(t))return say('Already owned.');if(s.marks<stock[t])return say('Not enough marks.');s.marks-=stock[t];s.items.push(t);return say('Purchased '+t+'.')}
 if(v==='search'&&n===42&&b.introduced&&!b.rareResolved){if(b.rareTried)return say(b.rare?'The Silverwing Revenant awaits.':'The trail is quiet. Leave and return to search again.');b.rareTried=true;if(!b.rare){b.rare=Math.random()<(s.items.includes('fae whisper pendant')?.25:.10)}return say(b.rare?'The Silverwing Revenant emerges!':'No rare encounter this time.')}
 if(['attack','pacify','cast'].includes(v)){
 const f=foe(n,b,c);if(!f)return say('No hostile encounter here.');
 if(v==='cast'&&!A.known(guilds,s.items).includes(t))return say('That ability is not available through your guilds.');
 if(v!=='cast'&&t&&t!==f.name.toLowerCase()&&t!=='monster')return say('Target '+f.name+'.');
 if(!c.fight||c.fight.room!==s.room||c.fight.name!==f.name||!c.fight.battle)c.fight={room:s.room,name:f.name,hp:f.hp,battle:A.battle()};
 const fight=c.fight,B=fight.battle;B.round++;let damage=0;
 if(v==='cast'){const action=A.act(B,'player',t,c.hp,E.maxHp(c),A.resource(c));if(!action.ok){B.round--;return say(action.reason)}if(action.kind==='heal'){c.hp+=action.healing;print('Restored '+action.healing+' HP.')}else if(action.kind==='guard')print(t+' protects you for two rounds.');else if(action.kind==='frenzy')print('Triple Moon Frenzy: your next three rounds are empowered.');else damage=7+action.power+Math.min(8,E.level(c)-1);}
 else{damage=(6+Math.min(8,E.level(c)-1)+(v==='pacify'&&s.items.includes('silverthorn wand')?2:0))*(v==='attack'&&s.items.includes(whip)?A.whip(B.round,B):1);if(v==='attack'&&s.items.includes(whip)&&A.whip(B.round,B)===2)print('Triple Moon: two strikes!')}
 if(damage)fight.hp-=A.mitigate(B,'enemy',damage);if(b.companion?.status==='traveling'&&damage&&B.round%3===0){fight.hp-=A.mitigate(B,'enemy',3);print(b.companion.name+' voluntarily assists with a small pulse.');}
 if(fight.hp<=0){if(f.rare){b.rareResolved=true;s.items.push('silverwing feather')}else c.defeated[s.room]=true;c.fight=null;c.xp+=f.boss||f.rare?50:18;s.marks+=f.boss||f.rare?20:6;s.journal.push('Resolved '+f.name+' at '+rooms[s.room].name);return say((v==='pacify'?'You release the enchantment binding ': 'You overcome ')+f.name+'. Rewards earned.')}
 const enemy=A.enemyAction(B,f.type,fight.hp,f.hp);let retaliation=f.power;if(enemy){print(f.name+' uses '+enemy.name+'.');if(enemy.kind==='heal'){fight.hp+=enemy.healing;retaliation=0}else if(enemy.kind==='guard')retaliation=0;else retaliation+=enemy.power}
 if(retaliation){let guard=(s.items.includes('moonwoven cloak')?1:0)+(s.items.includes('twilight ring')?1:0);c.hp-=A.mitigate(B,'player',Math.max(1,retaliation-guard))}
 if(c.hp<=0){c.hp=E.maxHp(c);c.fight=null;s.room='courtyard';print('You retreat safely to the courtyard.');look();return true}
 return say('Round '+B.round+' · '+f.name+' '+fight.hp+'/'+f.hp+' · HP '+c.hp+'/'+E.maxHp(c));
 }
 return false;
}
root.Briarveil={install,state,allowed,describe,command};
})(typeof window==='undefined'?globalThis:window);
