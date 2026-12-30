(() => {
  const digits = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

  function encode(ids) {
    let bits = 0n;
    for (const id of ids)
      bits |= 1n << BigInt(id);

    if (!bits)
      return "";

    let value = "";
    do {
      value = digits[Number(bits % 62n)] + value;
      bits /= 62n;
    } while (bits);

    return value.length === 1 ? "0" + value : value;
  }

  function decode(value) {
    let bits = 0n;
    for (const char of value) {
      const digit = digits.indexOf(char);
      if (digit < 0)
        throw new RangeError("Invalid Maxxed data");
      bits = bits * 62n + BigInt(digit);
    }

    const ids = new Set();
    for (let id = 0; bits; id++, bits >>= 1n) {
      if (bits & 1n)
        ids.add(id);
    }
    return ids;
  }

  async function loadMaxed() {
    const {maxed = ""} = await chrome.storage.sync.get("maxed");
    return decode(maxed);
  }

  function saveMaxed(ids) {
    return chrome.storage.sync.set({maxed: encode(ids)});
  }

  // "o" is godfat's own string; keep the latest one so old history entries catch up
  function saveOwned(o) {
    return chrome.storage.sync.set({owned: o});
  }

  async function loadOwned() {
    return (await chrome.storage.sync.get("owned")).owned;
  }

  const onCatsList = /^\/cats\/?$/.test(location.pathname);
  const changedFlag = "gmt-owned-changed";

  // put the stored "o" into the URL and godfat's form without reloading
  async function applyOwned() {
    const owned = await loadOwned();
    const url = new URL(location.href);
    if (owned === undefined || owned === (url.searchParams.get("o") ?? ""))
      return false;

    if (owned)
      url.searchParams.set("o", owned);
    else
      url.searchParams.delete("o");
    history.replaceState(history.state, "", url);
    for (const input of document.querySelectorAll('input[name="o"]'))
      input.value = owned;
    return true;
  }

  async function syncOwned() {
    const url = new URL(location.href);
    const o = url.searchParams.get("o") ?? "";
    const {owned} = await chrome.storage.sync.get("owned");
    const changedHere = onCatsList && sessionStorage.getItem(changedFlag);
    if (changedHere || owned === undefined) {
      sessionStorage.removeItem(changedFlag);
      if (changedHere || o)
        await saveOwned(o);
      return;
    }
    // only the Cats list needs a reload; tracks updates in place, detail reads storage
    if (owned === o || !onCatsList)
      return;

    if (owned)
      url.searchParams.set("o", owned);
    else
      url.searchParams.delete("o");

    // never reload the same target twice in a row, in case godfat rewrites "o"
    const [last, time] = (sessionStorage.getItem("gmt-owned-sync") ?? "").split(" ");
    if (last === url.href && Date.now() - time < 5000)
      return;
    sessionStorage.setItem("gmt-owned-sync", `${url.href} ${Date.now()}`);
    location.replace(url);
  }

  if (onCatsList) {
    // ticks made with godfat's own controls on the Cats list are the new truth
    const mark = () => sessionStorage.setItem(changedFlag, "1");
    document.addEventListener("change", event => {
      if (event.target.name === "t")
        mark();
    }, true);
    document.addEventListener("submit", mark, true);
  }

  window.addEventListener("pageshow", event => {
    if (event.persisted)
      syncOwned();
  });
  syncOwned();

  globalThis.GMTStorage = {encode, decode, loadMaxed, saveMaxed, loadOwned, saveOwned, applyOwned};
})();