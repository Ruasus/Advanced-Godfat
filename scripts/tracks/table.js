(() => {
  function element(tag, props, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }

  function create() {
    return element("table", {className: "ag-table"});
  }

  function compareBanners(a, b) {
    return a.rarityCounts.reduce((diff, count, index) => diff || b.rarityCounts[index] - count, 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  }

  function cellKey(cell) {
    return [
      ...[cell, ...cell.querySelectorAll("div[data-position]")].map(part => part.className),
      ...[...cell.querySelectorAll('a[href*="/cats/"]')].map(link => link.pathname),
      cell.textContent.replace(/\s+/g, " ").trim()
    ].join("|");
  }

  function copyCell(source, tag, marker) {
    const node = element(tag, {className: source.className});
    node.append(...source.cloneNode(true).childNodes);
    node.dataset.position = marker;
    return node;
  }

  function renderHead(banners, lanes, today) {
    const head = element("thead");
    head.insertRow().append(element("th", {className: "ag-top", colSpan: 1 + lanes.reduce((sum, lane) => sum + lane.banners.length, 0)}, element("div", {className: "ag-backtrack"}, ...(banners[0]?.backtrack ?? []).map(node => node.cloneNode(true)))));
    const [tracks, names] = [head.insertRow(), head.insertRow()];
    tracks.append(element("th", {className: "ag-no", rowSpan: 2, textContent: "No."}));
    for (const {track, suffix, banners: laneBanners} of lanes) {
      tracks.append(element("th", {colSpan: laneBanners.length, textContent: suffix ? "[G] " + track : track}));
      for (const banner of laneBanners) {
        const [start, end] = banner.date.split(" ~ ");
        names.append(element("th", {title: banner.id, className: "ag-banner position ag-" + (today < start ? "future" : today > end ? "past" : "active"), style: "--major: hsl(" + banners.indexOf(banner) * 300 / Math.max(banners.length - 1, 1) + " 100% 87.5%)"}, element("div", {className: "ag-banner-date"}, element("a", {href: "#", title: "Remove banner", textContent: "✕"}), " " + banner.date), banner.name));
      }
      tracks.lastChild.classList.add("ag-banner-end");
      names.lastChild.classList.add("ag-banner-end");
    }
    return head;
  }

  function renderRow(index, lanes) {
    const row = element("tr");
    row.append(element("th", {className: "ag-no", textContent: index}));
    for (const {track, suffix, banners: laneBanners} of lanes) {
      let previous, previousKey;
      for (const [column, banner] of laneBanners.entries()) {
        const marker = index + track + suffix;
        const source = banner.cells.get(marker);
        const cell = source ? copyCell(source, "td", marker) : element("td");
        const rerollMarker = marker.replace(/^\d+[AB]/, "const rerollMarker = marker.replace(/^\\d+[AB]/, "$&R");R");
        if (banner.cells.has(rerollMarker))
          cell.append(copyCell(banner.cells.get(rerollMarker), "div", rerollMarker));
        cell.removeAttribute("id");
        if (!column && !suffix)
          cell.id = "N" + index + track;
        cell.colSpan = 1;
        cell.classList.remove("ag-banner-end", "ag-merged");
        const key = cellKey(cell);
        if (key === previousKey) {
          previous.colSpan++;
          previous.classList.add("ag-merged");
          continue;
        }
        cell.dataset.group = track + suffix + ":" + column;
        row.append(cell);
        [previous, previousKey] = [cell, key];
      }
      row.lastChild.classList.add("ag-banner-end");
    }
    return row;
  }

  function render(table, banners, {today, count}) {
    const lanes = [["A", ""], ["A", "G"], ["B", ""], ["B", "G"]].map(([track, suffix]) => ({track, suffix, banners: banners.filter(banner => !suffix || banner.hasGuaranteed)})).filter(lane => lane.banners.length);
    table.replaceChildren(renderHead(banners, lanes, today), element("tbody", {}, ...Array.from({length: count}, (_, index) => renderRow(index + 1, lanes))));
    table.hidden = !lanes.length;
  }

  function alignAvatars(table) {
    const items = [];
    const widths = new Map();
    for (const wrap of table.querySelectorAll(".track_avatar_wrap")) {
      wrap.style.width = "";
      const cell = wrap.closest("td.ag-merged");
      if (!cell)
        continue;
      const key = cell.dataset.group + ":" + cell.colSpan;
      items.push([wrap, key]);
      widths.set(key, Math.max(widths.get(key) ?? 0, wrap.getBoundingClientRect().width));
    }
    for (const [wrap, key] of items)
      wrap.style.width = Math.ceil(widths.get(key)) + "px";
  }

  function markStatus(table, {owned, capped}) {
    for (const link of table.querySelectorAll('a[href*="/cats/"]')) {
      const id = Number(link.pathname.split("/").pop());
      const [icon, title] = capped.has(id) ? ["⭐", "Capped: unown"] : owned.has(id) ? ["✅", "Owned: cap"] : ["➕", "Not owned: own"];
      const button = element("a", {href: "#", className: "ag-status", textContent: icon, title});
      button.dataset.id = id;
      link.after(button);
      link.closest("[data-position]")?.classList.toggle("ag-owned", owned.has(id));
    }
    const value = AG.godfat.encode(owned);
    for (const link of table.querySelectorAll('a[href]:not([href="#"])'))
      if (link.origin === location.origin) {
        const url = new URL(link.href);
        AG.godfat.setParam(url, "o", value);
        link.href = url.href;
      }
  }

  globalThis.AG ??= {};
  AG.tracksTable = {create, compareBanners, render, alignAvatars, markStatus};
})();