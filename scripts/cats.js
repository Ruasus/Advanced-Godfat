(() => {
  const {decode, load, save, applyOwned, report} = GMT;

  // godfat's Cats list: its buttons and selects all submit the ticks with this form
  async function setupList(form) {
    let maxed = decode((await chrome.storage.sync.get("maxed")).maxed ?? "");
    chrome.storage.sync.onChanged.addListener(({maxed: change}) => {
      if (change)
        maxed = decode(change.newValue ?? "");
    });

    // "formdata" also fires for godfat's form.submit(); same formula as godfat: o - c + t
    form.addEventListener("formdata", ({formData}) => {
      const owned = decode(formData.get("o") ?? "");
      for (const id of decode(formData.get("c") ?? ""))
        owned.delete(id);
      for (const id of formData.getAll("t"))
        owned.add(Number(id));
      save(owned, maxed);
    });

    // the ticks on screen come from "o", so a new "o" needs godfat to render again
    async function sync() {
      if (await applyOwned())
        location.reload();
    }
    window.addEventListener("pageshow", ({persisted}) => {
      if (persisted)
        sync().catch(report);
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

  async function setupDetail(id, anchor) {
    const row = document.createElement("span");
    const owned = makeToggle("Owned");
    const maxxed = makeToggle("Maxxed");
    row.append(owned.label, " ", maxxed.label, " ");
    (anchor.closest("label") ?? anchor).before(row);

    let sets, refreshId = 0;
    async function refresh() {
      const request = ++refreshId;
      owned.input.disabled = maxxed.input.disabled = true;
      await applyOwned();
      if (request !== refreshId)
        return;
      const next = await load();
      if (request !== refreshId)
        return;
      sets = next;
      owned.input.checked = sets.owned.has(id);
      maxxed.input.checked = sets.maxed.has(id);
      owned.input.disabled = maxxed.input.disabled = false;
    }

    row.addEventListener("change", ({target}) => {
      if (target === maxxed.input && target.checked)
        owned.input.checked = true;
      if (!owned.input.checked)
        maxxed.input.checked = false;

      for (const [ids, input] of [[sets.owned, owned.input], [sets.maxed, maxxed.input]]) {
        if (input.checked)
          ids.add(id);
        else
          ids.delete(id);
      }
      // written at once, so leaving the page right after the click loses nothing
      save(sets.owned, sets.maxed);
    });

    chrome.storage.sync.onChanged.addListener(changes => {
      if (changes.owned || changes.maxed)
        refresh().catch(report);
    });
    window.addEventListener("pageshow", ({persisted}) => {
      if (persisted)
        refresh().catch(report);
    });
    await refresh();
  }

  const detail = location.pathname.match(/^\/cats\/(\d+)/);
  const anchor = document.querySelector('input[name="exclude_talents"]:not([type="hidden"])');
  // only the Cats list has "c", the ids it shows
  const listForm = document.querySelector('input[name="c"]')?.form;
  if (detail && anchor)
    setupDetail(Number(detail[1]), anchor).catch(report);
  else if (listForm)
    setupList(listForm).catch(report);
})();