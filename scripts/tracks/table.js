(() => {
  function element(tag, props, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }

  function create() {
    return element("table", {className: "gmt-table"});
  }

  function compareBanners(a, b) {
    return a.rarityCounts.reduce((diff, count, index) => diff || b.rarityCounts[index] - count, 0)
      || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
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

  function render(table, banners, {today, count}) {
    const lanes = [["A", ""], ["A", "G"], ["B", ""], ["B", "G"]]
      .map(([track, suffix]) => ({track, suffix, banners: banners.filter(banner => !suffix || banner.hasGuaranteed)}))
      .filter(lane => lane.banners.length);
    const head = element("thead");
    const body = element("tbody");
    const [top, tracks, names] = [head.insertRow(), head.insertRow(), head.insertRow()];
    top.append(element("th", {className: "gmt-top", colSpan: 1 + lanes.reduce((sum, lane) => sum + lane.banners.length, 0)},
      element("div", {className: "gmt-backtrack"},
        ...(banners[0]?.backtrack ?? []).map(node => node.cloneNode(true)))));
    tracks.append(element("th", {className: "gmt-no", rowSpan: 2, textContent: "No."}));

    for (const {track, suffix, banners: laneBanners} of lanes) {
      tracks.append(element("th", {colSpan: laneBanners.length, textContent: suffix ? "[G] " + track : track}));
      for (const banner of laneBanners) {
        const [start, end] = banner.date.split(" ~ ");
        const status = today < start ? "#00ffff" : today > end ? "#ffff00" : "#00ff00";
        const hue = banners.indexOf(banner) * 300 / Math.max(banners.length - 1, 1);
        names.append(element("th", {
          title: banner.id,
          className: "gmt-banner position",
          style: "--minor: " + status + "; --major: hsl(" + hue + " 100% 87.5%)"
        },
          element("div", {className: "gmt-banner-date"},
            element("a", {href: "#", title: "Remove banner", textContent: "✕"}),
            " " + banner.date),
          banner.name));
      }
      tracks.lastChild.classList.add("gmt-banner-end");
      names.lastChild.classList.add("gmt-banner-end");
    }

    for (let index = 1; index <= count; index++) {
      const row = body.insertRow();
      row.append(element("th", {className: "gmt-no", textContent: index}));
      for (const {track, suffix, banners: laneBanners} of lanes) {
        let previous, previousKey;
        for (const [column, banner] of laneBanners.entries()) {
          const marker = index + track + suffix;
          const source = banner.cells.get(marker);
          const cell = source ? copyCell(source, "td", marker) : element("td");
          const rerollMarker = marker.replace(/^\d+[AB]/, "$&R");
          if (banner.cells.has(rerollMarker))
            cell.append(copyCell(banner.cells.get(rerollMarker), "div", rerollMarker));
          cell.removeAttribute("id");
          if (!column && !suffix)
            cell.id = "N" + index + track;
          cell.colSpan = 1;
          cell.classList.remove("gmt-banner-end", "gmt-merged");
          const key = cellKey(cell);
          if (key === previousKey) {
            previous.colSpan++;
            previous.classList.add("gmt-merged");
            continue;
          }
          cell.dataset.group = track + suffix + ":" + column;
          row.append(cell);
          [previous, previousKey] = [cell, key];
        }
        row.lastChild.classList.add("gmt-banner-end");
      }
    }
    table.replaceChildren(head, body);
    table.hidden = !lanes.length;
  }

  function alignAvatars(table) {
    const items = [];
    const widths = new Map();
    for (const wrap of table.querySelectorAll(".track_avatar_wrap")) {
      wrap.style.width = "";
      const cell = wrap.closest("td.gmt-merged");
      if (!cell)
        continue;
      const key = cell.dataset.group + ":" + cell.colSpan;
      const width = wrap.getBoundingClientRect().width;
      items.push([wrap, key]);
      widths.set(key, Math.max(widths.get(key) ?? 0, width));
    }
    for (const [wrap, key] of items)
      wrap.style.width = Math.ceil(widths.get(key)) + "px";
  }

  function markMaxed(table, maxed) {
    for (const link of table.querySelectorAll('a[href*="/cats/"]'))
      link.classList.toggle("gmt-maxed", maxed.has(Number(link.pathname.split("/").pop())));
  }

  globalThis.GMT ??= {};
  GMT.tracksTable = {create, compareBanners, render, alignAvatars, markMaxed};
})();
