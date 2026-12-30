(() => {
  function makeToggle(text) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.disabled = true;
    label.append(input, ` ${text} `);
    return {label, input};
  }

  async function setupDetail(id) {
    const anchor = document.querySelector('input[name="exclude_talents"]:not([type="hidden"])');
    if (!anchor)
      return;

    const row = document.createElement("span");
    const owned = makeToggle("Owned");
    const maxxed = makeToggle("Maxxed");
    row.append(owned.label, " ", maxxed.label, " ");
    (anchor.closest("label") || anchor).before(row);

    // "o" is a base62 bit set of cat ids, so it can be built here without any request
    const stored = await GMTStorage.loadOwned();
    const ownedIds = GMTStorage.decode(stored ?? new URLSearchParams(location.search).get("o") ?? "");
    const maxedIds = await GMTStorage.loadMaxed();
    owned.input.checked = ownedIds.has(id);
    maxxed.input.checked = owned.input.checked && maxedIds.has(id);
    owned.input.disabled = maxxed.input.disabled = false;

    // keep these checkboxes away from godfat's own form handlers
    row.addEventListener("change", event => {
      event.stopPropagation();
      if (event.target === maxxed.input && maxxed.input.checked)
        owned.input.checked = true;
      if (!owned.input.checked)
        maxxed.input.checked = false;

      for (const [ids, input] of [[ownedIds, owned.input], [maxedIds, maxxed.input]]) {
        if (input.checked)
          ids.add(id);
        else
          ids.delete(id);
      }
      // written at once, so leaving the page right after the click loses nothing
      chrome.storage.sync.set({owned: GMTStorage.encode(ownedIds), maxed: GMTStorage.encode(maxedIds)})
        .catch(error => console.error("Multi-Track:", error));
    });
  }

  const detail = location.pathname.match(/^\/cats\/(\d+)/);
  if (detail) {
    setupDetail(Number(detail[1])).catch(error => console.error("Multi-Track:", error));
    return;
  }

  const ownedInputs = [...document.querySelectorAll('input[name="t"]')];
  if (!ownedInputs.length)
    return;

  let maxed;

  function save() {
    return GMTStorage.saveMaxed(maxed);
  }

  function onOwnedChange(event) {
    const input = event.target;
    if (input.name !== "t" || input.checked)
      return;

    if (!maxed.delete(Number(input.value)))
      return;

    event.stopImmediatePropagation();
    save().then(() => input.dispatchEvent(new Event("change", {bubbles: true})));
  }

  async function setup() {
    maxed = await GMTStorage.loadMaxed();

    for (const owned of ownedInputs) {
      const id = Number(owned.value);
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "gmt-maxed";
      checkbox.title = "Maxxed";
      checkbox.checked = maxed.has(id) && owned.checked;

      if (!owned.checked)
        maxed.delete(id);

      owned.after(checkbox);

      checkbox.addEventListener("change", async () => {
        if (checkbox.checked) {
          maxed.add(id);
          if (!owned.checked) {
            owned.checked = true;
            await save();
            owned.dispatchEvent(new Event("change", {bubbles: true}));
            return;
          }
        } else {
          maxed.delete(id);
        }
        await save();
      });
    }

    document.querySelector("form").addEventListener("change", onOwnedChange, true);
    await save();
  }

  setup();
})();