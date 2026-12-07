(() => {
  "use strict";
  // HTML is the canonical, readable map record; the script only enhances it.
  const $ = id => document.getElementById(id);
  const nodes = Array.from(document.querySelectorAll("#map-node-records [data-node]"), row => {
    const link = row.querySelector("a");
    return {id: row.dataset.node, group: row.dataset.group, label: link.textContent.trim(), href: link.getAttribute("href")};
  });
  const byId = new Map(nodes.map(node => [node.id, node]));
  const edges = Array.from(document.querySelectorAll("#map-edge-records [data-from][data-to]"), row => ({
    from: row.dataset.from, to: row.dataset.to,
    kind: row.querySelector(".map-relation-kind").textContent,
    note: row.querySelector(".map-relation-note").textContent,
    sources: Array.from(row.querySelectorAll(".map-relation-sources a"), a => ({label: a.textContent, href: a.getAttribute("href")}))
  }));
  if (!nodes.length || nodes.length !== byId.size || edges.some(e => !byId.has(e.from) || !byId.has(e.to))) return;
  const box = $("idea-map"), heading = $("map-name"), info = $("map-info"), neighbors = $("map-neighbors");
  const search = $("map-search"), group = $("map-group"), count = $("map-count"), destination = $("map-destination");
  const original = $("map-original"), all = $("map-all");
  let chosen = "evolution-of-ideas";
  function element(tag, text, className) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  function select(id, moveFocus = false) {
    const node = byId.get(id);
    if (!node) return;
    chosen = id;
    heading.textContent = node.label;
    destination.href = node.href;
    destination.textContent = "Open: " + node.label;
    const related = edges.filter(e => e.from === id || e.to === id);
    info.textContent = related.length + " direct relationship" + (related.length === 1 ? "" : "s") + ". Select a connected idea to continue.";
    neighbors.replaceChildren();
    for (const edge of related) {
      const next = byId.get(edge.from === id ? edge.to : edge.from);
      const li = element("li");
      const button = element("button", next.label);
      button.type = "button";
      button.addEventListener("click", () => select(next.id, true));
      li.append(button, element("p", edge.kind, "map-relation-kind"), element("p", edge.note));
      const sourceLine = element("p");
      edge.sources.forEach((source, i) => {
        if (i) sourceLine.append(document.createTextNode(" · "));
        const a = element("a", source.label);
        a.href = source.href;
        sourceLine.append(a);
      });
      li.append(sourceLine);
      neighbors.append(li);
    }
    for (const button of box.querySelectorAll("button[data-node]")) {
      button.setAttribute("aria-pressed", String(button.dataset.node === chosen));
    }
    if (moveFocus) heading.focus();
  }
  function render() {
    const query = search.value.trim().toLowerCase();
    const visible = nodes.filter(n => (!group.value || group.value === n.group) && (n.label + " " + n.group).toLowerCase().includes(query));
    box.replaceChildren();
    for (const n of visible) {
      const b = element("button", n.label, "map-node");
      b.type = "button";
      b.dataset.node = n.id;
      b.setAttribute("aria-pressed", String(n.id === chosen));
      b.addEventListener("click", () => select(n.id));
      box.append(b);
    }
    original.setAttribute("aria-pressed", String(group.value === "Original map" && !query));
    all.setAttribute("aria-pressed", String(!group.value && !query));
    count.textContent = visible.length + " of " + nodes.length + " ideas · All relationships remain accessible";
    if (!visible.length) box.append(element("p", "No matching ideas. Try another search or collection."));
  }
  function changeView(value) {
    search.value = "";
    group.value = value;
    render();
  }
  original.addEventListener("click", () => changeView("Original map"));
  all.addEventListener("click", () => changeView(""));
  heading.tabIndex = -1;
  search.addEventListener("input", render);
  group.addEventListener("change", render);
  render();
  select(chosen);
  $("map-enhancement").hidden = false;
})();
