// Local browser capability/enrollment model. No network or storage.
// Receipts must come from a separately trusted operator; never paste a bearer or private key.
import {createIndependentGroupClient} from './group-independent-client.mjs';
export async function openBrowserEnrollment({crypto=globalThis.crypto,secureContext=globalThis.isSecureContext,clock=Date.now}={}){
 if(secureContext!==true||!crypto?.subtle)throw Error('secure WebCrypto context required');
 const client=await createIndependentGroupClient({crypto,clock});
 let state='offered';
 return Object.freeze({
  state:()=>state,
  publicMaterial:()=>{if(state!=='offered')throw Error('enrollment unavailable');return JSON.stringify(client.enrollmentMaterial)},
  acceptReceipt(text){if(state!=='offered'||typeof text!=='string'||text.length>2048)throw Error('invalid receipt');const receipt=JSON.parse(text);client.bind(receipt);state='enrolled'},
  act(transport,op,args){if(state!=='enrolled')throw Error('not enrolled');return client.act(transport,op,args)},
  close(){client.close();state='closed'}
 });
}
