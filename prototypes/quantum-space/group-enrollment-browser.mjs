import {openBrowserEnrollment} from './group-browser-enrollment.mjs';
import {createKittyDoorbell} from './group-kitty-doorbell.mjs';
const $=id=>document.getElementById(id);let client=null,version=0;
function close(){version++;client?.close();client=null;$('material').value='';$('receipt').value='';$('status').textContent='Client closed.'}
$('generate').onclick=async()=>{close();const v=version;try{const c=await openBrowserEnrollment();if(v!==version){c.close();return}client=c;$('material').value=c.publicMaterial();$('status').textContent='Public material ready for trusted local operator.'}catch{$('status').textContent='Secure WebCrypto enrollment unavailable.'}};
$('bind').onclick=()=>{try{if(!client)throw Error();client.acceptReceipt($('receipt').value);$('receipt').value='';$('status').textContent='Receipt accepted locally. No server connection established.'}catch{$('status').textContent='Receipt rejected.'}};
$('close').onclick=close;addEventListener('pagehide',close);
const bell=createKittyDoorbell();function render(){const s=bell.state();$('kitty').hidden=!s.catVisible;$('notice').textContent=s.label;$('ring').disabled=!s.enabled}
function settings(){bell.configure({enabled:$('enabled').checked,mascot:$('mascot').checked});render()}
$('enabled').onchange=settings;$('mascot').onchange=settings;$('ring').onclick=()=>{bell.signal({ok:true,newInvitations:true,newMessages:false});render()};render();
