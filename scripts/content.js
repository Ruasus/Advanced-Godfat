(() => {
  let eventSelect, form, root, view, banners = [];

  function removeGodfatTable(replacement) {
    const table = document.getElementById("N1A").closest("table");
    table.before(replacement);
    table.remove();
  }

  function initialize() {
    eventSelect = document.getElementById("event_select");
    form = eventSelect.form || document.querySelector('select[name="lang"]')?.form;
    root = document.createElement("section");
    view = document.createElement("div");
    view.className = "gmt-table";
    root.append(view);
    view.addEventListener("click", event => {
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
    const cell = document.createElement("div");
    cell.className = "gmt-item";
    cell.dataset.role = "cell";
    cell.dataset.position = marker;
    cell.style.cssText = (source || page.cells.get(position)).style.cssText;
    if (!source)
      return cell;
    const result = document.createElement("div");
    result.dataset.role = "cat";
    result.innerHTML = source.innerHTML;
    cell.append(result);
    const reroll = page.cells.get(rerollMarker);
    if (reroll) {
      const element = document.createElement("div");
      element.dataset.role = "reroll";
      element.dataset.position = rerollMarker;
      element.innerHTML = reroll.innerHTML;
      cell.append(element);
    }
    return cell;
  }

  function makeColumn(page, part, label, guaranteed) {
    const column = document.createElement("div");
    const heading = document.createElement("div");
    column.className = "gmt-banner-col";
    column.dataset.banner = page.id;
    heading.className = "gmt-item";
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
    banner.className = "gmt-banner";
    banner.dataset.banner = page.id;
    heading.className = "gmt-item";
    heading.textContent = page.name;
    heading.title = page.id;
    columns.className = "gmt-banner-cols";
    columns.append(makeColumn(page, "a", "A", false));
    if (page.hasGuaranteed)
      columns.append(makeColumn(page, "guaranteed-a", "[G] A", true));
    columns.append(makeColumn(page, "b", "B", false));
    if (page.hasGuaranteed)
      columns.append(makeColumn(page, "guaranteed-b", "[G] B", true));
    banner.append(heading, columns);
    return banner;
  }

  function render() {
    const backtrack = document.createElement("div");
    backtrack.className = "gmt-backtrack gmt-item";
    backtrack.innerHTML = banners[0].backtrack.innerHTML;
    backtrack.style.cssText = banners[0].backtrack.style.cssText;
    backtrack.style.gridColumn = `2 / span ${banners.length}`;
    backtrack.style.gridRow = "1";
    const column = document.createElement("div");
    column.className = "gmt-no-colum";
    column.style.gridColumn = "1";
    column.style.gridRow = "2";
    const heading = document.createElement("div");
    heading.className = "gmt-item";
    heading.textContent = "No.";
    column.append(heading);
    for (let index = 1; index <= banners[0].count; index++) {
      const number = document.createElement("div");
      number.className = "gmt-item";
      number.textContent = index;
      number.dataset.row = index;
      column.append(number);
    }
    view.style.gridTemplateColumns = `max-content repeat(${banners.length}, max-content)`;
    view.replaceChildren(backtrack, column, ...banners.map((page, index) => {
      const banner = makeBanner(page);
      banner.style.gridColumn = String(index + 2);
      banner.style.gridRow = "2";
      return banner;
    }));
  }

  async function load(position, picking = false) {
    view.textContent = "Loading banners...";
    root.setAttribute("aria-busy", "true");
    try {
      banners = await Promise.all((position ? banners : getActiveEvents()).map(event => fetchBanner(event, picking ? position : undefined)));
      render();
    } catch (error) {
      view.textContent = `Loading failed: ${error.message}`;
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
    } else {
      url.hash = "";
    }
    const response = await fetch(url, {credentials: "same-origin"});
    if (response.ok)
      return new DOMParser().parseFromString(await response.text(), "text/html");
    throw new Error(`HTTP ${response.status}: ${url}`);
  }

  initialize();
})();