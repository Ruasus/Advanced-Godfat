(() => {
  const {storage, godfat} = GMT;

  async function sync() {
    const url = new URL(location.href);
    const value = url.searchParams.get("o") ?? "";
    const cats = await storage.loadCats();
    if (!cats.hasOwned) {
      if (value)
        await storage.saveCats(storage.decode(value), cats.maxed);
      return false;
    }

    const owned = storage.encode(cats.owned);
    if (owned === value)
      return false;

    godfat.setParam(url, "o", owned);
    history.replaceState(history.state, "", url);
    for (const input of document.querySelectorAll('input[name="o"]'))
      input.value = owned;
    return true;
  }

  globalThis.GMT ??= {};
  GMT.owned = {sync};
})();
