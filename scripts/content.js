(() => {
  const hits = {noEventSelect: 0, inactive: 0, active: 0, bracket: 0, noDash: 0};
  const eventSelect = document.querySelector("#event_select");

  if (!eventSelect) {
    hits.noEventSelect++;
    console.log(JSON.stringify({hits}));
    return;
  }

  const today = new Date().toLocaleDateString("sv"); // YYYY-MM-DD

  // "2026-12-28 ~ 2027-01-01: Tên - mô tả"
  const events = [...eventSelect.options].flatMap(({value, textContent}) => {
    const text = textContent.trim();
    const start = text.slice(0, 10);
    const end = text.slice(13, 23);

    if (today < start || today >= end) {
      hits.inactive++;
      return [];
    }

    hits.active++;

    if (!text.includes(" - "))
      hits.noDash++;

    let name = text.slice(25).split(" - ")[0];
    if (name.startsWith("[")) {
      hits.bracket++;
      name = name.slice(name.indexOf("] ") + 2);
    }

    return [{id: value, name}];
  });

  console.log(JSON.stringify({hits, events}));
})();