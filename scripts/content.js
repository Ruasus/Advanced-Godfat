(() => {
  let eventSelect, form, root, banners = [];

  function createElement(tag) {
    return document.createElement(tag);
  }

  function removeGodfatTable(replacement) {
    const table = document.getElementById("N1A").closest("table");
    table.before(replacement);
    table.remove();
  }

  function initialize() {
    eventSelect = document.getElementById("event_select");
    form = eventSelect.form;
    root = document.createElement("div");
    root.classList.add("gmt-table");
    root.addEventListener("click", event => {
      const pick = event.target.closest('[data-action="pick"]');
      if (!pick || event.target.closest("a"))
        return;
      event.preventDefault();
      event.stopPropagation();
      load(pick.dataset.position);
    });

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

  async function fetchBanner(event, position, sourceDocument) {
    const doc = sourceDocument || await fetchEvent(event, position);
    const cells = new Map([...doc.querySelectorAll("td.position.cat[onclick]")].map(cell => [cell.getAttribute("onclick").split("'")[1], cell]));
    return {
      ...event, cells,
      backtrack: [...doc.querySelectorAll('td[colspan="3"]')].find(cell => cell.textContent.includes("Backtrack")),
      count: Number(doc.querySelector("#count_input").value),
      hasGuaranteed: Boolean(cells.get("1AG")?.querySelector('a[href*="/tracks"]'))
    };
  }

  function makeCell(page, position, guaranteed) {
    const marker = position + (guaranteed ? "G" : "");
    const rerollMarker = position + (guaranteed ? "RG" : "R");
    const source = page.cells.get(marker);
    const cell = createElement("div");
    cell.dataset.role = "cell";
    cell.dataset.position = marker;
    cell.style.cssText = (source || page.cells.get(position)).style.cssText;
    if (source) {
      cell.className = "gmt-item " + source.className;
      cell.dataset.action = "pick";
    }
    if (!source)
      return cell;
    const result = createElement("div");
    result.dataset.role = "cat";
    result.innerHTML = source.innerHTML;
    cell.append(result);
    const reroll = page.cells.get(rerollMarker);
    if (reroll) {
      const element = createElement("div");
      element.className = `gmt-item ${reroll.className}`;
      element.dataset.role = "reroll";
      element.dataset.action = "pick";
      element.dataset.position = rerollMarker;
      element.innerHTML = reroll.innerHTML;
      cell.append(element);
    }
    return cell;
  }

  function makeTrack(page, lane, label, guaranteed) {
    const track = createElement("div");
    const heading = createElement("div");
    track.classList.add("gmt-track");
    heading.classList.add("gmt-track-heading");
    heading.textContent = label;
    track.append(heading);
    for (let index = 1; index <= page.count; index++)
      track.append(makeCell(page, index + lane, guaranteed));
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
    tracks.append(makeTrack(page, "A", "A", false));
    tracks.append(makeTrack(page, "B", "B", false));
    if (page.hasGuaranteed) {
      tracks.append(makeTrack(page, "A", "[G] A", true));
      tracks.append(makeTrack(page, "B", "[G] B", true));
    }
    banner.append(heading, tracks);
    return banner;
  }

  function render(pages) {
    root.style.setProperty("--gmt-row-count", pages[0].count);
    const backtrack = createElement("div");
    backtrack.classList.add("gmt-backtrack");
    backtrack.innerHTML = pages[0].backtrack.innerHTML;
    const column = createElement("div");
    column.classList.add("gmt-no-colum");
    const heading = createElement("div");
    heading.classList.add("gmt-no-heading");
    heading.textContent = "No.";
    column.append(heading);
    for (let index = 1; index <= pages[0].count; index++) {
      const number = createElement("div");
      number.textContent = index;
      column.append(number);
    }
    const bannersColumn = createElement("div");
    bannersColumn.classList.add("gmt-content-col");
    const bannerItems = createElement("div");
    bannerItems.classList.add("gmt-banners-col");
    bannerItems.append(...pages.map(makeBanner));
    bannersColumn.append(backtrack, bannerItems);
    root.replaceChildren(column, bannersColumn);
  }

  async function load(position) {
    root.setAttribute("aria-busy", "true");
    try {
      const events = position ? banners : getActiveEvents();
      if (!events.length) {
        const option = eventSelect.selectedOptions[0];
        const text = option.textContent.trim();
        events.push({id: option.value, name: text.slice(25).split(" - ")[0]});
      }
      const loaded = await Promise.all(events.map(event => fetchBanner(event, position, !position && event.id === eventSelect.value ? document : undefined)));
      render(loaded);
      banners = loaded;
      if (!root.isConnected)
        removeGodfatTable(root);
    } catch (error) {
      if (root.isConnected)
        root.dataset.error = error.message;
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
      if (!position || !["pick", "pos"].includes(name))
        url.searchParams.append(name, value);
    url.searchParams.set("event", id);
    if (position) {
      url.searchParams.set("pick", position);
      url.hash = "#N" + position.replace(/[RGX]/g, "");
    } else
      url.hash = "";
    let response = await fetch(url, {credentials: "same-origin"});
    if (position && response.redirected) {
      const target = new URL(response.url);
      target.searchParams.set("pick", position);
      response = await fetch(target, {credentials: "same-origin"});
    }
    if (response.ok)
      return new DOMParser().parseFromString(await response.text(), "text/html");
    throw new Error("HTTP " + response.status + ": " + url);
  }

  initialize();
})();