// Shared fictional combat rules, independent of room data and presentation.
(function(root){
'use strict';
const abilities={
 'arcane bolt':{guilds:['mages','arcane'],kind:'strike',power:5,cooldown:2},
 'arcane ward':{guilds:['mages','arcane'],kind:'guard',reduction:.60,duration:2,cooldown:4},
 'faith healing':{guilds:['healers','concordance'],kind:'heal',power:12,cooldown:4},
 'sanctuary':{guilds:['healers','concordance'],kind:'guard',reduction:.50,duration:2,cooldown:4},
 'thorn surge':{guilds:['rangers'],kind:'strike',power:4,cooldown:2},
 'renewal':{guilds:['rangers'],kind:'heal',power:8,cooldown:3},
 'phaser':{guilds:['scientists'],kind:'strike',power:5,cooldown:2},
 'energy shield':{guilds:['scientists'],kind:'guard',reduction:.70,duration:2,cooldown:5},
 'phase veil':{guilds:['rogues','arcane'],kind:'guard',reduction:.70,duration:2,cooldown:5},
 'brace':{guilds:['warriors'],kind:'guard',reduction:.50,duration:2,cooldown:3},
 'harmonic pulse':{guilds:['confluence'],kind:'cleanse',power:5,cooldown:2},
 'greater faith healing':{guilds:['healers','concordance'],kind:'heal',power:999999,cooldown:5,cost:1},
 'greater arcane ward':{guilds:['mages','arcane'],kind:'guard',reduction:.85,duration:3,cooldown:6,cost:2},
 'nature sanctuary':{guilds:['rangers'],kind:'heal',power:30,cooldown:5,cost:2},
 'scientific phase shield':{guilds:['scientists'],kind:'guard',reduction:.95,duration:2,cooldown:6,cost:2},
 'triple moon frenzy':{guilds:[],item:'lash of the triple moon',kind:'frenzy',duration:3,cooldown:6,cost:2},
 'triple moon burst':{guilds:[],item:'lash of the triple moon',kind:'strike',power:25,cooldown:6,cost:3}
};
const profiles={arcane:['arcane bolt','arcane ward'],faith:['faith healing','sanctuary'],nature:['thorn surge','renewal'],science:['phaser','energy shield'],fae:['phase veil','arcane bolt'],martial:['brace']};
const side=()=>({guard:0,until:0,ready:{}});
function battle(){return {round:0,player:side(),enemy:side()}}
const capacity=5,rechargeMs=300000;
function resource(c){if(!c.resonance||typeof c.resonance!=='object')c.resonance={charges:capacity,elapsed:0};const r=c.resonance;r.charges=Number.isInteger(r.charges)?Math.min(capacity,Math.max(0,r.charges)):0;r.elapsed=Number.isFinite(r.elapsed)?Math.max(0,Math.min(rechargeMs-1,r.elapsed)):0;if(r.charges===capacity)r.elapsed=0;return r}
function tick(c,ms){const r=resource(c);if(r.charges===capacity||!Number.isFinite(ms)||ms<=0)return r;r.elapsed+=Math.min(ms,2000);while(r.elapsed>=rechargeMs&&r.charges<capacity){r.elapsed-=rechargeMs;r.charges++}if(r.charges===capacity)r.elapsed=0;return r}
function known(guilds,items=[]){return Object.keys(abilities).filter(k=>abilities[k].guilds.some(g=>guilds.includes(g))||!!abilities[k].item&&items.includes(abilities[k].item))}
function act(b,who,name,hp,max,pool){ 
 const a=Object.hasOwn(abilities,name)?abilities[name]:null,st=b[who];
 if(!a)return {ok:false,reason:'Unknown ability.'};
 if((st.ready[name]||0)>b.round)return {ok:false,reason:'Ability recovering for '+(st.ready[name]-b.round)+' rounds.'};
 if(a.kind==='heal'&&hp>=max)return {ok:false,reason:'Already at full health.'};
 if(a.cost&&(!pool||pool.charges<a.cost))return {ok:false,reason:'Not enough resonance charges.'};
 if(a.cost)pool.charges-=a.cost;
 st.ready[name]=b.round+a.cooldown;
 if(a.kind==='frenzy')st.frenzyUntil=b.round+a.duration;
 if(a.kind==='guard'){st.guard=a.reduction;st.until=b.round+a.duration-1;st.veiled=name==='phase veil';}
 return {ok:true,kind:a.kind,power:a.power||0,healing:a.kind==='heal'?Math.min(max-hp,a.power):0}
}
function mitigate(b,who,damage){const s=b[who];return Math.max(1,Math.ceil(damage*(1-(s.until>=b.round?s.guard:0))-1e-9))}
function enemyAction(b,type,hp,max){const choices=profiles[type]||[];for(const name of choices){const a=abilities[name];if(a.kind==='heal'&&hp>max/2)continue;if(a.kind==='guard'&&b.round%4!==1)continue;if(a.kind==='strike'&&b.round%3!==2)continue;const r=act(b,'enemy',name,hp,max);if(r.ok)return {...r,name}}return null}
function whip(round,battle){return round>0&&(round%3===0||battle?.player?.frenzyUntil>=round)?2:1}
root.RealmAbilities={abilities,profiles,battle,known,act,mitigate,enemyAction,whip,resource,tick,capacity,rechargeMs};
})(typeof window==='undefined'?globalThis:window);
