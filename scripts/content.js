(() => {
  const root = element("table", {className: "gmt-table"});
  let latestRequest = 0, maxed = new Set(), stale = false;

  function element(tag, props, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }

  // godfat's own choice; Back can restore a different one into the form
  function servedValue(select) {
    return (select.querySelector("option[selected]") ?? select.options[0]).value;
  }

  function toEvent({value, textContent}) {
    const text = textContent.trim();
    return {id: value, date: text.slice(0, 23), name: text.slice(25).split(" - ")[0]};
  }

  async function fetchDocument(id) {
    const url = new URL(location.href);
    if (id !== pageEventId || url.searchParams.has("event"))
      url.searchParams.set("event", id);

    const pick = url.searchParams.get("pick");
    let response = await fetch(url);
    if (pick && response.redirected) {
      const target = new URL(response.url);
      target.searchParams.set("pick", pick);
      response = await fetch(target);
    }
    if (!response.ok)
      throw new Error(`HTTP ${response.status}: ${url}`);
    return new DOMParser().parseFromString(await response.text(), "text/html");
  }

  function importChildren(node) {
    return document.importNode(node, true).childNodes;
  }

  async function loadPage(event) {
    // godfat's own table serves the page's event until it is replaced
    const doc = !stale && !root.isConnected && event.id === pageEventId
      ? document : await fetchDocument(event.id);
    const source = new Map([...doc.querySelectorAll("td.position.cat[onclick]")]
      .map(cell => [cell.getAttribute("onclick").split("'")[1], cell]));
    // godfat gives guaranteed cells an onclick only when there is a guaranteed cat
    const hasGuaranteed = source.has("1AG");
    const cells = new Map();
    for (const [marker, td] of source) {
      if (marker.includes("R"))
        continue;
      const cell = element("td", {className: td.className}, ...importChildren(td));
      cell.dataset.position = marker;

      const rerollMarker = marker.replace(/^\d+[AB]/, "$&R");
      const reroll = source.get(rerollMarker);
      if (reroll) {
        const alternative = element("div", {className: reroll.className}, ...importChildren(reroll));
        alternative.dataset.position = rerollMarker;
        cell.append(alternative);
      }
      cells.set(marker, cell);
    }
    const backtrack = [...doc.querySelectorAll('td[colspan="3"]')].find(cell => cell.textContent.includes("Backtrack"));
    return {
      ...event, cells, hasGuaranteed,
      rank: ["Legendary:", "Uber:", "Super:", "Rare:"]
        .map(label => doc.querySelectorAll(`#find_select optgroup[label="${label}"] option`).length)
        .reduce(([total, ...counts], n) => [total + n, ...counts, n], [0]),
      backtrack: backtrack ? [...importChildren(backtrack)] : []
    };
  }

  function alignAvatars() {
    if (!root.isConnected)
      return;
    // cells are reused between renders, so clear every width set before
    for (const wrap of root.querySelectorAll(".track_avatar_wrap[style]"))
      wrap.removeAttribute("style");
    const wraps = [...root.querySelectorAll("td.gmt-merged .track_avatar_wrap")];
    const items = wraps.map(wrap => {
      const cell = wrap.closest("td");
      return {wrap, key: `${cell.dataset.group}:${cell.colSpan}`, width: wrap.getBoundingClientRect().width};
    });
    const widths = new Map();
    for (const {key, width} of items)
      widths.set(key, Math.max(widths.get(key) ?? 0, width));
    for (const {wrap, key} of items)
      wrap.style.width = `${Math.ceil(widths.get(key))}px`;
  }

  let alignFrame;
  function scheduleAlign() {
    cancelAnimationFrame(alignFrame);
    alignFrame = requestAnimationFrame(alignAvatars);
  }

  function applyMaxed() {
    for (const mark of root.querySelectorAll(".gmt-maxed-mark"))
      mark.remove();
    for (const link of root.querySelectorAll('a[href*="/cats/"]'))
      if (maxed.has(Number(link.getAttribute("href").match(/\/cats\/(\d+)/)?.[1])))
        link.after(element("span", {className: "gmt-maxed-mark", textContent: " ✓"}));
    scheduleAlign();
  }

  // two cells with the same key look the same, whatever banner they come from
  function cellKey(cell) {
    return [
      ...[cell, ...cell.querySelectorAll("div[data-position]")].map(part => part.className),
      ...[...cell.querySelectorAll('a[href*="/cats/"]')]
        .map(link => link.getAttribute("href").match(/\/cats\/(\d+)/)?.[1]),
      cell.textContent.replace(/[\s✓]+/g, " ").trim()
    ].join("|");
  }

  function render(pages) {
    // the count godfat served, not what may since have been typed
    const count = Number(document.getElementById("count_input").defaultValue);
    const lanes = [["A", ""], ["A", "G"], ["B", ""], ["B", "G"]]
      .map(([track, suffix]) => ({track, suffix, pages: pages.filter(page => !suffix || page.hasGuaranteed)}))
      .filter(lane => lane.pages.length);
    // "sv" formats as YYYY-MM-DD, so dates compare as strings
    const today = new Date().toLocaleDateString("sv");
    const head = element("thead");
    const body = element("tbody");
    const [top, tracks, names] = [head.insertRow(), head.insertRow(), head.insertRow()];
    top.append(element("th", {className: "gmt-top", colSpan: 1 + lanes.reduce((sum, lane) => sum + lane.pages.length, 0)},
      element("div", {className: "gmt-backtrack"},
        ...(pages[0]?.backtrack.map(node => node.cloneNode(true)) ?? []))));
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
      row.append(element("th", {className: "gmt-no", textContent: index}));
      for (const {track, suffix, pages: lanePages} of lanes) {
        let previous, previousKey;
        for (const page of lanePages) {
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
          cell.dataset.group = `${track}${suffix}:${lanePages.indexOf(page)}`;
          row.append(cell);
          [previous, previousKey] = [cell, key];
        }
        row.lastChild.classList.add("gmt-banner-end");
      }
    }
    root.replaceChildren(head, body);
    root.hidden = !lanes.length;
  }

  const pageCache = new Map();
  let cacheKey;
  function cachedPage(event) {
    if (location.href !== cacheKey) {
      pageCache.clear();
      cacheKey = location.href;
    }
    if (!pageCache.has(event.id)) {
      const page = loadPage(event);
      pageCache.set(event.id, page);
      page.catch(() => pageCache.delete(event.id));
    }
    return pageCache.get(event.id);
  }

  async function load() {
    const request = ++latestRequest;
    root.setAttribute("aria-busy", "true");
    try {
      const pages = await Promise.all(events.map(cachedPage));
      if (request !== latestRequest)
        return;
      pages.sort((a, b) => a.rank.reduce((diff, n, i) => diff || b.rank[i] - n, 0)
        || a.id.split("_")[1] - b.id.split("_")[1] || a.id.localeCompare(b.id));
      render(pages);
      applyMaxed();
      if (!root.isConnected) {
        const original = document.getElementById("N1A")?.closest("table");
        if (original)
          original.replaceWith(root);
        else
          eventSelect.closest(".form").after(root);
      }
    } catch (error) {
      console.error("Multi-Track:", error);
    } finally {
      if (request === latestRequest)
        root.setAttribute("aria-busy", "false");
    }
  }

  root.addEventListener("load", scheduleAlign, true);

  function hideAdded() {
    const added = new Set(events.map(({id}) => id));
    for (const option of eventSelect.options)
      option.hidden = added.has(option.value);
  }

  function showEvents(list) {
    events = list;
    for (const id of pageCache.keys())
      if (!events.some(event => event.id === id))
        pageCache.delete(id);
    hideAdded();
    return load();
  }

  function setEvents(list) {
    chrome.storage.local.set({[eventsKey]: list});
    showEvents(list);
  }

  async function loadEvents() {
    return (await chrome.storage.local.get(eventsKey))[eventsKey] ?? [];
  }

  // picking from godfat's Event list adds a column instead of leaving the page
  function onEventChange(event) {
    const {value} = eventSelect;
    // "custom" and "next_page" keep godfat's own behaviour
    if (event.target !== eventSelect || ["", "custom", "next_page", "prev_page"].includes(value))
      return;
    event.stopPropagation();
    if (!events.some(({id}) => id === value))
      setEvents([...events, toEvent(eventSelect.selectedOptions[0])]);
    eventSelect.value = "";
  }

  root.addEventListener("click", event => {
    const remove = event.target.closest(".gmt-banner a");
    if (remove) {
      event.preventDefault();
      setEvents(events.filter(({id}) => id !== remove.closest("th").title));
      return;
    }
    const target = event.target.closest("[data-position]");
    if (target && !event.target.closest("a")) {
      // godfat's own "pick" parameter keeps the pick across reload and back
      const url = new URL(location.href);
      url.searchParams.set("pick", target.dataset.position);
      history.replaceState(history.state, "", url);
      load();
    }
  });

  async function refreshOwned() {
    if (!await GMTStorage.applyOwned())
      return;
    stale = true;
    await load();
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local") {
      // another tab changed the banners; our own writes are already shown
      const list = changes[eventsKey]?.newValue;
      if (list && String(list.map(({id}) => id)) !== String(events.map(({id}) => id)))
        showEvents(list);
      return;
    }
    if (changes.maxed) {
      maxed = GMTStorage.decode(changes.maxed.newValue || "");
      applyMaxed();
    }
    if (changes.owned)
      refreshOwned();
  });

  // Back from the cache: the page is still here but missed the storage events
  window.addEventListener("pageshow", async event => {
    if (!event.persisted)
      return;
    eventSelect.value = "";
    maxed = await GMTStorage.loadMaxed();
    const list = await loadEvents();
    if (await GMTStorage.applyOwned())
      stale = true;
    await showEvents(list);
  });

  window.addEventListener("pagehide", () => {
    sessionStorage.setItem(`gmt-view:${location.href}`,
      JSON.stringify({x: scrollX, y: scrollY}));
  });

  // Back or reload without the cache: restore scroll once the table exists
  async function start() {
    const view = performance.getEntriesByType("navigation")[0]?.type === "navigate" ? null : JSON.parse(sessionStorage.getItem(`gmt-view:${location.href}`));
    stale = await GMTStorage.applyOwned();
    maxed = await GMTStorage.loadMaxed();
    const list = await loadEvents();
    document.addEventListener("change", onEventChange, true);
    await showEvents(list);
    if (view)
      scrollTo(view.x, view.y);
  }

  const eventSelect = document.getElementById("event_select");
  const pageEventId = servedValue(eventSelect);
  // event ids differ between regions
  const eventsKey = `events:${servedValue(document.getElementById("lang_select"))}`;
  let events = [];

  // empty placeholder, so every banner (even the page's own) can be picked
  eventSelect.prepend(new Option("+ Add banner…", ""));
  eventSelect.value = "";
  // Roll and the other selects must still send the page's event (fires on form.submit() too)
  eventSelect.form.addEventListener("formdata", ({formData}) => {
    if (!formData.get("event"))
      formData.set("event", pageEventId);
  });
  start();
})();