(() => {
  if (document.getElementById("godfat-multi-track")) {
    console.log("Godfat Multi-Track: already initialized");
    return;
  }

  const eventSelect = document.getElementById("event_select");
  const sourceTable = document.getElementById("N1A")?.closest("table");

  if (!eventSelect || !sourceTable) {
    console.log("[MTE] missing eventSelect or sourceTable", {eventSelect, sourceTable});
    return;
  }

  const form = eventSelect.form || document.querySelector('select[name="lang"]')?.form;
  const root = document.createElement("section");
  const status = document.createElement("div");
  const view = document.createElement("div");
  let pages = [];
  let revision = 0;

  root.id = "godfat-multi-track";
  root.append(status, view);
  sourceTable.before(root);

  function getActiveEvents() {
    const today = new Date().toLocaleDateString("sv");

    return [...eventSelect.options].flatMap(({value, textContent}) => {
      textContent = textContent.trim();

      if (today < textContent.slice(0, 10) || today >= textContent.slice(13, 23)) {
        console.log("[MTE] inactive event", {today, textContent});
        return [];
      }

      return [{id: value, name: textContent.slice(25).split(" - ")[0]}];
    });
  }

  function applyFormState(url, excluded = new Set()) {
    for (const {name} of form.elements)
      if (!excluded.has(name)) {
        console.log("[MTE] deleting form parameter", name);
        url.searchParams.delete(name);
      }

    for (const [name, value] of new FormData(form))
      if (!excluded.has(name)) {
        console.log("[MTE] appending form parameter", {name, value});
        url.searchParams.append(name, value);
      }
  }

  async function fetchPage(event, position, picking = false) {
    const excluded = new Set(["seed", "last", "event", "pick", "pos"]);
    const source = position && !picking && (event.cells.get(position) || event.cells.get(position.replace("R", "")));
    const link = source?.querySelector('a[href*="/tracks"]');

    if (position && !picking && !link) {
      console.log("[MTE] missing track link", {event: event.id, position, source});
      throw new Error(`${event.id}: missing ${position} track link`);
    }

    const url = new URL(picking ? event.url : position ? link.href : location.href);

    applyFormState(url, position ? excluded : undefined);
    url.searchParams.set("event", event.id);

    if (picking) {
      console.log("[MTE] building pick URL", {event: event.id, position});
      url.searchParams.delete("pick");
      url.searchParams.set("pick", position);
      url.hash = `#N${position.replace(/[RGX]/g, "")}`;
    } else {
      url.hash = "";
    }

    const response = await fetch(url, {credentials: "same-origin"});

    if (!response.ok) {
      console.log("[MTE] fetch response not OK", {status: response.status, url: url.href});
      throw new Error(`HTTP ${response.status}: ${url}`);
    }

    const doc = new DOMParser().parseFromString(await response.text(), "text/html");
    const cells = new Map([...doc.querySelectorAll("td.position.cat[onclick]")]
      .map(cell => [cell.getAttribute("onclick").split("'")[1], cell]));
    const scores = new Map([...doc.querySelectorAll("td.position.score[onclick]")]
      .map(cell => [cell.getAttribute("onclick").split("'")[1], cell]));
    const backtrack = [...doc.querySelectorAll('td[colspan="3"]')]
      .find(cell => cell.textContent.includes("Backtrack"));

    let count = 0;
    let alternateCount = 0;

    while (cells.has(`${count + 1}A`))
      count++;

    while (cells.has(`${alternateCount + 1}B`))
      alternateCount++;

    if (!count) {
      console.log("[MTE] no track positions", event.id);
      throw new Error(`${event.id}: no track positions`);
    }

    if (count !== alternateCount) {
      console.log("[MTE] A/B track count mismatch", {event: event.id, count, alternateCount});
      throw new Error(`${event.id}: A/B track counts do not match (${count}/${alternateCount})`);
    }

    return {...event, url: url.href, cells, scores, backtrack, count, hasGuaranteed: Boolean(cells.get("1AG")?.querySelector('a[href*="/tracks"]'))};
  }

  function makeCell(page, position, guaranteed) {
    const marker = guaranteed ? `${position}G` : position;
    const source = page.cells.get(marker);
    const cell = document.createElement("div");


    if (!source) {
      console.log("[MTE] source cell missing", {event: page.id, position: marker});
      return cell;
    }

    cell.dataset.position = marker;
    cell.style.cssText = source.style.cssText;

    const score = page.scores.get(`${marker}X`);

    if (score) {
      console.log("[MTE] score cell found", {event: page.id, position: marker});
      const element = document.createElement("div");
      element.dataset.position = `${marker}X`;
      element.innerHTML = score.innerHTML;
      cell.append(element);
    }

    const result = document.createElement("div");
    result.innerHTML = source.innerHTML;
    cell.append(result);

    const reroll = page.cells.get(guaranteed ? `${position}RG` : `${position}R`);

    if (reroll) {
      console.log("[MTE] reroll cell found", {event: page.id, position: marker});
      const element = document.createElement("div");
      element.innerHTML = reroll.innerHTML;
      element.dataset.position = guaranteed ? `${position}RG` : `${position}R`;
      cell.append(element);
    }

    return cell;
  }

  function makeColumn(page, part, label, guaranteed) {
    const column = document.createElement("div");
    const heading = document.createElement("div");

    column.dataset.banner = page.id;
    heading.textContent = label;
    column.append(heading);

    for (let index = 1; index <= page.count; index++)
      column.append(makeCell(page, `${index}${part.endsWith("b") ? "B" : "A"}`, guaranteed));

    return column;
  }

  function makeBanner(page) {
    const banner = document.createElement("div");
    const heading = document.createElement("div");
    const columns = document.createElement("div");

    banner.dataset.banner = page.id;
    heading.textContent = page.name;
    heading.title = page.id;
    columns.append(makeColumn(page, "a", "A", false));

    if (page.hasGuaranteed) {
      console.log("[MTE] rendering guaranteed A", page.id);
      columns.append(makeColumn(page, "guaranteed-a", "[G] A", true));
    }

    columns.append(makeColumn(page, "b", "B", false));

    if (page.hasGuaranteed) {
      console.log("[MTE] rendering guaranteed B", page.id);
      columns.append(makeColumn(page, "guaranteed-b", "[G] B", true));
    }

    banner.append(heading);

    if (page.backtrack) {
      console.log("[MTE] rendering backtrack", page.id);
      const backtrack = document.createElement("div");
      backtrack.innerHTML = page.backtrack.innerHTML;
      banner.append(backtrack);
    }

    banner.append(columns);
    return banner;
  }

  function render() {
    const column = document.createElement("div");
    const heading = document.createElement("div");

    heading.textContent = "No.";
    column.append(heading);

    for (let index = 1; index <= pages[0].count; index++) {
      const number = document.createElement("div");
      number.textContent = index;
      number.dataset.row = index;
      column.append(number);
    }

    view.replaceChildren(column, ...pages.map(makeBanner));
  }

  async function load(position, picking = false) {
    const currentRevision = ++revision;
    root.setAttribute("aria-busy", "true");
    status.textContent = position
      ? `${picking ? "Picking" : "Updating"} ${position} across ${pages.length} banners...`
      : `Loading banners...`;

    try {
      const events = position ? pages : getActiveEvents();

      if (!events.length) {
        console.log("[MTE] no active events");
        throw new Error("No active events found");
      }

      const loaded = await Promise.all(events.map(event => fetchPage(event, position, picking)));

      if (currentRevision !== revision) {
        console.log("[MTE] ignoring stale load", {currentRevision, revision});
        return;
      }

      if (new Set(loaded.map(page => page.count)).size !== 1) {
        console.log("[MTE] banner track count mismatch", loaded.map(page => ({id: page.id, count: page.count})));
        throw new Error("Banner track counts do not match");
      }

      pages = loaded;
      render();
      status.textContent = "";
      sourceTable.remove();
    } catch (error) {
      if (currentRevision !== revision) {
        console.log("[MTE] ignoring stale failed load", {currentRevision, revision});
        return;
      }

      console.error(error);
      status.textContent = `${position ? picking ? "Picking" : "Update" : "Loading"} failed: ${error.message}`;
    } finally {
      if (currentRevision === revision) {
        console.log("[MTE] finishing current load", {currentRevision, revision});
        root.setAttribute("aria-busy", "false");
      }
    }
  }

  view.addEventListener("click", event => {
    if (event.target.closest("a")) {
      console.log("[MTE] click ignored: anchor", event.target);
      return;
    }

    const target = event.target.closest("[data-position]");
    const position = target?.dataset.position;

    if (!position) {
      console.log("[MTE] click ignored: no data-position", event.target);
      return;
    }

    if (position.endsWith("X")) {
      console.log("[MTE] score clicked", {position, target});
      event.preventDefault();
      event.stopPropagation();
      load(position, true);
      return;
    }

    const cell = position.endsWith("R") || position.endsWith("RG")
      ? target.parentElement
      : target;

    if (!cell.querySelector('a[href*="/tracks"]')) {
      console.log("[MTE] click ignored: no track link", {position, cell});
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    load(position.endsWith("R") || position.endsWith("RG") ? position : cell.dataset.position);
  });

  load();
})();
