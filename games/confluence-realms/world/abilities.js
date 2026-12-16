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
 'harmonic pulse':{guilds:['confluence'],kind:'cleanse',power:5,cooldown:2}
};
const profiles={arcane:['arcane bolt','arcane ward'],faith:['faith healing','sanctuary'],nature:['thorn surge','renewal'],science:['phaser','energy shield'],fae:['phase veil','arcane bolt'],martial:['brace']};
const side=()=>({guard:0,until:0,ready:{}});
function battle(){return {round:0,player:side(),enemy:side()}}
function known(guilds){return Object.keys(abilities).filter(k=>abilities[k].guilds.some(g=>guilds.includes(g)))}
function act(b,who,name,hp,max){
 const a=Object.hasOwn(abilities,name)?abilities[name]:null,st=b[who];
 if(!a)return {ok:false,reason:'Unknown ability.'};
 if((st.ready[name]||0)>b.round)return {ok:false,reason:'Ability recovering for '+(st.ready[name]-b.round)+' rounds.'};
 if(a.kind==='heal'&&hp>=max)return {ok:false,reason:'Already at full health.'};
 st.ready[name]=b.round+a.cooldown;
 if(a.kind==='guard'){st.guard=a.reduction;st.until=b.round+a.duration-1;st.veiled=name==='phase veil';}
 return {ok:true,kind:a.kind,power:a.power||0,healing:a.kind==='heal'?Math.min(max-hp,a.power):0}
}
function mitigate(b,who,damage){const s=b[who];return Math.max(1,Math.ceil(damage*(1-(s.until>=b.round?s.guard:0))-1e-9))}
function enemyAction(b,type,hp,max){const choices=profiles[type]||[];for(const name of choices){const a=abilities[name];if(a.kind==='heal'&&hp>max/2)continue;if(a.kind==='guard'&&b.round%4!==1)continue;if(a.kind==='strike'&&b.round%3!==2)continue;const r=act(b,'enemy',name,hp,max);if(r.ok)return {...r,name}}return null}
function whip(round){return round>0&&round%3===0?2:1}
root.RealmAbilities={abilities,profiles,battle,known,act,mitigate,enemyAction,whip};
})(typeof window==='undefined'?globalThis:window);
