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
    root.append(view);
    removeGodfatTable(root);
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

  async function fetchBanner(event) {
    const doc = await fetchEvent(event);
    const cells = new Map([...doc.querySelectorAll("td.position.cat[onclick]")].map(cell => [cell.getAttribute("onclick").split("'")[1], cell]));
    return {
      ...event, cells,
      scores: new Map([...doc.querySelectorAll("td.position.score[onclick]")].map(cell => [cell.getAttribute("onclick").split("'")[1], cell])),
      backtrack: [...doc.querySelectorAll("td[colspan=\"3\"]")].find(cell => cell.textContent.includes("Backtrack")),
      count: Number(doc.querySelector("#count_input").value),
      hasGuaranteed: Boolean(cells.get("1AG")?.querySelector("a[href*=\"/tracks\"]"))
    };
  }

  function makeCell(page, position, guaranteed) {
    const marker = guaranteed ? `${position}G` : position;
    const source = page.cells.get(marker);
    const cell = document.createElement("div");
    cell.dataset.role = "cell";
    cell.dataset.position = marker;
    cell.style.cssText = source.style.cssText;

    const score = page.scores.get(`${marker}X`);
    if (score) {
      const element = document.createElement("div");
      element.dataset.role = "score";
      element.dataset.position = `${marker}X`;
      element.innerHTML = score.innerHTML;
      cell.append(element);
    }

    const result = document.createElement("div");
    result.dataset.role = "cat";
    result.innerHTML = source.innerHTML;
    cell.append(result);

    const reroll = page.cells.get(guaranteed ? `${position}RG` : `${position}R`);
    if (reroll) {
      const element = document.createElement("div");
      element.dataset.role = "reroll";
      element.dataset.position = guaranteed ? `${position}RG` : `${position}R`;
      element.innerHTML = reroll.innerHTML;
      cell.append(element);
    }

    return cell;
  }

  async function load() {
    view.textContent = "Loading banners...";
    root.setAttribute("aria-busy", "true");
    try {
      banners = await Promise.all(getActiveEvents().map(fetchBanner));
      view.replaceChildren(...banners.map(makeBanner));
    } catch (error) {
      view.textContent = `Loading failed: ${error.message}`;
    } finally {
      root.setAttribute("aria-busy", "false");
    }
  }

  async function fetchEvent({id}) {
    const url = new URL(location.href);
    const data = new FormData(form);
    for (const name of data.keys())
      url.searchParams.delete(name);
    for (const [name, value] of data)
      url.searchParams.append(name, value);
    url.searchParams.set("event", id);
    url.hash = "";
    const response = await fetch(url, {credentials: "same-origin"});
    if (response.ok)
      return new DOMParser().parseFromString(await response.text(), "text/html");
    throw new Error(`HTTP ${response.status}: ${url}`);
  }

  initialize();
})();