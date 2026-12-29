(() => {
  if (document.getElementById("godfat-multi-track"))
    return;

  const eventSelect = document.querySelector("#event_select");
  const sourceTable = document.querySelector("#N1A")?.closest(".table");

  if (!eventSelect || !sourceTable)
    return;

  const form = eventSelect.form || document.querySelector('select[name="lang"]')?.form;
  const root = document.createElement("section");
  const status = document.createElement("div");
  const view = document.createElement("div");
  let pages = [];
  let revision = 0;

  root.id = "godfat-multi-track";
  status.className = "mte-status";
  view.className = "mte-view";
  root.append(status, view);
  sourceTable.before(root);

  function getActiveEvents() {
    const today = new Date().toLocaleDateString("sv");

    return [...eventSelect.options].flatMap(({value, textContent}) => {
      textContent = textContent.trim();

      if (today < textContent.slice(0, 10) || today >= textContent.slice(13, 23))
        return [];

      return [{id: value, name: textContent.slice(25).split(" - ")[0]}];
    });
  }

  function applyFormState(url, excluded = new Set()) {
    for (const {name} of form.elements)
      if (!excluded.has(name))
        url.searchParams.delete(name);

    for (const [name, value] of new FormData(form))
      if (!excluded.has(name))
        url.searchParams.append(name, value);
  }

  async function fetchPage(event, position, picking = false) {
    const excluded = new Set(["seed", "last", "event", "pick", "pos"]);
    const source = position && !picking && (event.cells.get(position) || event.cells.get(position.replace("R", "")));
    const link = source?.querySelector('a[href*="/tracks"]');

    if (position && !picking && !link)
      throw new Error(`${event.id}: missing ${position} track link`);

    const url = new URL(picking ? event.url : position ? link.href : location.href);

    applyFormState(url, position ? excluded : undefined);
    url.searchParams.set("event", event.id);

    if (picking) {
      url.searchParams.delete("pick");
      url.searchParams.set("pick", position);
      url.hash = `#N${position.replace(/[RGX]/g, "")}`;
    } else {
      url.hash = "";
    }

    const response = await fetch(url, {credentials: "same-origin"});

    if (!response.ok)
      throw new Error(`HTTP ${response.status}: ${url}`);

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

    if (!count)
      throw new Error(`${event.id}: no track positions`);

    if (count !== alternateCount)
      throw new Error(`${event.id}: A/B track counts do not match (${count}/${alternateCount})`);

    return {...event, url: url.href, cells, scores, backtrack, count, hasGuaranteed: Boolean(cells.get("1AG")?.querySelector('a[href*="/tracks"]'))};
  }

  function makeCell(page, position, guaranteed) {
    const marker = guaranteed ? `${position}G` : position;
    const source = page.cells.get(marker);
    const cell = document.createElement("div");

    cell.className = "mte-cell";

    if (!source)
      return cell;

    cell.dataset.position = marker;
    cell.style.cssText = source.style.cssText;

    const score = page.scores.get(`${marker}X`);

    if (score) {
      const element = document.createElement("div");
      element.className = `${score.className} mte-score`;
      element.dataset.position = `${marker}X`;
      element.innerHTML = score.innerHTML;
      cell.append(element);
    }

    const result = document.createElement("div");
    result.className = "mte-result";
    result.innerHTML = source.innerHTML;
    cell.append(result);

    const reroll = page.cells.get(guaranteed ? `${position}RG` : `${position}R`);

    if (reroll) {
      const element = document.createElement("div");
      element.className = `${reroll.className} mte-reroll`;
      element.innerHTML = reroll.innerHTML;
      element.dataset.position = guaranteed ? `${position}RG` : `${position}R`;
      cell.append(element);
    }

    return cell;
  }

  function makeColumn(page, part, label, guaranteed) {
    const column = document.createElement("div");
    const heading = document.createElement("div");

    column.className = `mte-column mte-column-${part}`;
    column.dataset.banner = page.id;
    heading.className = "mte-column-heading";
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

    banner.className = "mte-banner";
    banner.dataset.banner = page.id;
    heading.className = "mte-banner-heading";
    heading.textContent = page.name;
    heading.title = page.id;
    columns.className = "mte-columns";
    columns.append(makeColumn(page, "a", "A", false));

    if (page.hasGuaranteed)
      columns.append(makeColumn(page, "guaranteed-a", "[G] A", true));

    columns.append(makeColumn(page, "b", "B", false));

    if (page.hasGuaranteed)
      columns.append(makeColumn(page, "guaranteed-b", "[G] B", true));

    banner.append(heading);

    if (page.backtrack) {
      const backtrack = document.createElement("div");
      backtrack.className = "mte-backtrack";
      backtrack.innerHTML = page.backtrack.innerHTML;
      banner.append(backtrack);
    }

    banner.append(columns);
    return banner;
  }

  function render() {
    const column = document.createElement("div");
    const heading = document.createElement("div");

    column.className = "mte-no-column";
    heading.className = "mte-shared-no";
    heading.textContent = "No.";
    column.append(heading);

    for (let index = 1; index <= pages[0].count; index++) {
      const number = document.createElement("div");
      number.className = "mte-no";
      number.textContent = index;
      number.dataset.row = index;
      column.append(number);
    }

    view.replaceChildren(column, ...pages.map(makeBanner));

    console.table([view, ...view.querySelectorAll(".mte-banner, .mte-columns, .mte-column")].map(element => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);

      return {
        element: element.className,
        x: Math.round(rect.x),
        width: Math.round(rect.width),
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
        flex: style.flex,
        minWidth: style.minWidth,
        maxWidth: style.maxWidth
      };
    }));
  }

  async function load(position, picking = false) {
    const currentRevision = ++revision;
    root.classList.add("mte-loading");
    root.setAttribute("aria-busy", "true");
    status.textContent = position
      ? `${picking ? "Picking" : "Updating"} ${position} across ${pages.length} banners...`
      : `Loading banners...`;

    try {
      const events = position ? pages : getActiveEvents();

      if (!events.length)
        throw new Error("No active events found");

      const loaded = await Promise.all(events.map(event => fetchPage(event, position, picking)));

      if (currentRevision !== revision)
        return;

      if (new Set(loaded.map(page => page.count)).size !== 1)
        throw new Error("Banner track counts do not match");

      pages = loaded;
      render();
      status.textContent = "";
      sourceTable.remove();
    } catch (error) {
      if (currentRevision !== revision)
        return;

      console.error(error);
      status.textContent = `${position ? picking ? "Picking" : "Update" : "Loading"} failed: ${error.message}`;
    } finally {
      if (currentRevision === revision) {
        root.classList.remove("mte-loading");
        root.setAttribute("aria-busy", "false");
      }
    }
  }

  view.addEventListener("click", event => {
    if (event.target.closest("a"))
      return;

    const score = event.target.closest(".mte-score");

    if (score) {
      event.preventDefault();
      event.stopPropagation();
      load(score.dataset.position, true);
      return;
    }

    const cell = event.target.closest(".mte-reroll, .mte-cell");

    if (!cell?.dataset.position || !cell.querySelector('a[href*="/tracks"]'))
      return;

    event.preventDefault();
    event.stopPropagation();
    load(cell.dataset.position);
  });

  load();
})();
