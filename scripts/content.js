(() => {
  let eventSelect, form, root, status, view;

  function removeGodfatTable(replacement) {
    const table = document.getElementById("N1A").closest("table");
    table.before(replacement);
    table.remove();
  }

  function initialize() {
    eventSelect = document.getElementById("event_select");
    form = eventSelect.form || document.querySelector('select[name="lang"]')?.form;
    root = document.createElement("section");
    status = document.createElement("div");
    view = document.createElement("div");
    root.append(status, view);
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

    return {...event, cells, scores, backtrack, count, hasGuaranteed: Boolean(cells.get("1AG")?.querySelector('a[href*="/tracks"]'))};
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