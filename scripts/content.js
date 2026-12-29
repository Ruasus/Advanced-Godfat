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
    if (!response.ok)
      throw new Error(`HTTP ${response.status}: ${url}`);
    return new DOMParser().parseFromString(await response.text(), "text/html");
  }

  initialize();
})();