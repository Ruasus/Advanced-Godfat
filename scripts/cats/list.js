(() => {
  const {store, godfat, ownedUrl} = GMT;

  async function setupList(form) {
    let maxed = (await store.loadCats()).maxed;
    store.onCatsChanged(changes => {
      if (changes.maxed)
        maxed = godfat.decode(changes.maxed.newValue ?? "");
    });

    form.addEventListener("formdata", ({formData}) => {
      const nextOwned = godfat.decode(formData.get("o") ?? "");
      for (const id of godfat.decode(formData.get("c") ?? ""))
        nextOwned.delete(id);
      for (const id of formData.getAll("t"))
        nextOwned.add(Number(id));
      store.saveCats({owned: nextOwned, maxed});
    });

    async function sync() {
      if (await ownedUrl.sync())
        location.reload();
    }
    window.addEventListener("pageshow", ({persisted}) => {
      if (persisted)
        sync().catch(store.report);
    });
    await sync();
  }

  const detail = location.pathname.match(/^\/cats\/(\d+)/);
  const excludeTalentsInput = document.querySelector('input[name="exclude_talents"]:not([type="hidden"])');
  const listForm = document.querySelector('input[name="c"]')?.form;
  if (!(detail && excludeTalentsInput) && listForm)
    setupList(listForm).catch(store.report);
})();
