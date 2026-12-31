(() => {
  const {godfat} = GMT;
  let syncWrites = Promise.resolve(), localWrites = Promise.resolve();

  function report(error) {
    console.error("Multi-Track:", error);
  }

  async function loadCats() {
    const values = await chrome.storage.sync.get(["owned", "maxed"]);
    return {
      owned: godfat.decode(values.owned ?? ""),
      maxed: godfat.decode(values.maxed ?? ""),
      hasOwned: values.owned !== undefined
    };
  }

  function saveCats({owned, maxed}) {
    const data = {
      owned: godfat.encode(owned),
      maxed: godfat.encode([...maxed].filter(id => owned.has(id)))
    };
    syncWrites = syncWrites.then(() => chrome.storage.sync.set(data)).catch(report);
    return syncWrites;
  }

  async function loadBanners(lang) {
    const key = "events:" + lang;
    return (await chrome.storage.local.get(key))[key] ?? [];
  }

  function updateBanners(lang, update) {
    localWrites = localWrites.then(async () => {
      const key = "events:" + lang;
      await chrome.storage.local.set({[key]: update(await loadBanners(lang))});
    }).catch(report);
    return localWrites;
  }

  function addBanner(lang, banner) {
    return updateBanners(lang, banners => banners.some(({id}) => id === banner.id) ? banners : [...banners, banner]);
  }

  function removeBanner(lang, id) {
    return updateBanners(lang, banners => banners.filter(banner => banner.id !== id));
  }

  function onCatsChanged(callback) {
    const listener = (changes, area) => {
      if (area === "sync" && (changes.owned || changes.maxed))
        callback(changes);
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }

  function onBannersChanged(lang, callback) {
    const key = "events:" + lang;
    const listener = (changes, area) => {
      if (area === "local" && changes[key])
        callback(changes[key]);
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }

  globalThis.GMT ??= {};
  GMT.store = {loadCats, saveCats, onCatsChanged, loadBanners, addBanner, removeBanner, onBannersChanged, report};
})();
