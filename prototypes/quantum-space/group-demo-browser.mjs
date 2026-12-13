const labels=Object.freeze({beforeJoinDenied:'Access denied before joining',invitationAccepted:'Invitation accepted voluntarily',messagePosted:'Predefined message sent',memberRead:'Authorized member received message',outsiderDenied:'Nonmember access denied',departureAccepted:'Departure accepted',afterLeaveDenied:'Access denied after departure'});
export function interpretDemo(value){
 if(!value||value.mode!=='fixed-synthetic-only'||typeof value.ok!=='boolean'||!value.checks||Object.keys(value.checks).length!==Object.keys(labels).length)throw Error('Unexpected response');
 const rows=Object.entries(labels).map(([key,label])=>{if(typeof value.checks[key]!=='boolean')throw Error('Unexpected response');return {label,passed:value.checks[key]}});
 if(value.ok!==rows.every(r=>r.passed))throw Error('Inconsistent response');
 return rows;
}
if(typeof document!=='undefined'){
 const run=document.getElementById('run'),status=document.getElementById('status'),results=document.getElementById('results');
 run.addEventListener('click',async()=>{
  run.disabled=true;results.replaceChildren();status.textContent='Running fixed backend scenario…';
  try{const response=await fetch('../group-demo',{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
   if(response.status===429){status.textContent='Shared demonstration limit reached. Try again next minute.';return}
   if(!response.ok&&response.status!==500)throw Error('Unavailable');
   const rows=interpretDemo(await response.json());
   for(const row of rows){const li=document.createElement('li');li.textContent=(row.passed?'PASS — ':'FAIL — ')+row.label;results.append(li)}
   status.textContent=rows.filter(r=>r.passed).length+' of '+rows.length+' backend checks passed.';
  }catch{status.textContent='Demonstration unavailable or invalid response. No successful run confirmed.'}finally{run.disabled=false}
 });
}
