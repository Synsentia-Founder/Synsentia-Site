/* Shared pages submit public searches via a URL fragment, not query parameters.
   The search page uses its readable HTML records as the sole runtime index. */
(() => {
  "use strict";
  const normalize = value => String(value).normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
  for(const form of document.querySelectorAll(".syn-find-form")){
    form.addEventListener("submit",event=>{
      event.preventDefault();
      const value=form.querySelector("input").value.trim().slice(0,160);
      const destination=new URL(form.getAttribute("action"),window.location.href);
      destination.hash=value?"q="+encodeURIComponent(value):"";
      window.location.assign(destination.href);
    });
  }
  const $=id=>document.getElementById(id);
  const controls=$("syn-filter-controls");
  if(!controls)return;
  const query=$("syn-search-query"),category=$("syn-search-category"),empty=$("syn-search-empty");
  const groups=Array.from(document.querySelectorAll("[data-search-group]"),group=>({
    element:group,
    name:group.dataset.searchGroup,
    records:Array.from(group.querySelectorAll("[data-search-record]"),record=>({element:record,haystack:normalize(group.dataset.searchGroup+" "+record.textContent)}))
  }));
  function readFragment(){
    const hash=window.location.hash.slice(1);
    if(!hash.startsWith("q="))return "";
    try{return decodeURIComponent(hash.slice(2)).slice(0,160)}catch{return ""}
  }
  function render(){
    const words=normalize(query.value).split(/\s+/).filter(Boolean);
    let count=0;
    for(const group of groups){
      let visible=0;
      for(const record of group.records){
        const show=(!category.value||category.value===group.name)&&words.every(word=>record.haystack.includes(word));
        record.element.hidden=!show;
        if(show)visible++;
      }
      group.element.hidden=visible===0;count+=visible;
    }
    $("syn-search-count").textContent=count+" matching destination"+(count===1?"":"s");
    empty.hidden=count!==0;
  }
  query.value=readFragment();
  query.addEventListener("input",render);
  category.addEventListener("change",render);
  $("syn-search-clear").addEventListener("click",()=>{query.value="";category.value="";render();query.focus()});
  window.addEventListener("hashchange",()=>{query.value=readFragment();render()});
  render();controls.hidden=false;
})();
