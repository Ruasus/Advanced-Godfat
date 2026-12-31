(() => {
  const {store, godfat} = GMT;

  async function sync() {
    const url = new URL(location.href);
    const value = url.searchParams.get("o") ?? "";
    const cats = await store.loadCats();
    if (!cats.hasOwned) {
      if (value)
        await store.saveCats({owned: godfat.decode(value), maxed: cats.maxed});
      return false;
    }

    const owned = godfat.encode(cats.owned);
    if (owned === value)
      return false;

    godfat.setParam(url, "o", owned);
    history.replaceState(history.state, "", url);
    for (const input of document.querySelectorAll('input[name="o"]'))
      input.value = owned;
    return true;
  }

  globalThis.GMT ??= {};
  GMT.ownedUrl = {sync};
})();
