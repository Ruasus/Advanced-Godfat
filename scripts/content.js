(() => {
  const eventSelect = document.getElementById("event_select");
  const defaultEventId = new URL(location.href).searchParams.has("event") ? null : eventSelect.value;
  const root = document.createElement("table");
  root.className = "gmt-table";
  let events = [], latestRequest = 0, maxed = new Set();
  let pickedPosition, stale = false; // stale: this document was rendered with an old "o"

  function element(tag, props) {
    return Object.assign(document.createElement(tag), props);
  }

  function toEvent({value, textContent}) {
    return {id: value, name: textContent.trim().slice(25).split(" - ")[0]};
  }

  function getActiveEvents() {
    const today = new Date().toLocaleDateString("sv");
    const active = [...eventSelect.options].filter(({textContent}) => {
      const text = textContent.trim();
      return today >= text.slice(0, 10) && today < text.slice(13, 23);
    });
    return (active.length ? active : [eventSelect.selectedOptions[0]]).map(toEvent);
  }

  async function fetchDocument(id, position) {
    const url = new URL(location.href);
    url.hash = "";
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
    const reuse = !position && !stale && event.id === eventSelect.value;
    const doc = reuse ? document : await fetchDocument(event.id, position);
    const cells = new Map([...doc.querySelectorAll("td.position.cat[onclick]")]
      .map(cell => [cell.getAttribute("onclick").split("'")[1], cell]));
    const lanes = [["A", ""], ["B", ""]];
    if (cells.get("1AG")?.querySelector('a[href*="/tracks"]'))
      lanes.push(["A", "G"], ["B", "G"]);
    return {
      ...event, cells, lanes,
      backtrack: [...doc.querySelectorAll('td[colspan="3"]')].find(cell => cell.textContent.includes("Backtrack")),
      count: Number(doc.querySelector("#count_input").value)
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
      const split = element("div", {className: "gmt-split"});
      const main = element("div");
      const alternative = element("div", {className: reroll.className});
      main.append(...cell.childNodes);
      alternative.dataset.position = rerollMarker;
      alternative.append(...cloneChildren(reroll));
      split.append(main, alternative);
      cell.append(split);
    }
    return cell;
  }

  function applyMaxed() {
    for (const cell of root.querySelectorAll("td.cat")) {
      cell.querySelector(".gmt-maxed-mark")?.remove();
      const link = cell.querySelector('a[href*="/cats/"]');
      const id = Number(link?.getAttribute("href").match(/\/cats\/(\d+)/)?.[1]);
      if (!maxed.has(id))
        continue;

      link.after(element("span", {className: "gmt-maxed-mark", textContent: " ✓"}));
    }
  }

  function render(pages) {
    const head = element("thead");
    const body = element("tbody");
    const [top, names, lanes] = [head.insertRow(), head.insertRow(), head.insertRow()];
    const columns = pages.reduce((sum, page) => sum + page.lanes.length, 0);
    const backtrack = element("th", {colSpan: columns});
    const label = element("span", {className: "gmt-backtrack"});
    if (pages[0].backtrack)
      label.append(...cloneChildren(pages[0].backtrack));
    backtrack.append(label);
    top.append(element("th", {rowSpan: 3, textContent: "No."}), backtrack);

    for (const page of pages) {
      names.append(element("th", {colSpan: page.lanes.length, textContent: page.name, title: page.id}));
      for (const [track, suffix] of page.lanes)
        lanes.append(element("th", {textContent: suffix ? `[G] ${track}` : track}));
      names.lastChild.classList.add("gmt-banner-end");
      lanes.lastChild.classList.add("gmt-banner-end");
    }

    for (let index = 1; index <= pages[0].count; index++) {
      const row = body.insertRow();
      row.append(element("th", {textContent: index}));
      for (const page of pages) {
        for (const [track, suffix] of page.lanes)
          row.append(makeCell(page, index + track, suffix));
        row.lastChild.classList.add("gmt-banner-end");
      }
    }
    root.replaceChildren(head, body);
  }

  async function load(position) {
    const request = ++latestRequest;
    root.setAttribute("aria-busy", "true");
    try {
      const pages = await Promise.all(events.map(event => loadPage(event, position)));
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
    const [navigation] = performance.getEntriesByType("navigation");
    const view = navigation?.type === "navigate" ? null
      : JSON.parse(sessionStorage.getItem(`gmt-view:${location.href}`));
    pickedPosition = view?.pick;
    stale = await GMTStorage.applyOwned();
    maxed = await GMTStorage.loadMaxed();
    await load(pickedPosition);
    if (view)
      scrollTo(view.x, view.y);
  }

  events = getActiveEvents();
  start();
})();