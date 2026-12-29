(() => {
  let eventSelect, form, root, status, view, insertionPoint;

  function removeGodfatTable() {
    const table = document.getElementById("N1A").closest("table");
    insertionPoint = document.createComment("");
    table.before(insertionPoint);
    table.remove();
  }

  function initialize() {
    eventSelect = document.getElementById("event_select");
    removeGodfatTable();
    form = eventSelect.form || document.querySelector('select[name="lang"]')?.form;
    root = document.createElement("section");
    status = document.createElement("div");
    view = document.createElement("div");
    root.append(status, view);
    insertionPoint.replaceWith(root);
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

  initialize();
})();