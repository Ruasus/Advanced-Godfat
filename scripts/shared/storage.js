(() => {
  const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let syncWrites = Promise.resolve(), localWrites = Promise.resolve();

  function encode(ids) {
    let bits = 0n;
    for (const id of ids)
      bits |= 1n << BigInt(id);
    if (!bits)
      return "";

    let value = "";
    for (; bits; bits /= 62n)
      value = DIGITS[Number(bits % 62n)] + value;
    return value.padStart(2, "0");
  }

  function decode(value) {
    const ids = new Set();
    if (!/^[0-9A-Za-z]+$/.test(value))
      return ids;

    let bits = [...value].reduce((sum, char) => sum * 62n + BigInt(DIGITS.indexOf(char)), 0n);
    for (let id = 0; bits; id++, bits >>= 1n)
      if (bits & 1n)
        ids.add(id);
    return ids;
  }

  function report(error) {
    console.error("Multi-Track:", error);
  }

  async function loadCats() {
    const values = await chrome.storage.sync.get(["owned", "maxed"]);
    return {
      owned: decode(values.owned ?? ""),
      maxed: decode(values.maxed ?? ""),
      hasOwned: values.owned !== undefined
    };
  }

  function saveCats(owned, maxed) {
    const data = {owned: encode(owned), maxed: encode([...maxed].filter(id => owned.has(id)))};
    syncWrites = syncWrites.then(() => chrome.storage.sync.set(data)).catch(report);
    return syncWrites;
  }

  async function loadBanners(key) {
    return (await chrome.storage.local.get(key))[key] ?? [];
  }

  function updateBanners(key, update) {
    localWrites = localWrites.then(async () => {
      await chrome.storage.local.set({[key]: update(await loadBanners(key))});
    }).catch(report);
    return localWrites;
  }

  globalThis.GMT ??= {};
  GMT.storage = {encode, decode, loadCats, saveCats, loadBanners, updateBanners, report};
})();
