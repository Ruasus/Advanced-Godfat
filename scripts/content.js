(() => {
  let eventSelect, form, root, status, view;

  function removeGodfatTable() {
    const sourceTable = document.getElementById("N1A").closest("table");
    const parent = sourceTable.parentElement;
    const next = sourceTable.nextSibling;
    sourceTable.remove();
    return {parent, next};
  }

  function initialize() {
    eventSelect = document.getElementById("event_select");
    const {parent, next} = removeGodfatTable();
    form = eventSelect.form || document.querySelector('select[name="lang"]')?.form;
    root = document.createElement("section");
    status = document.createElement("div");
    view = document.createElement("div");
    root.append(status, view);
    parent.insertBefore(root, next);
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