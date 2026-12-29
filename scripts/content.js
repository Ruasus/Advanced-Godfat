(() => {
  const eventSelect = document.querySelector("#event_select");
  const sourceTable = document.querySelector(".table table");

  if (!eventSelect || !sourceTable)
    return;

  console.log(JSON.stringify({
    options: eventSelect.options.length,
    rows: sourceTable.rows.length
  }));
})();