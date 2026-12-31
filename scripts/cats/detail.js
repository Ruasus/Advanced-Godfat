(() => {
  const {store, ownedUrl} = GMT;

  function makeToggle(text) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.disabled = true;
    label.append(input, " " + text + " ");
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
      await ownedUrl.sync();
      if (request !== refreshId)
        return;
      const next = await store.loadCats();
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
      store.saveCats({owned: cats.owned, maxed: cats.maxed});
    });

    store.onCatsChanged(() => refresh().catch(store.report));
    window.addEventListener("pageshow", ({persisted}) => {
      if (persisted)
        refresh().catch(store.report);
    });
    await refresh();
  }

  const detail = location.pathname.match(/^\/cats\/(\d+)/);
  const excludeTalentsInput = document.querySelector('input[name="exclude_talents"]:not([type="hidden"])');
  if (detail && excludeTalentsInput)
    setupDetail(Number(detail[1]), excludeTalentsInput).catch(store.report);
})();
