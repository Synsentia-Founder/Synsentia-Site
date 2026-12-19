import {createKittyDoorbell} from './group-kitty-doorbell.mjs';
export async function testBrowserCrypto({secure=globalThis.isSecureContext,crypto=globalThis.crypto}={}){
 const result={secureContext:secure===true,webCrypto:!!crypto?.subtle,ed25519:false,privateNonExportable:false,signatureVerified:false,alteredMessageRejected:false,digestAvailable:false};
 if(!result.secureContext||!result.webCrypto)return result;
 try{const key=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);result.ed25519=true;
 try{await crypto.subtle.exportKey('pkcs8',key.privateKey)}catch{result.privateNonExportable=key.privateKey.extractable===false}
 const msg=new TextEncoder().encode('Quantum Space synthetic capability test'),sig=await crypto.subtle.sign('Ed25519',key.privateKey,msg);result.signatureVerified=await crypto.subtle.verify('Ed25519',key.publicKey,sig,msg);result.alteredMessageRejected=!(await crypto.subtle.verify('Ed25519',key.publicKey,sig,new Uint8Array([1])));result.digestAvailable=(await crypto.subtle.digest('SHA-256',msg)).byteLength===32;
 }catch{}return result;
}
if(typeof document!=='undefined'){
 const $=id=>document.getElementById(id),bell=createKittyDoorbell();
 $('run').onclick=async()=>{$('run').disabled=true;$('results').replaceChildren();$('status').textContent='Running local checks…';try{const r=await testBrowserCrypto();for(const [k,v] of Object.entries(r)){const li=document.createElement('li');li.textContent=(v?'PASS — ':'FAIL — ')+k;$('results').append(li)}$('status').textContent=Object.values(r).filter(Boolean).length+' of 7 local checks passed.'}catch{$('status').textContent='Capability test unavailable.'}finally{$('run').disabled=false}};
 function render(){const s=bell.state();$('kitty').hidden=!s.catVisible;$('notice').textContent=s.label;$('ring').disabled=!s.enabled}
 function configure(){bell.configure({enabled:$('enabled').checked,mascot:$('mascot').checked});render()}
 $('enabled').onchange=configure;$('mascot').onchange=configure;$('ring').onclick=()=>{bell.signal({ok:true,newInvitations:true});render();const k=$('kitty');k.classList.remove('walk');void k.offsetWidth;k.classList.add('walk')};render();
}
