(async () => {
  const today = new Date().toLocaleDateString("sv");
  const eventSelect = document.querySelector("#event_select");
  const events = [...eventSelect.options].flatMap(({value, textContent}) => {
    textContent = textContent.trim();
    if (today < textContent.slice(0, 10) || today >= textContent.slice(13, 23))
      return [];
    return [{id: value, name: textContent.slice(25).split(" - ")[0]}];
  });

  const baseUrl = new URL(location.href);
  for (const {name} of eventSelect.form.elements)
    baseUrl.searchParams.delete(name);
  for (const [name, value] of new FormData(eventSelect.form))
    baseUrl.searchParams.append(name, value);

  const pages = await Promise.all(events.map(async event => {
    const url = new URL(baseUrl);
    url.searchParams.set(eventSelect.name, event.id);

    const response = await fetch(url, {credentials: "same-origin"});
    if (!response.ok)
      throw new Error(`HTTP ${response.status}: ${url}`);

    const doc = new DOMParser().parseFromString(await response.text(), "text/html");
    return {...event, doc};
  }));

  // Temporary log
  for (const {id, name, doc} of pages)
    console.log(id, name, doc.querySelector("#event_select").value, doc.querySelectorAll("td.position.cat[onclick]").length);
})();