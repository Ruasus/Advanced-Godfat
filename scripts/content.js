(() => {
  const root = element("table", {className: "gmt-table"});
  let latestRequest = 0, maxed = new Set(), pickedPosition, stale = false;

  function element(tag, props) {
    return Object.assign(document.createElement(tag), props);
  }

  function toEvent({value, textContent}) {
    const text = textContent.trim();
    return {id: value, date: text.slice(0, 23), name: text.slice(25).split(" - ")[0]};
  }

  async function fetchDocument(id, position) {
    const url = new URL(location.href);
    url.hash = "";
    const defaultEventId = url.searchParams.has("event") ? null : pageEventId;
    if (id === defaultEventId)
      url.searchParams.delete("event");
    else
      url.searchParams.set("event", id);
    if (position)
      url.searchParams.set("pick", position);

    let response = await fetch(url);
    if (position && response.redirected) {
      const target = new URL(response.url);
      target.searchParams.set("pick", position);
      response = await fetch(target);
    }
    if (!response.ok)
      throw new Error(`HTTP ${response.status}: ${url}`);
    return new DOMParser().parseFromString(await response.text(), "text/html");
  }

  async function loadPage(event, position) {
    const doc = !position && !stale && event.id === pageEventId ? snapshot : await fetchDocument(event.id, position);
    const cells = new Map([...doc.querySelectorAll("td.position.cat[onclick]")]
      .map(cell => [cell.getAttribute("onclick").split("'")[1], cell]));
    return {
      ...event, cells,
      rank: ["Legendary:", "Uber:", "Super:", "Rare:"]
        .map(label => doc.querySelectorAll(`#find_select optgroup[label="${label}"] option`).length)
        .reduce(([total, ...counts], n) => [total + n, ...counts, n], [0]),
      hasGuaranteed: Boolean(/^\[(S|G)\]/.test(event.name) && cells.get("1AG")?.querySelector('a[href*="/tracks"]')),
      backtrack: [...doc.querySelectorAll('td[colspan="3"]')].find(cell => cell.textContent.includes("Backtrack"))
    };
  }

  function cloneChildren(source) {
    return source.cloneNode(true).childNodes;
  }

  function makeCell({cells}, position, suffix) {
    const marker = position + suffix;
    const source = cells.get(marker);
    if (!source)
      return element("td");
    const cell = element("td", {className: source.className});
    cell.dataset.position = marker;
    cell.append(...cloneChildren(source));

    const rerollMarker = `${position}R${suffix}`;
    const reroll = cells.get(rerollMarker);
    if (reroll) {
      const alternative = element("div", {className: reroll.className});
      alternative.dataset.position = rerollMarker;
      alternative.append(...cloneChildren(reroll));
      cell.append(alternative);
    }
    return cell;
  }

  function alignAvatars() {
    if (!root.isConnected)
      return;
    const wraps = [...root.querySelectorAll("td[colspan] .track_avatar_wrap")];
    for (const wrap of wraps)
      wrap.style.width = "";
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
    const parts = [cell, ...cell.querySelectorAll("div[data-position]")];
    const ids = [...cell.querySelectorAll('a[href*="/cats/"]')]
      .map(link => link.getAttribute("href").match(/\/cats\/(\d+)/)?.[1]);
    return [...parts.map(part => part.className), ...ids, cell.textContent.replace(/\s+/g, " ").trim()].join("|");
  }

  function render(pages) {
    const count = Number(document.getElementById("count_input").value);
    const lanes = [["A", ""], ["A", "G"], ["B", ""], ["B", "G"]]
      .map(([track, suffix]) => ({track, suffix, pages: pages.filter(page => !suffix || page.hasGuaranteed)}))
      .filter(lane => lane.pages.length);
    const head = element("thead");
    const body = element("tbody");
    const [top, tracks, names] = [head.insertRow(), head.insertRow(), head.insertRow()];
    const columns = lanes.reduce((sum, lane) => sum + lane.pages.length, 0);
    const backtrack = element("th", {colSpan: columns});
    const label = element("span", {className: "gmt-backtrack"});
    if (pages[0]?.backtrack)
      label.append(...cloneChildren(pages[0].backtrack));
    backtrack.append(label);
    top.append(element("th", {rowSpan: 3, textContent: "No."}), backtrack);

    for (const {track, suffix, pages: lanePages} of lanes) {
      tracks.append(element("th", {colSpan: lanePages.length, textContent: suffix ? `[G] ${track}` : track}));
      for (const page of lanePages) {
        const header = element("th", {title: page.id, className: "gmt-banner"});
        header.style.setProperty("--hue", pages.indexOf(page) * 300 / Math.max(pages.length - 1, 1));
        const remove = element("a", {href: "#", title: "Remove banner", textContent: "✕"});
        remove.dataset.id = page.id;
        const date = element("span");
        date.append(remove, ` ${page.date}`);
        header.append(date, element("br"), page.name);
        names.append(header);
      }
      tracks.lastChild.classList.add("gmt-banner-end");
      names.lastChild.classList.add("gmt-banner-end");
    }

    for (let index = 1; index <= count; index++) {
      const row = body.insertRow();
      row.append(element("th", {textContent: index}));
      for (const {track, suffix, pages: lanePages} of lanes) {
        let previous, previousKey;
        for (const page of lanePages) {
          const cell = makeCell(page, index + track, suffix);
          const key = cellKey(cell);
          // identical neighbours become one wider cell
          if (key === previousKey) {
            previous.colSpan++;
            continue;
          }
          cell.dataset.group = `${track}${suffix}:${lanePages.indexOf(page)}`;
          row.append(cell);
          [previous, previousKey] = [cell, key];
        }
        row.lastChild.classList.add("gmt-banner-end");
      }
    }
    root.style.display = pages.length ? "" : "none";
    root.replaceChildren(head, body);
    updateBacktrack();
  }

  function updateBacktrack() {
    root.classList.toggle("gmt-wide", root.scrollWidth >= document.documentElement.clientWidth);
  }

  const pageCache = new Map();
  function cachedPage(event, position) {
    const key = `${position}|${location.href}`;
    let entry = pageCache.get(event.id);
    if (entry?.key !== key) {
      entry = {key, page: loadPage(event, position)};
      pageCache.set(event.id, entry);
      entry.page.catch(() => pageCache.delete(event.id));
    }
    return entry.page;
  }

  async function load(position) {
    const request = ++latestRequest;
    root.setAttribute("aria-busy", "true");
    try {
      const pages = await Promise.all(events.map(event => cachedPage(event, position)));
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

  window.addEventListener("resize", updateBacktrack);
  root.addEventListener("load", scheduleAlign, true);

  function hideAdded() {
    const added = new Set(events.map(({id}) => id));
    for (const option of eventSelect.options)
      option.hidden = added.has(option.value);
  }

  function setEvents(list) {
    events = list;
    hideAdded();
    chrome.storage.local.set({[eventsKey]: list});
    load(pickedPosition);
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
      setEvents(events.filter(({id}) => id !== remove.dataset.id));
      return;
    }
    const target = event.target.closest("[data-position]");
    if (target && !event.target.closest("a")) {
      pickedPosition = target.dataset.position;
      load(pickedPosition);
    }
  });

  async function refreshOwned() {
    if (!await GMTStorage.applyOwned())
      return;
    stale = true;
    await load(pickedPosition);
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync")
      return;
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
    applyMaxed();
    await refreshOwned();
  });

  window.addEventListener("pagehide", () => {
    sessionStorage.setItem(`gmt-view:${location.href}`,
      JSON.stringify({x: scrollX, y: scrollY, pick: pickedPosition}));
  });

  // Back or reload without the cache: restore scroll and pick once the table exists
  async function start() {
    const view = performance.getEntriesByType("navigation")[0]?.type === "navigate" ? null : JSON.parse(sessionStorage.getItem(`gmt-view:${location.href}`));
    pickedPosition = view?.pick;
    stale = await GMTStorage.applyOwned();
    maxed = await GMTStorage.loadMaxed();
    events = (await chrome.storage.local.get(eventsKey))[eventsKey] ?? [];
    hideAdded();
    document.addEventListener("change", onEventChange, true);
    await load(pickedPosition);
    if (view)
      scrollTo(view.x, view.y);
  }

  const eventSelect = document.getElementById("event_select");
  const pageEventId = eventSelect.value;
  // event ids differ between regions
  const eventsKey = `events:${document.getElementById("lang_select").value}`;
  // the table gets replaced, so keep godfat's original to read cells from later
  const snapshot = document.cloneNode(true);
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