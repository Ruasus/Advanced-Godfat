(() => {
  async function fetchCats(url) {
    const response = await fetch(url);
    if (!response.ok)
      throw new Error(`HTTP ${response.status}: ${url}`);
    const doc = new DOMParser().parseFromString(await response.text(), "text/html");
    return {url: new URL(response.url), boxes: [...doc.querySelectorAll('input[name="t"]')]};
  }

  function findBox(boxes, id) {
    const box = boxes.find(({value}) => Number(value) === id);
    if (!box)
      throw new Error(`Cat ${id} is not on the Cats page`);
    return box;
  }

  function makeToggle(text) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.disabled = true;
    label.append(input, ` ${text} `);
    return {label, input};
  }

  async function fetchOwnedCats() {
    const params = new URLSearchParams(location.search);
    const owned = await GMTStorage.loadOwned();
    if (owned)
      params.set("o", owned);
    else if (owned === "")
      params.delete("o");
    return fetchCats(`/cats?${params}`);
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

    const {boxes} = await fetchOwnedCats();
    const maxed = await GMTStorage.loadMaxed();
    owned.input.checked = findBox(boxes, id).checked;
    maxxed.input.checked = owned.input.checked && maxed.has(id);

    async function setMaxed(value) {
      const ids = await GMTStorage.loadMaxed();
      if (value)
        ids.add(id);
      else
        ids.delete(id);
      await GMTStorage.saveMaxed(ids);
    }

    // godfat encodes "o" itself: submit its Cats form and take "o" from the redirect
    async function setOwned(value) {
      const current = await fetchOwnedCats();
      const box = findBox(current.boxes, id);
      box.checked = value;
      const result = await fetchCats(`/cats?${new URLSearchParams(new FormData(box.form))}`);
      await GMTStorage.saveOwned(result.url.searchParams.get("o") ?? "");
    }

    async function run(action) {
      owned.input.disabled = maxxed.input.disabled = true;
      try {
        await action();
      } catch (error) {
        console.error("Multi-Track:", error);
      }
      owned.input.disabled = maxxed.input.disabled = false;
    }

    // keep these checkboxes away from godfat's own form handlers
    row.addEventListener("change", event => {
      event.stopPropagation();
      const input = event.target;
      run(async () => {
        if (input === maxxed.input) {
          await setMaxed(input.checked);
          if (input.checked && !owned.input.checked) {
            owned.input.checked = true;
            await setOwned(true);
          }
        } else {
          if (!input.checked) {
            maxxed.input.checked = false;
            await setMaxed(false);
          }
          await setOwned(input.checked);
        }
      });
    });
    owned.input.disabled = maxxed.input.disabled = false;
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