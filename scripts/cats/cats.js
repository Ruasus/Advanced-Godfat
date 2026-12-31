(() => {
  const {storage, owned} = GMT;

  async function setupList(form) {
    let maxed = (await storage.loadCats()).maxed;
    chrome.storage.sync.onChanged.addListener(({maxed: change}) => {
      if (change)
        maxed = storage.decode(change.newValue ?? "");
    });

    form.addEventListener("formdata", ({formData}) => {
      const owned = storage.decode(formData.get("o") ?? "");
      for (const id of storage.decode(formData.get("c") ?? ""))
        owned.delete(id);
      for (const id of formData.getAll("t"))
        owned.add(Number(id));
      storage.saveCats(owned, maxed);
    });

    async function sync() {
      if (await owned.sync())
        location.reload();
    }
    window.addEventListener("pageshow", ({persisted}) => {
      if (persisted)
        sync().catch(storage.report);
    });
    await sync();
  }

  function makeToggle(text) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.disabled = true;
    label.append(input, ` ${text} `);
    return {label, input};
  }

  async function setupDetail(id, excludeTalentsInput) {
    const row = document.createElement("span");
    const ownedToggle = makeToggle("Owned");
    const maxedToggle = makeToggle("Maxxed");
    row.append(ownedToggle.label, " ", maxedToggle.label, " ");
    (excludeTalentsInput.closest("label") ?? excludeTalentsInput).before(row);

    let cats, refreshId = 0;
    async function refresh() {
      const request = ++refreshId;
      ownedToggle.input.disabled = maxedToggle.input.disabled = true;
      await owned.sync();
      if (request !== refreshId)
        return;
      const next = await storage.loadCats();
      if (request !== refreshId)
        return;
      cats = next;
      ownedToggle.input.checked = cats.owned.has(id);
      maxedToggle.input.checked = cats.maxed.has(id);
      ownedToggle.input.disabled = maxedToggle.input.disabled = false;
    }

    row.addEventListener("change", ({target}) => {
      if (target === maxedToggle.input && target.checked)
        ownedToggle.input.checked = true;
      if (!ownedToggle.input.checked)
        maxedToggle.input.checked = false;

      for (const [ids, input] of [[cats.owned, ownedToggle.input], [cats.maxed, maxedToggle.input]]) {
        if (input.checked)
          ids.add(id);
        else
          ids.delete(id);
      }
      storage.saveCats(cats.owned, cats.maxed);
    });

    chrome.storage.sync.onChanged.addListener(changes => {
      if (changes.owned || changes.maxed)
        refresh().catch(storage.report);
    });
    window.addEventListener("pageshow", ({persisted}) => {
      if (persisted)
        refresh().catch(storage.report);
    });
    await refresh();
  }

  const detail = location.pathname.match(/^\/cats\/(\d+)/);
  const excludeTalentsInput = document.querySelector('input[name="exclude_talents"]:not([type="hidden"])');
  const listForm = document.querySelector('input[name="c"]')?.form;
  if (detail && excludeTalentsInput)
    setupDetail(Number(detail[1]), excludeTalentsInput).catch(storage.report);
  else if (listForm)
    setupList(listForm).catch(storage.report);
})();
