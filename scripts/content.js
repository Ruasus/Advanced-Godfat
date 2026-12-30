(() => {
  const root = element("table", {className: "gmt-table"});
  let latestRequest = 0, maxed = new Set(), pickedPosition, stale = false;

  function element(tag, props) {
    return Object.assign(document.createElement(tag), props);
  }

  function toEvent({value, textContent}) {
    return {id: value, name: textContent.trim().slice(25).split(" - ")[0]};
  }

  function getActiveEvents(eventSelect) {
    const today = new Date().toLocaleDateString("sv");
    const active = [...eventSelect.options].filter(({textContent}) => {
      const text = textContent.trim();
      return today >= text.slice(0, 10) && today < text.slice(13, 23);
    });
    return (active.length ? active : [eventSelect.selectedOptions[0]]).map(toEvent);
  }

  async function fetchDocument(id, position, selectedEventId) {
    const url = new URL(location.href);
    url.hash = "";
    const defaultEventId = url.searchParams.has("event") ? null : selectedEventId;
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

  async function loadPage(event, position, selectedEventId) {
    const doc = !position && !stale && event.id === selectedEventId ? document : await fetchDocument(event.id, position, selectedEventId);
    const cells = new Map([...doc.querySelectorAll("td.position.cat[onclick]")]
      .map(cell => [cell.getAttribute("onclick").split("'")[1], cell]));
    return {
      ...event, cells,
      hasGuaranteed: Boolean(cells.get("1AG")?.querySelector('a[href*="/tracks"]')),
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

  function applyMaxed() {
    for (const mark of root.querySelectorAll(".gmt-maxed-mark"))
      mark.remove();
    for (const link of root.querySelectorAll('a[href*="/cats/"]'))
      if (maxed.has(Number(link.getAttribute("href").match(/\/cats\/(\d+)/)?.[1])))
        link.after(element("span", {className: "gmt-maxed-mark", textContent: " ✓"}));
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
    if (pages[0].backtrack)
      label.append(...cloneChildren(pages[0].backtrack));
    backtrack.append(label);
    top.append(element("th", {rowSpan: 3, textContent: "No."}), backtrack);

    for (const {track, suffix, pages: lanePages} of lanes) {
      tracks.append(element("th", {colSpan: lanePages.length, textContent: suffix ? `[G] ${track}` : track}));
      for (const page of lanePages)
        names.append(element("th", {textContent: page.name, title: page.id}));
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
          row.append(cell);
          [previous, previousKey] = [cell, key];
        }
        row.lastChild.classList.add("gmt-banner-end");
      }
    }
    root.replaceChildren(head, body);
  }

  async function load(position) {
    const request = ++latestRequest;
    root.setAttribute("aria-busy", "true");
    try {
      const selectedEventId = document.getElementById("event_select").value;
      const pages = await Promise.all(events.map(event => loadPage(event, position, selectedEventId)));
      if (request !== latestRequest)
        return;
      render(pages);
      applyMaxed();
      if (!root.isConnected) {
        const original = document.getElementById("N1A").closest("table");
        original.replaceWith(root);
      }
    } catch (error) {
      console.error("Multi-Track:", error);
    } finally {
      if (request === latestRequest)
        root.setAttribute("aria-busy", "false");
    }
  }

  root.addEventListener("click", event => {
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
    await load(pickedPosition);
    if (view)
      scrollTo(view.x, view.y);
  }

  const events = getActiveEvents(document.getElementById("event_select"));
  start();
})();