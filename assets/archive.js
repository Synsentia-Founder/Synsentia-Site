(() => {
  "use strict";
  const key="synsentia-v8-disagreements", handoffKey="synsentia-archive-handoff-v1", max=512*1024;
  const $=id=>document.getElementById(id);
  const status=msg=>{$("v8-status").textContent=msg;};
  const handoffStatus=msg=>{$("v8-handoff-status").textContent=msg;};
  const bytes=value=>new Blob([value]).size;
  let records=[], committed=null, readable=false;
  // Preserve legacy records; never replace an unreadable archive with an empty one.
  function readArchive(){
    try{
      const raw=localStorage.getItem(key);
      if(readable&&raw===committed)return true;
      const data=JSON.parse(raw??"[]");
      if(!Array.isArray(data)||data.length>250||!data.every(r=>r&&typeof r.question==="string"))throw Error("Invalid archive");
      records=data;committed=raw;readable=true;return true;
    }catch{readable=false;status("Local archive is unavailable or unreadable. Existing data has not been changed.");return false;}
  }
  function persist(next){
    if(!readable){status("Archive unavailable; no changes saved.");return false;}
    try{
      if(localStorage.getItem(key)!==committed){readArchive();render();status("Archive changed in another tab. Review and retry; no changes saved.");return false;}
      const raw=JSON.stringify(next);
      localStorage.setItem(key,raw);records=next;committed=raw;return true;
    }catch{status("Local storage could not save the change. Previous records retained.");return false;}
  }
  const isString=(v)=>typeof v==="string";
  const textFields=["question","evidence","working_hypothesis","uncertainty","alternative_explanations","distinguishing_evidence","falsification_or_revision_criteria","revision_or_next_step","verification_status","source","created_at"];
  function validateSnapshot(s){
    if(!s||typeof s!=="object"||Array.isArray(s)||bytes(JSON.stringify(s))>max)return null;
    if(s.schema==="synsentia.reasoning.v2"){
      if(!textFields.every(k=>isString(s[k]))||!s.question.trim()||!s.inquiry_source||!isString(s.inquiry_source.title))return null;
      const src=s.inquiry_source;
      let source;
      if(src.kind==="garden"){
        const keys=["id","title","status","statement","working_perspective","attribution","original_source","garden_url"];
        if(!keys.every(k=>isString(src[k])))return null;
        source={kind:"garden",...Object.fromEntries(keys.map(k=>[k,src[k]]))};
      }else if(["featured","example"].includes(src.kind))source={kind:src.kind,title:src.title};
      else return null;
      return {schema:s.schema,...Object.fromEntries(textFields.map(k=>[k,s[k]])),inquiry_source:source};
    }
    if(s.schema==="synsentia.inquiry-path.v1"){
      const keys=["question","question_context","reasoning_trail","related_concept","contribution","source_path","verification_status","created_at"];
      if(!keys.every(k=>isString(s[k]))||!s.question.trim()||!s.contribution.trim()||s.source_path!=="experiments/inquiry-path.html")return null;
      return {schema:s.schema,...Object.fromEntries(keys.map(k=>[k,s[k]]))};
    }
    return null;
  }
  function toContribution(snapshot,origin="Not specified",author="",transferId=null){
    const workspace=snapshot.schema==="synsentia.reasoning.v2";
    return {schema:"synsentia-contribution-v1",question:snapshot.question,position:workspace?snapshot.working_hypothesis:snapshot.contribution,evidence:workspace?snapshot.evidence:"",counterargument:workspace?snapshot.alternative_explanations:"",revision_condition:workspace?snapshot.falsification_or_revision_criteria:"",origin,author,consent:false,created:new Date().toISOString(),original_snapshot:snapshot,...(transferId?{transfer_id:transferId}:{})};
  }
  function appendRecord(record){
    if(records.length>=250){status("Archive full (250 records). Export or clear records before adding more.");return false;}
    if(!persist([...records,record]))return false;
    render();return true;
  }
  function render(){
    const root=$("v8-records");root.replaceChildren();
    if(!readable){root.textContent="Archive could not be read. No stored data was erased.";return;}
    if(!records.length){root.textContent="No local records saved yet.";return;}
    records.forEach((r,i)=>{
      const box=document.createElement("div");box.className="v8-record";
      const heading=document.createElement("strong");heading.textContent=(i+1)+". "+r.question;box.append(heading);
      for(const [label,field] of [["Position","position"],["Evidence","evidence"],["Counterargument","counterargument"],["Revision condition","revision_condition"],["Origin","origin"],["Attribution","author"]]){
        const p=document.createElement("p"),b=document.createElement("b");b.textContent=label+": ";p.append(b,document.createTextNode(String(r[field]||"Not supplied")));box.append(p);
      }
      if(r.original_snapshot){
        const d=document.createElement("details"),s=document.createElement("summary"),pre=document.createElement("pre");
        s.textContent="Original inquiry snapshot (unchanged by revisions)";pre.style.whiteSpace="pre-wrap";pre.style.overflowWrap="anywhere";pre.textContent=JSON.stringify(r.original_snapshot,null,2);d.append(s,pre);box.append(d);
      }
      const note=document.createElement("small");note.textContent=r.consent===true?"Export permitted by contributor":"Not approved for export";box.append(note);
      const edit=document.createElement("button");edit.type="button";edit.textContent="Revise contribution";
      edit.onclick=()=>{
        const position=prompt("Revised position",r.position);if(position===null)return;
        const evidence=prompt("Revised evidence",r.evidence);if(evidence===null)return;
        const counterargument=prompt("Revised counterargument",r.counterargument);if(counterargument===null)return;
        const revision_condition=prompt("What would change your mind?",r.revision_condition);if(revision_condition===null)return;
        const reason=prompt("What prompted this revision? (Optional, saved locally with history and excluded from export.)","");
        if(reason===null)return;
        const history=[...(Array.isArray(r.history)?r.history:[]),{position:r.position,evidence:r.evidence,counterargument:r.counterargument,revision_condition:r.revision_condition,at:new Date().toISOString(),reason:reason.trim()}];
        if(records[i]!==r){status("Record changed while editing. Review and retry.");return;}
        const next=records.slice();next[i]={...r,position,evidence,counterargument,revision_condition,history,consent:false};
        if(persist(next)){render();status("Revision saved; export consent reset. Original inquiry preserved.");}
      };box.append(edit);
      const consent=document.createElement("button");consent.type="button";consent.textContent=r.consent===true?"Withdraw export permission":"Permit export";
      consent.onclick=()=>{
        if(r.consent!==true&&r.original_snapshot&&!confirm("Permit export of the current contribution AND its complete original inquiry snapshot? Review both first. Revision history is excluded."))return;
        if(records[i]!==r){status("Record changed. Review and retry.");return;}
        const next=records.slice();next[i]={...r,consent:r.consent!==true};
        if(persist(next)){render();status("Export preference saved. Previously exported copies cannot be recalled.");}
      };box.append(consent);
      const hist=document.createElement("details"),sum=document.createElement("summary");
      const history=Array.isArray(r.history)?r.history:[];
      sum.textContent="Revision history ("+history.length+") · local only";
      hist.append(sum);
      if(!history.length)hist.append("Earlier versions will appear here after you revise this contribution.");
      // Each entry holds the text before a revision. The next entry holds its result.
      history.forEach((before,index)=>{
        const after=history[index+1]||r;
        const step=document.createElement("details"),title=document.createElement("summary");
        title.textContent="Revision "+(index+1)+" · "+(before?.at||"Date unavailable");
        step.style.overflowWrap="anywhere";
        step.style.whiteSpace="pre-wrap";
        step.append(title);
        function line(label,value){
          const p=document.createElement("p"),strong=document.createElement("strong");
          strong.textContent=label+" ";
          p.append(strong,document.createTextNode(String(value||"—")));
          step.append(p);
        }
        line("What prompted it?",before?.reason||"No reason recorded.");
        let changed=false;
        for(const [field,label] of Object.entries({position:"Position",evidence:"Evidence",counterargument:"Counterargument",revision_condition:"Revision condition"})){
          if(before?.[field]===after[field])continue;
          changed=true;
          line(label+" before",before?.[field]);
          line(label+" after",after[field]);
        }
        if(!changed)line("No wording changed.","");
        hist.append(step);
      });
      box.append(hist);root.append(box);
    });
  }
  function readPending(){
    try{
      const raw=sessionStorage.getItem(handoffKey);
      if(raw===null)return {state:"empty"};
      if(bytes(raw)>max)return {state:"invalid",raw};
      const obj=JSON.parse(raw),snapshot=validateSnapshot(obj?.snapshot);
      if(obj?.version!==1||typeof obj.id!=="string"||!/^[-a-f0-9]{36}$/i.test(obj.id)||!snapshot)return {state:"invalid",raw};
      return {state:"ready",raw,id:obj.id,snapshot};
    }catch{return {state:"unavailable"};}
  }
  let pending;
  function refreshPending(){
    pending=readPending();
    $("v8-handoff-preview").hidden=pending.state!=="ready";
    $("v8-handoff-accept").disabled=!readable||pending.state!=="ready";
    $("v8-handoff-discard").disabled=pending.state!=="ready";
    $("v8-handoff-info").textContent=pending.state==="ready"?"Pending inquiry: "+pending.snapshot.question:pending.state==="empty"?"No pending transfer.":pending.state==="invalid"?"Pending transfer is invalid or too large. No archive record was created. Return to the source to replace it.":"Temporary transfer storage unavailable.";
    $("v8-handoff-content").textContent=pending.state==="ready"?JSON.stringify(pending.snapshot,null,2):"";
  }
  function samePending(){
    const now=readPending();if(now.state!=="ready"||now.raw!==pending?.raw){refreshPending();handoffStatus("Pending transfer changed. Review it again.");return false;}return true;
  }
  function removePending(){
    try{sessionStorage.removeItem(handoffKey);refreshPending();return true;}catch{handoffStatus("Could not remove the temporary copy. Your original draft is unchanged.");return false;}
  }
  $("v8-handoff-accept").addEventListener("click",()=>{
    if(pending?.state!=="ready"||!samePending())return;
    if(records.some(r=>r.transfer_id===pending.id)){
      if(removePending())handoffStatus("This transfer was already saved. No duplicate record created.");return;
    }
    const record=toContribution(pending.snapshot,$("v8-handoff-origin").value,$("v8-handoff-author").value.slice(0,120),pending.id);
    if(appendRecord(record)){
      $("v8-handoff-author").value="";$("v8-handoff-origin").value="Not specified";
      if(removePending())handoffStatus("New local record saved. Original snapshot preserved; export consent is off.");
      else handoffStatus("Record saved. Temporary copy could not be cleared; duplicate saving is blocked.");
    }else handoffStatus("Not saved. Pending copy retained; see archive status below.");
  });
  $("v8-handoff-discard").addEventListener("click",()=>{
    if(pending?.state!=="ready"||!confirm("Discard only this pending transfer? The original draft and saved archive remain unchanged.")||!samePending())return;
    if(removePending())handoffStatus("Pending transfer discarded. No archive record created.");
  });
  $("v8-save").addEventListener("click",()=>{
    const get=id=>$(id).value.trim(),question=get("v8-title-input");
    if(!question){status("Enter a question or claim first.");return;}
    if(appendRecord({schema:"synsentia-contribution-v1",question,position:get("v8-position"),evidence:get("v8-evidence"),counterargument:get("v8-counter"),revision_condition:get("v8-revision"),origin:get("v8-origin"),author:get("v8-author"),consent:$("v8-consent").checked,created:new Date().toISOString()})){
      $("v8-consent").checked=false;status("Saved locally in this browser.");
    }
  });
  $("v8-export").addEventListener("click",()=>{
    if(!readArchive()){render();return;}
    const approved=records.filter(r=>r.consent===true).map(({history,transfer_id,...r})=>r);
    if(!approved.length){render();status("No records have export consent.");return;}
    const blob=new Blob([JSON.stringify({format:"synsentia-archive-v1",records:approved},null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="synsentia-consented-contributions.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);status("Exported "+approved.length+" consented record(s). No data was uploaded.");render();
  });
  function importRecord(r){
    if(!r||typeof r.question!=="string"||!r.question.trim()||bytes(JSON.stringify(r))>max)throw Error("Invalid or oversized contribution");
    const snapshot=r.original_snapshot===undefined?null:validateSnapshot(r.original_snapshot);
    if(r.original_snapshot!==undefined&&!snapshot)throw Error("Unsupported original inquiry snapshot");
    if(!snapshot&&r.question.length>240)throw Error("Legacy question exceeds 240 characters");
    const fields=["position","evidence","counterargument","revision_condition","origin","author","created"];
    const values=Object.fromEntries(fields.map(k=>[k,String(r[k]??"")]));
    return {schema:"synsentia-contribution-v1",question:r.question,...values,consent:false,...(snapshot?{original_snapshot:snapshot}:{})};
  }
  $("v8-import").addEventListener("change",async e=>{
    const file=e.target.files&&e.target.files[0];if(!file)return;
    try{
      if(file.size>1024*1024)throw Error("Import exceeds 1 MB");
      const obj=JSON.parse(await file.text());
      let incoming;
      const snapshot=validateSnapshot(obj);
      if(snapshot)incoming=[toContribution(snapshot)];
      else if(obj?.format==="synsentia-archive-v1"&&Array.isArray(obj.records))incoming=obj.records.map(importRecord);
      else throw Error("Unsupported archive or Workspace JSON format");
      if(!incoming.length)throw Error("No records to import");
      if(!readable||records.length+incoming.length>250)throw Error("Archive unavailable or capacity exceeded");
      if(!confirm("Import "+incoming.length+" new local record(s)? Export consent will be off. Existing records will remain.")){status("Import cancelled.");return;}
      if(persist([...records,...incoming])){render();status("Imported "+incoming.length+" local record(s). Export consent reset.");}
    }catch(err){status("Unable to import: "+err.message);}
    finally{e.target.value="";}
  });
  $("v8-clear").addEventListener("click",()=>{if(!confirm("Delete all local archive records from this browser?"))return;if(persist([])){render();status("Local archive cleared.");}});
  window.addEventListener("storage",event=>{if(event.key===key||event.key===null){readArchive();render();refreshPending();}});
  readArchive();render();refreshPending();
})();

// Read the visible case so the exercise and draft always agree.
document.querySelectorAll(".worked-case").forEach(example=>{
  const button=example.querySelector("button");
  const field=name=>document.getElementById("v8-"+name);
  button.hidden=false;
  button.addEventListener("click",()=>{
    const fields=["title-input","position","evidence","counter","revision"].map(field);
    const status=document.getElementById("case-status");
    if([...fields,field("author"),field("handoff-author")].some(input=>input.value) ||
       field("consent").checked || field("origin").selectedIndex!==0 || !field("handoff-preview").hidden){
      status.textContent="Your draft and choices are unchanged. Start with empty fields, default origin, no export consent and no pending transfer.";
      return;
    }
    const values=[example.querySelector("summary"),...example.querySelectorAll("p span")];
    fields.forEach((input,i)=>input.value=values[i].textContent);
    field("origin").value="AI-generated at human request";
    status.textContent="Example loaded for editing. Nothing saved or shared.";
    fields[0].focus();
  });
});
