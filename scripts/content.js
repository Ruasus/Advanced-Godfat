(() => {
  let eventSelect, form, root, banners = [];

  function createElement(tag) {
    const element = document.createElement(tag);
    element.classList.add("gmt-item");
    return element;
  }

  function removeGodfatTable(replacement) {
    const table = document.getElementById("N1A").closest("table");
    table.before(replacement);
    table.remove();
  }

  function initialize() {
    eventSelect = document.getElementById("event_select");
    form = eventSelect.form || document.querySelector('select[name="lang"]')?.form;
    root = document.createElement("div");
    root.classList.add("gmt-table");
    root.addEventListener("click", event => {
      const pick = event.target.closest('[data-action="pick"]');
      if (!pick)
        return;
      event.preventDefault();
      event.stopPropagation();
      load(pick.dataset.position, true);
    });

    removeGodfatTable(root);
    load();
  }

  function getActiveEvents() {
    const today = new Date().toLocaleDateString("sv");
    return [...eventSelect.options].flatMap(({value, textContent}) => {
      textContent = textContent.trim();
      if (today < textContent.slice(0, 10) || today >= textContent.slice(13, 23))
        return [];
      return [{id: value, name: textContent.slice(25).split(" - ")[0]}];
    });
  }

  async function fetchBanner(event, position) {
    const doc = await fetchEvent(event, position);
    const cells = new Map([...doc.querySelectorAll("td.position.cat[onclick]")].map(cell => [cell.getAttribute("onclick").split("'")[1], cell]));
    return {
      ...event, cells,
      backtrack: [...doc.querySelectorAll('td[colspan="3"]')].find(cell => cell.textContent.includes("Backtrack")),
      count: Number(doc.querySelector("#count_input").value),
      hasGuaranteed: Boolean(cells.get("1AG")?.querySelector('a[href*="/tracks"]'))
    };
  }

  function makeCell(page, position, guaranteed) {
    const marker = `${position}${guaranteed ? "G" : ""}`;
    const rerollMarker = `${position}${guaranteed ? "RG" : "R"}`;
    const source = page.cells.get(marker);
    const cell = createElement("div");
    
    cell.dataset.role = "cell";
    cell.dataset.position = marker;
    cell.style.cssText = (source || page.cells.get(position)).style.cssText;
    if (!source)
      return cell;
    const result = createElement("div");
    result.dataset.role = "cat";
    result.innerHTML = source.innerHTML;
    cell.append(result);
    const reroll = page.cells.get(rerollMarker);
    if (reroll) {
      const element = createElement("div");
      element.dataset.role = "reroll";
      element.dataset.position = rerollMarker;
      element.innerHTML = reroll.innerHTML;
      cell.append(element);
    }
    return cell;
  }

  function makeTrack(page, part, label, guaranteed) {
    const track = createElement("div");
    const heading = createElement("div");
    track.classList.add(`gmt-track-${part.endsWith("b") ? "b" : "a"}`);
    heading.classList.add("gmt-track-heading");
    heading.textContent = label;
    track.append(heading);
    for (let index = 1; index <= page.count; index++)
      track.append(makeCell(page, `${index}${part.endsWith("b") ? "B" : "A"}`, guaranteed));
    return track;
  }

  function makeBanner(page) {
    const banner = createElement("div");
    const heading = createElement("div");
    const tracks = createElement("div");
    banner.classList.add("gmt-banner-col");
    banner.dataset.banner = page.id;
    heading.classList.add("gmt-banner-heading");
    heading.textContent = page.name;
    heading.title = page.id;
    tracks.classList.add("gmt-tracks");
    tracks.append(makeTrack(page, "a", "A", false));
    tracks.append(makeTrack(page, "b", "B", false));
    if (page.hasGuaranteed) {
      tracks.append(makeTrack(page, "guaranteed-a", "[G] A", true));
      tracks.append(makeTrack(page, "guaranteed-b", "[G] B", true));
    }
    banner.append(heading, tracks);
    return banner;
  }

  function syncCellHeights() {
    const cells = [...root.querySelectorAll('[data-role="cell"]')];
    const heights = new Map();
    for (const cell of cells) {
      cell.style.height = "auto";
      const row = Number(cell.dataset.position.match(/^\\d+/)[0]);
      heights.set(row, Math.max(heights.get(row) || 0, cell.getBoundingClientRect().height));
    }
    for (const cell of cells)
      cell.style.height = `${heights.get(Number(cell.dataset.position.match(/^\\d+/)[0]))}px`;
    for (const number of root.querySelectorAll(".gmt-no-colum [data-row]"))
      number.style.height = `${heights.get(Number(number.dataset.row))}px`;
  }

  function syncNoHeadingHeight() {
    const backtrack = root.querySelector(".gmt-backtrack");
    const headings = root.querySelectorAll(".gmt-track-heading");
    const heading = root.querySelector(".gmt-no-heading");
    const height = Math.max(...[...headings].map(element => element.getBoundingClientRect().bottom)) - backtrack.getBoundingClientRect().top;
    heading.style.height = `${height}px`;
  }

  function render() {
    const backtrack = createElement("div");
    backtrack.classList.add("gmt-backtrack");
    backtrack.innerHTML = banners[0].backtrack.innerHTML;
    const column = createElement("div");
    column.classList.add("gmt-no-colum");
    const heading = createElement("div");
    heading.className = "gmt-item";
    heading.classList.add("gmt-no-heading");
    heading.textContent = "No.";
    column.append(heading);
    for (let index = 1; index <= banners[0].count; index++) {
      const number = createElement("div");
      number.textContent = index;
      number.dataset.row = index;
      column.append(number);
    }
    const bannersColumn = createElement("div");
    bannersColumn.classList.add("gmt-content-col");
    const bannerItems = createElement("div");
    bannerItems.classList.add("gmt-banners-col");
    bannerItems.append(...banners.map(makeBanner));
    bannersColumn.append(backtrack, bannerItems);
    root.replaceChildren(column, bannersColumn);
    syncCellHeights();
    syncNoHeadingHeight();
  }

  async function load(position, picking = false) {
    root.textContent = "Loading banners...";
    root.setAttribute("aria-busy", "true");
    try {
      banners = await Promise.all((position ? banners : getActiveEvents()).map(event => fetchBanner(event, picking ? position : undefined)));
      render();
    } catch (error) {
      root.textContent = `Loading failed: ${error.message}`;
    } finally {
      root.setAttribute("aria-busy", "false");
    }
  }

  async function fetchEvent({id}, position) {
    const url = new URL(location.href);
    const data = new FormData(form);
    for (const name of data.keys())
      url.searchParams.delete(name);
    for (const [name, value] of data)
      if (!position || !["seed", "last", "event", "pick", "pos"].includes(name))
        url.searchParams.append(name, value);
    url.searchParams.set("event", id);
    if (position) {
      url.searchParams.set("pick", position);
      url.hash = `#N${position.replace(/[RGX]/g, "")}`;
    } else
      url.hash = "";
    const response = await fetch(url, {credentials: "same-origin"});
    if (response.ok)
      return new DOMParser().parseFromString(await response.text(), "text/html");
    throw new Error(`HTTP ${response.status}: ${url}`);
  }

  initialize();
})();