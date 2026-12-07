/* Opt-in handoff: one temporary, same-tab snapshot; no network or URL payload. */
(() => {
  "use strict";
  const key="synsentia-archive-handoff-v1";
  const max=512*1024;
  function stage(snapshot,destination,status,preserveWorking) {
    try {
      const previous=sessionStorage.getItem(key);
      if(previous!==null&&!window.confirm("Replace the pending Archive transfer? Cancel to keep the earlier transfer. Your working draft is unchanged.")) {status("Pending transfer kept.");return;}
      const envelope={version:1,id:crypto.randomUUID(),snapshot};
      const raw=JSON.stringify(envelope);
      if(new Blob([raw]).size>max){status("Transfer exceeds 512 KB. Reduce the draft or retain a separate export.");return;}
      sessionStorage.setItem(key,raw);
      if(preserveWorking)preserveWorking();
      window.location.assign(destination);
    }catch{status("Could not prepare the same-tab transfer. Keep your draft or download a copy.");}
  }
  window.SynsentiaArchiveHandoff={key,max,stage};
})();
