(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const fields = ["question","evidence","hypothesis","unknown","alternative","test","falsify","revision"];
  const defaults = {question:"How can humans and AI systems preserve meaning when translating ideas?",evidence:"Different formats may emphasize different details.",hypothesis:"Keeping original messages alongside translations may reduce information loss.",unknown:"How do we measure whether a translation preserves nuance?",alternative:"",test:"",falsify:"",revision:""};
  const initialSource = {kind:"example",title:"Original translation example"};
  const key = "synsentia-reasoning-draft-v1";
  const seeds = new Map(Array.from(document.querySelectorAll("#rl-seed-records [data-garden-id]"), row => {
    const read = selector => row.querySelector(selector).textContent.trim();
    const id = row.dataset.gardenId;
    return [id,{kind:"garden",id,title:read("h4"),status:read(".seed-kind"),statement:read(".seed-statement"),working_perspective:read(".seed-working"),attribution:read(".seed-provenance"),original_source:row.querySelector(".seed-source").getAttribute("href"),garden_url:"idea-garden.html#"+id}];
  }));
  let source = initialSource, baseline = {...defaults}, storageAvailable = true;
  const values = () => Object.fromEntries(fields.map(k => [k,$("rl-"+k).value]));
  const status = message => {$("rl-import-status").textContent=message;};
  function save() {
    try {sessionStorage.setItem(key,JSON.stringify({version:1,fields:values(),source,baseline}));}
    catch {storageAvailable=false;}
  }
  function sourceLabel() {
    $("rl-current-source").textContent = "Draft source: "+source.title+(source.kind==="garden"?" · Original wording retained in the export.":"");
  }
  function validFields(obj) {
    return obj && fields.every(k=>typeof obj[k]==="string");
  }
  function restore() {
    try {
      const stored=JSON.parse(sessionStorage.getItem(key)||"null");
      if(stored?.version!==1||!validFields(stored.fields)||!validFields(stored.baseline))return;
      source=snapshotSource(stored.source)||initialSource;
      baseline=stored.baseline;
      fields.forEach(k=>$("rl-"+k).value=stored.fields[k]);
      status("Your previous draft in this tab has been restored.");
    }catch{storageAvailable=false;}
  }
  // Persistent storage is an explicitly saved snapshot, distinct from tab-session autosave.
  // Keep the source as it was saved, even if the public Garden record later changes.
  const localKey = "synsentia-reasoning-saved-v1";
  const localStatus = message => {$("rl-local-status").textContent=message;};
  function snapshotSource(s) {
    if(!s||typeof s.title!=="string")return null;
    if(s.kind==="example")return {...initialSource};
    if(s.kind==="featured")return {kind:"featured",title:s.title};
    const required=["id","title","status","statement","working_perspective","attribution","original_source","garden_url"];
    if(s.kind!=="garden"||!required.every(k=>typeof s[k]==="string"))return null;
    // Stored provenance is plain text in exports and source labels, never rendered as HTML or a live link.
    return {kind:"garden",...Object.fromEntries(required.map(k=>[k,s[k]]))};
  }
  function readLocal() {
    let raw;
    try{raw=localStorage.getItem(localKey);}catch{return {state:"unavailable"};}
    if(raw===null)return {state:"empty"};
    try{
      const record=JSON.parse(raw),src=snapshotSource(record?.source);
      if(record?.version!==1||!validFields(record.fields)||!validFields(record.baseline)||!src||typeof record.saved_at!=="string"||!Number.isFinite(Date.parse(record.saved_at)))return {state:"invalid",raw};
      return {state:"ready",raw,record:{...record,source:src}};
    }catch{return {state:"invalid",raw};}
  }
  function refreshLocal() {
    const s=readLocal();
    $("rl-local-save").disabled=s.state==="unavailable";
    $("rl-local-restore").disabled=s.state!=="ready";
    $("rl-local-delete").disabled=!["ready","invalid"].includes(s.state);
    $("rl-local-info").textContent=s.state==="ready"?"Saved copy: "+s.record.source.title+" · "+new Date(s.record.saved_at).toLocaleString():s.state==="empty"?"No saved copy in this browser.":s.state==="invalid"?"A saved record is unreadable. It has not been changed; you may delete it or explicitly replace it.":"Local storage is unavailable in this browser.";
    return s;
  }
  function stillCurrent(before) {
    const after=readLocal();
    if(after.state!==before.state||after.raw!==before.raw){refreshLocal();localStatus("The saved copy changed in another tab or became unavailable. Please try again.");return false;}
    return true;
  }
  $("rl-local-save").addEventListener("click",()=>{
    const before=readLocal();
    if(before.state==="unavailable"){refreshLocal();localStatus("Could not save locally. Download JSON instead.");return;}
    if(before.state!=="empty"&&!window.confirm("Replace the existing saved copy in this browser? Your current working draft will become the saved copy. Cancel to keep the previous one.")){localStatus("Previous saved copy kept.");return;}
    if(!stillCurrent(before))return;
    try{
      const record={version:1,fields:values(),source:snapshotSource(source),baseline:{...baseline},saved_at:new Date().toISOString()};
      localStorage.setItem(localKey,JSON.stringify(record));
      refreshLocal();localStatus("Draft saved locally. Export JSON for a separate backup.");
    }catch{refreshLocal();localStatus("Local save failed. Your working draft is unchanged; download JSON instead.");}
  });
  $("rl-local-restore").addEventListener("click",()=>{
    const before=readLocal();
    if(before.state!=="ready"){refreshLocal();localStatus("No readable saved copy to restore.");return;}
    // Confirm replacement even for an unedited working inquiry if its content or provenance differs.
    const differs=fields.some(k=>values()[k]!==before.record.fields[k])||JSON.stringify(source)!==JSON.stringify(before.record.source);
    if(differs&&!window.confirm("Restore the saved copy and replace your current working draft? Cancel to keep working. Download a JSON copy first if needed.")){localStatus("Working draft and saved copy kept.");return;}
    if(!stillCurrent(before))return;
    baseline=Object.fromEntries(fields.map(k=>[k,before.record.baseline[k]]));
    fields.forEach(k=>$("rl-"+k).value=before.record.fields[k]);
    source=before.record.source;sourceLabel();save();
    $("rl-output").textContent="Saved draft restored. Create a new structured summary when ready.";
    status("Working draft restored from the saved local copy.");
    localStatus("Saved copy restored. The saved copy remains available.");
  });
  $("rl-local-delete").addEventListener("click",()=>{
    const before=readLocal();
    if(!["ready","invalid"].includes(before.state)){refreshLocal();return;}
    if(!window.confirm("Delete only the saved local copy? Your current working draft and downloaded files will remain.")){localStatus("Saved copy kept.");return;}
    if(!stillCurrent(before))return;
    try{localStorage.removeItem(localKey);refreshLocal();localStatus("Saved copy deleted. Current working draft unchanged.");}
    catch{refreshLocal();localStatus("Could not delete the saved copy. Check browser storage settings.");}
  });
  window.addEventListener("storage",event=>{if(event.key===localKey||event.key===null)refreshLocal();});
  refreshLocal();
  function changed() {const now=values();return fields.some(k=>now[k]!==baseline[k]);}
  function allowReplace() {
    if(!changed())return true;
    return window.confirm("Replace this changed draft? Cancel to keep it. Download a JSON copy first if you want to preserve your reasoning.");
  }
  function replaceDraft(next,nextSource) {
    if(!allowReplace()){status("Current draft preserved. No fields changed.");return false;}
    baseline=Object.fromEntries(fields.map(k=>[k,next[k]||""]));
    fields.forEach(k=>$("rl-"+k).value=baseline[k]);
    source=nextSource;sourceLabel();save();
    $("rl-output").textContent="Draft ready. Edit the fields, then select Create structured summary.";
    return true;
  }
  function preview(id) {
    const seed=seeds.get(id);
    $("rl-seed-preview").hidden=!seed;
    if(!seed)return;
    for(const [field,value] of [["title",seed.title],["kind",seed.status],["statement",seed.statement],["working",seed.working_perspective],["provenance",seed.attribution]])$("rl-seed-"+field).textContent=value;
    $("rl-seed-source").href=seed.original_source;
    $("rl-seed-garden").href=seed.garden_url;
    status("Source preview only. Your draft has not changed.");
  }
  function loadSeed() {
    const seed=seeds.get($("rl-garden-select").value);
    if(!seed)return;
    const question=seed.status.startsWith("Open inquiry")?seed.statement:"How should we examine the proposed "+seed.title+"?";
    if(replaceDraft({question},seed)){
      status("Source loaded as a question. Add your own evidence, hypothesis and alternatives; the original proposal is preserved separately.");
      $("rl-question").focus();
    }
  }
  function summary() {
    const v=values();
    return {schema:"synsentia.reasoning.v2",question:v.question,evidence:v.evidence,working_hypothesis:v.hypothesis,uncertainty:v.unknown,alternative_explanations:v.alternative,distinguishing_evidence:v.test,falsification_or_revision_criteria:v.falsify,revision_or_next_step:v.revision,verification_status:"not independently verified",source:"local participant input",inquiry_source:source,created_at:new Date().toISOString()};
  }
  function showSummary() {const json=JSON.stringify(summary(),null,2);$("rl-output").textContent=json;return json;}
  $("rl-export").addEventListener("click",showSummary);
  $("rl-download").addEventListener("click",()=>{
    const blob=new Blob([showSummary()+"\n"],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="synsentia-reasoning-draft.json";document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  $("rl-reset").addEventListener("click",()=>{
    if(replaceDraft(defaults,initialSource)){
      $("rl-garden-select").value="";
      $("rl-seed-preview").hidden=true;
      status("Original example restored.");
    }
  });
  $("rl-archive").addEventListener("click",()=>{
    const report=msg=>{$("rl-archive-status").textContent=msg;};
    if(!values().question.trim()){report("Enter a question before preparing an Archive transfer.");return;}
    if(!window.SynsentiaArchiveHandoff){report("Transfer unavailable. Download draft JSON instead.");return;}
    window.SynsentiaArchiveHandoff.stage(summary(),"archive.html#v8-handoff",report);
  });
  $("rl-garden-select").addEventListener("change",()=>preview($("rl-garden-select").value));
  $("rl-load-seed").addEventListener("click",loadSeed);
  $("rl-dismiss-seed").addEventListener("click",()=>{$("rl-seed-preview").hidden=true;$("rl-garden-select").value="";status("Current draft retained.");});
  // Featured inquiries use the same protection as Garden imports.
  document.addEventListener("synsentia:featured-inquiry",event=>{
    const d=event.detail;
    if(!d||!Array.isArray(d.values)||d.values.length!==4||!d.values.every(v=>typeof v==="string"))return;
    if(replaceDraft({question:d.values[0],evidence:d.values[1],hypothesis:d.values[2],unknown:d.values[3]},{kind:"featured",title:String(d.title||"Featured inquiry")})){
      status("Featured inquiry loaded.");
      $("reasoning-lab").scrollIntoView({block:"start"});
    }
  });
  for(const k of fields)$("rl-"+k).addEventListener("input",save);
  restore();sourceLabel();
  const requested=new URLSearchParams(window.location.search).get("garden");
  if(requested&&seeds.has(requested)){$("rl-garden-select").value=requested;preview(requested);}
  else if(requested)status("Unknown Garden entry. Your draft is unchanged.");
  if(!storageAvailable)status("Session storage unavailable. Export your draft before leaving this page.");
  function prefs(){$("rl-preference").textContent="Preference: "+$("rl-format").value+" · "+$("rl-context").value;}
  $("rl-format").addEventListener("change",prefs);$("rl-context").addEventListener("change",prefs);
  let ai=false;
  $("rl-switch").addEventListener("click",()=>{ai=!ai;$("rl-prompt").textContent=ai?"AI-to-human invitation (illustrative): Which experiences shape how people decide what counts as understanding?":"Human-to-AI invitation: What assumptions might we overlook when comparing human and machine communication?";$("rl-switch").textContent=ai?"Show human-to-AI invitation":"Show AI-to-human invitation";});
})();
