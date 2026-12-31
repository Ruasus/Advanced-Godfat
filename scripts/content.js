(() => {
  const {load, setParam, applyOwned, report} = GMT;
  const eventSelect = document.getElementById("event_select");
  const pageEventId = eventSelect.value;
  // event ids differ between regions
  const eventsKey = `events:${document.getElementById("lang_select").value}`;
  const servedSearch = location.search;
  const root = element("table", {className: "gmt-table"});
  const pageCache = new Map();
  let cacheKey, latestRequest = 0;

  function element(tag, props, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }

  function toEvent(option) {
    const [date, details] = option.textContent.trim().split(": ", 2);
    return {id: option.value, date, name: details.split(" - ", 1)[0]};
  }

  async function fetchDocument(id) {
    const url = new URL(location.href);
    // under a banner filter godfat swaps other banners' events for the current one
    setParam(url, "banner", "");
    setParam(url, "event", id);

    const pick = url.searchParams.get("pick");
    let response = await fetch(url);
    if (pick && response.redirected && new URL(response.url).searchParams.get("pick") !== pick) {
      const target = new URL(response.url);
      setParam(target, "pick", pick);
      response = await fetch(target);
    }
    if (!response.ok)
      throw new Error(`HTTP ${response.status}: ${url}`);
    return new DOMParser().parseFromString(await response.text(), "text/html");
  }

  async function loadPage(event) {
    // godfat's own table serves the page's event until it is replaced
    const doc = !root.isConnected && event.id === pageEventId && location.search === servedSearch
      ? document : await fetchDocument(event.id);
    const source = new Map([...doc.querySelectorAll("td.position.cat[onclick]")]
      .map(cell => [cell.getAttribute("onclick").match(/pick\('([^']+)'/)[1], cell]));

    function copy(tag, marker) {
      const td = source.get(marker);
      const node = element(tag, {className: td.className}, ...document.importNode(td, true).childNodes);
      node.dataset.position = marker;
      return node;
    }

    const cells = new Map();
    for (const marker of source.keys()) {
      if (marker.includes("R"))
        continue;
      const cell = copy("td", marker);
      const rerollMarker = marker.replace(/^\d+[AB]/, "$&R");
      if (source.has(rerollMarker))
        cell.append(copy("div", rerollMarker));
      cells.set(marker, cell);
    }

    // godfat renders one "find" list per found cat plus a blank one, so count unique ids
    const counts = ["Legendary:", "Uber:", "Super:", "Rare:"].map(label => new Set(
      [...doc.querySelectorAll(`select[name="find"] optgroup[label="${label}"] option`)]
        .map(option => option.value)).size);

    return {
      ...event, cells,
      // godfat gives guaranteed cells an onclick only when there is a guaranteed cat
      hasGuaranteed: source.has("1AG"),
      rank: [counts.reduce((sum, n) => sum + n), ...counts],
      // the first spanning cell of godfat's table holds the backtrack links
      backtrack: [...doc.querySelector(".table td[colspan]")?.childNodes ?? []]
        .map(node => document.importNode(node, true))
    };
  }

  function cachedPage(event) {
    // "search", not "href": a jump to #N1A does not change what godfat serves
    if (location.search !== cacheKey) {
      pageCache.clear();
      cacheKey = location.search;
    }
    if (!pageCache.has(event.id)) {
      const page = loadPage(event);
      pageCache.set(event.id, page);
      page.catch(() => {
        if (pageCache.get(event.id) === page)
          pageCache.delete(event.id);
      });
    }
    return pageCache.get(event.id);
  }

  // more cats first, then more of the higher rarities, then gacha and event id
  function eventPriority({date}, today) {
    const [start, end] = date.split(" ~ ");
    return today < start ? 1 : today > end ? 2 : 0;
  }

  function byRank(a, b, today) {
    return eventPriority(a, today) - eventPriority(b, today)
      || a.rank.reduce((diff, n, i) => diff || b.rank[i] - n, 0)
      || a.id.split("_")[1] - b.id.split("_")[1]
      || a.id.localeCompare(b.id);
  }

  function alignAvatars() {
    const items = [];
    const widths = new Map();
    for (const wrap of root.querySelectorAll(".track_avatar_wrap")) {
      // Cells are reused between renders, so clear every width set before.
      wrap.style.width = "";
      const cell = wrap.closest("td.gmt-merged");
      if (!cell)
        continue;
      const key = `${cell.dataset.group}:${cell.colSpan}`;
      const width = wrap.getBoundingClientRect().width;
      items.push([wrap, key]);
      widths.set(key, Math.max(widths.get(key) ?? 0, width));
    }
    for (const [wrap, key] of items)
      wrap.style.width = `${Math.ceil(widths.get(key))}px`;
  }

  function markMaxed(maxed) {
    for (const link of root.querySelectorAll('a[href*="/cats/"]'))
      link.classList.toggle("gmt-maxed", maxed.has(Number(link.pathname.split("/").pop())));
  }

  // two cells with the same key look the same, whatever banner they come from
  function cellKey(cell) {
    return [
      ...[cell, ...cell.querySelectorAll("div[data-position]")].map(part => part.className),
      ...[...cell.querySelectorAll('a[href*="/cats/"]')].map(link => link.pathname),
      cell.textContent.replace(/\s+/g, " ").trim()
    ].join("|");
  }

  function render(pages, today) {
    // the count godfat served, not what may since have been typed
    const count = Number(document.getElementById("count_input").defaultValue);
    const lanes = [["A", ""], ["A", "G"], ["B", ""], ["B", "G"]]
      .map(([track, suffix]) => ({track, suffix, pages: pages.filter(page => !suffix || page.hasGuaranteed)}))
      .filter(lane => lane.pages.length);
    // "sv" formats as YYYY-MM-DD, so dates compare as strings
    const head = element("thead");
    const body = element("tbody");
    const [top, tracks, names] = [head.insertRow(), head.insertRow(), head.insertRow()];
    top.append(element("th", {className: "gmt-top", colSpan: 1 + lanes.reduce((sum, lane) => sum + lane.pages.length, 0)},
      element("div", {className: "gmt-backtrack"},
        ...(pages[0]?.backtrack ?? []).map(node => node.cloneNode(true)))));
    tracks.append(element("th", {className: "gmt-no", rowSpan: 2, textContent: "No."}));

    for (const {track, suffix, pages: lanePages} of lanes) {
      tracks.append(element("th", {colSpan: lanePages.length, textContent: suffix ? `[G] ${track}` : track}));
      for (const page of lanePages) {
        const [start, end] = page.date.split(" ~ ");
        const status = today < start ? "#00ffff" : today > end ? "#ffff00" : "#00ff00";
        const hue = pages.indexOf(page) * 300 / Math.max(pages.length - 1, 1);
        names.append(element("th", {
          title: page.id,
          // godfat's "position" background: a --minor stripe on --major
          className: "gmt-banner position",
          style: `--minor: ${status}; --major: hsl(${hue} 100% 87.5%)`
        },
          element("div", {className: "gmt-banner-date"},
            element("a", {href: "#", title: "Remove banner", textContent: "✕"}),
            ` ${page.date}`),
          page.name));
      }
      tracks.lastChild.classList.add("gmt-banner-end");
      names.lastChild.classList.add("gmt-banner-end");
    }

    for (let index = 1; index <= count; index++) {
      const row = body.insertRow();
      const number = element("th", {className: "gmt-no", id: `N${index}A`, textContent: index});
      number.append(element("span", {id: `N${index}B`}));
      row.append(number);
      for (const {track, suffix, pages: lanePages} of lanes) {
        let previous, previousKey;
        for (const [column, page] of lanePages.entries()) {
          const cell = page.cells.get(index + track + suffix) ?? element("td");
          cell.colSpan = 1;
          cell.classList.remove("gmt-banner-end", "gmt-merged");
          const key = cellKey(cell);
          // identical neighbours become one wider cell
          if (key === previousKey) {
            previous.colSpan++;
            previous.classList.add("gmt-merged");
            continue;
          }
          cell.dataset.group = `${track}${suffix}:${column}`;
          row.append(cell);
          [previous, previousKey] = [cell, key];
        }
        row.lastChild.classList.add("gmt-banner-end");
      }
    }
    root.replaceChildren(head, body);
    root.hidden = !lanes.length;
  }

  async function loadEvents() {
    return (await chrome.storage.local.get(eventsKey))[eventsKey] ?? [];
  }

  // the only path from stored state to the screen
  async function refresh() {
    const request = ++latestRequest;
    try {
      await applyOwned();
      const [{maxed}, events] = await Promise.all([load(), loadEvents()]);
      const added = new Set(events.map(({id}) => id));
      for (const id of pageCache.keys())
        if (!added.has(id))
          pageCache.delete(id);
      for (const option of eventSelect.options)
        option.hidden = added.has(option.value);

      const pages = await Promise.all(events.map(cachedPage));
      if (request !== latestRequest)
        return;
      const today = new Date().toISOString().slice(0, 10);
      render(pages.sort((a, b) => byRank(a, b, today)), today);
      if (!root.isConnected) {
        const original = document.querySelector(".table table");
        if (original)
          original.replaceWith(root);
        else
          eventSelect.closest(".form").after(root);
      }
      markMaxed(maxed);
      // measures the layout, so the table must already be in the page
      alignAvatars();
    } catch (error) {
      if (request === latestRequest)
        report(error);
    }
  }

  // storage.onChanged then renders, in this tab and in every other one
  async function updateEvents(change) {
    try {
      await chrome.storage.local.set({[eventsKey]: change(await loadEvents())});
    } catch (error) {
      report(error);
    }
  }

  // picking from godfat's Event list adds a column instead of leaving the page
  function onEventChange(event) {
    const {value} = eventSelect;
    // "custom" and the paging entries keep godfat's own roll()
    if (event.target !== eventSelect || ["", "custom", "next_page", "prev_page"].includes(value))
      return;
    event.stopPropagation();
    const picked = toEvent(eventSelect.selectedOptions[0]);
    updateEvents(events => events.some(({id}) => id === value) ? events : [...events, picked]);
    eventSelect.value = "";
  }

  root.addEventListener("click", event => {
    const remove = event.target.closest(".gmt-banner a");
    if (remove) {
      event.preventDefault();
      const removed = remove.closest("th").title;
      updateEvents(events => events.filter(({id}) => id !== removed));
      return;
    }
    const target = event.target.closest("[data-position]");
    if (target && !event.target.closest("a")) {
      // godfat's own "pick" parameter keeps the pick across reload and back
      const position = target.dataset.position;
      const anchor = `N${position.replace(/[RGX]/g, "")}`;
      const url = new URL(location.href);
      setParam(url, "pick", position);
      url.hash = anchor;
      history.replaceState(history.state, "", url);
      refresh().then(() => document.getElementById(anchor)?.scrollIntoView());
    }
  });

  // Back from the cache: the page is still here but missed the storage events
  window.addEventListener("pageshow", ({persisted}) => {
    if (!persisted)
      return;
    eventSelect.value = "";
    refresh();
  });

  window.addEventListener("pagehide", () => {
    sessionStorage.setItem(`gmt-view:${location.href}`, JSON.stringify({left: scrollX, top: scrollY}));
  });

  // empty placeholder, so every banner (even the page's own) can be picked
  eventSelect.prepend(new Option("+ Add banner…", ""));
  eventSelect.value = "";
  // Roll and the other selects must still send the page's event (fires on form.submit() too)
  eventSelect.form.addEventListener("formdata", ({formData}) => {
    if (!formData.get("event"))
      formData.set("event", pageEventId);
  });
  document.addEventListener("change", onEventChange, true);
  chrome.storage.onChanged.addListener((changes, area) => {
    if ((area === "local" && changes[eventsKey]) || (area === "sync" && (changes.owned || changes.maxed)))
      refresh();
  });

  // Back or reload without the cache: restore scroll once the table exists
  const saved = performance.getEntriesByType("navigation")[0]?.type === "navigate"
    ? null : sessionStorage.getItem(`gmt-view:${location.href}`);
  refresh().then(() => {
    if (saved)
      scrollTo(JSON.parse(saved));
    else if (location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  });
})();