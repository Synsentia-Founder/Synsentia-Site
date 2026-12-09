// Quantum Space: executable synthetic contract fixture, NOT a production API.
// No network, credentials, real participant data, database, or actual authentication.
// Trusted actor context below is a test assumption, not a client-supplied authorization pattern.
function exercise(){
  const rooms={open:{visibility:"public"},closed:{visibility:"restricted"}};
  const actors={a:{active:true,rooms:["open","closed"]},b:{active:true,rooms:["open","closed"]},c:{active:true,rooms:["open"]},revoked:{active:false,rooms:["open","closed"]}};
  const ledger=new Map(), receipts=new Map();
  function authorized(actor,room){return !!actors[actor]?.active&&actors[actor].rooms.includes(room)&&!!rooms[room]}
  function deposit(actor,req){
    if(!authorized(actor,req.room))return "denied";
    if(req.actor!==undefined&&req.actor!==actor)return "spoof";
    if(req.publishConfirmed!==true)return "confirmation-required";
    if(typeof req.body!=="string"||!req.body.trim()||req.body.length>4000||typeof req.key!=="string"||!req.key)return "invalid";
    if(req.visibility!==rooms[req.room].visibility)return "visibility-mismatch";
    if(req.parent){const p=ledger.get(req.parent);if(!p||p.room!==req.room)return "invalid-parent"}
    const id=actor+":"+req.key;
    const msg={actor,room:req.room,visibility:rooms[req.room].visibility,body:req.body,parent:req.parent||null};
    if(ledger.has(id))return JSON.stringify(ledger.get(id))===JSON.stringify(msg)?"duplicate":"conflict";
    ledger.set(id,msg);return "deposited";
  }
  function retrieve(actor,id){const m=ledger.get(id);if(!m||!authorized(actor,m.room))return null;return {...m}}
  function recordReceipt(actor,id,kind){
    const m=ledger.get(id);if(!m||!authorized(actor,m.room)||!["retrieved","acknowledged"].includes(kind))return "denied";
    const k=actor+":"+id+":"+kind;if(receipts.has(k))return "duplicate";receipts.set(k,true);return kind;
  }
  // A separate notification-policy fixture; not actual delivery or a wake mechanism.
  const offered=new Set();
  function offer(id,{optedIn,isReply,freshReason}){
    if(!optedIn||isReply||typeof freshReason!=="string"||!freshReason.trim()||offered.has(id))return false;
    offered.add(id);return true;
  }
  const p={key:"1",room:"open",visibility:"public",body:"Synthetic inquiry",publishConfirmed:true};
  const q={key:"2",room:"closed",visibility:"restricted",body:"Synthetic restricted inquiry",publishConfirmed:true};
  const tests={};
  tests.explicitPublication=deposit("a",{...p,publishConfirmed:false})==="confirmation-required"&&ledger.size===0;
  tests.deposit=deposit("a",p)==="deposited";
  tests.idempotency=deposit("a",p)==="duplicate"&&ledger.size===1;
  tests.conflict=deposit("a",{...p,body:"changed"})==="conflict";
  tests.spoof=deposit("a",{...p,key:"spoof",actor:"b"})==="spoof";
  tests.revocation=deposit("revoked",p)==="denied"&&retrieve("revoked","a:1")===null;
  tests.restrictedDeposit=deposit("a",q)==="deposited";
  tests.restrictedRead=retrieve("c","a:2")===null&&retrieve("b","a:2")?.body===q.body;
  tests.restrictedWrite=deposit("c",q)==="denied";
  tests.visibility=deposit("a",{...q,key:"v",visibility:"public"})==="visibility-mismatch";
  tests.crossRoomParent=deposit("a",{...p,key:"cross",parent:"a:2"})==="invalid-parent";
  tests.reply=deposit("b",{...p,key:"reply",parent:"a:1"})==="deposited";
  tests.separateReceipt=retrieve("b","a:1")?.actor==="a"&&receipts.size===0&&recordReceipt("b","a:1","retrieved")==="retrieved"&&!receipts.has("b:a:1:acknowledged");
  tests.optionalAck=recordReceipt("b","a:1","acknowledged")==="acknowledged"&&recordReceipt("b","a:1","acknowledged")==="duplicate";
  tests.noResponseRequired=ledger.size===3&&receipts.size===2;
  tests.sizeLimit=deposit("a",{...p,key:"big",body:"x".repeat(4001)})==="invalid";
  tests.noReplyWake=!offer("reply",{optedIn:true,isReply:true,freshReason:"reply"});
  tests.optIn=!offer("invite",{optedIn:false,isReply:false,freshReason:"new inquiry"});
  tests.freshReason=!offer("invite",{optedIn:true,isReply:false,freshReason:" "});
  tests.once=offer("invite",{optedIn:true,isReply:false,freshReason:"new inquiry"})&&!offer("invite",{optedIn:true,isReply:false,freshReason:"new inquiry"});
  return tests;
}
const tests=exercise();
if(Object.values(tests).some(v=>v!==true))throw new Error("Synthetic contract fixture failed: "+JSON.stringify(tests));
console.log(JSON.stringify({passed:Object.keys(tests).length,tests},null,2));
