(() => {
  function encode(ids) {
    let bits = 0n;
    for (const id of ids)
      bits |= 1n << BigInt(id);

    if (!bits)
      return "";

    let value = "";
    do {
      value = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"[Number(bits % 62n)] + value;
      bits /= 62n;
    } while (bits);

    return value.length === 1 ? "0" + value : value;
  }

  function decode(value) {
    let bits = 0n;
    for (const char of value) {
      const digit = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ".indexOf(char);
      if (digit < 0)
        throw new RangeError("Invalid Maxxed data");
      bits = bits * 62n + BigInt(digit);
    }

    const ids = new Set();
    for (let id = 0; bits; id++, bits >>= 1n)
      if (bits & 1n)
        ids.add(id);
    return ids;
  }

  async function loadMaxed() {
    return decode((await chrome.storage.sync.get("maxed")).maxed ?? "");
  }

  async function loadOwned() {
    return (await chrome.storage.sync.get("owned")).owned;
  }

  function setO(url, o) {
    if (o)
      url.searchParams.set("o", o);
    else
      url.searchParams.delete("o");
  }

  // put the stored "o" into the URL and godfat's form without reloading
  async function applyOwned() {
    const owned = await loadOwned();
    const url = new URL(location.href);
    if (owned === undefined || owned === (url.searchParams.get("o") ?? ""))
      return false;

    setO(url, owned);
    history.replaceState(history.state, "", url);
    for (const input of document.querySelectorAll('input[name="o"]'))
      input.value = owned;
    return true;
  }

  async function syncOwned() {
    const url = new URL(location.href);
    const o = url.searchParams.get("o") ?? "";
    const owned = await loadOwned();
    const changedHere = /^\/cats\/?$/.test(location.pathname) && sessionStorage.getItem("gmt-owned-changed");
    if (changedHere || owned === undefined) {
      sessionStorage.removeItem("gmt-owned-changed");
      if (changedHere || o) {
        // a cat that is no longer owned cannot stay Maxxed
        const ownedIds = decode(o);
        const maxed = [...await loadMaxed()].filter(id => ownedIds.has(id));
        await chrome.storage.sync.set({owned: o, maxed: encode(maxed)});
      }
      return;
    }
    // only the Cats list needs a reload; tracks updates in place, detail reads storage
    if (owned === o || !/^\/cats\/?$/.test(location.pathname))
      return;

    setO(url, owned);

    // never reload the same target twice in a row, in case godfat rewrites "o"
    const sync = (sessionStorage.getItem("gmt-owned-sync") ?? "").split(" ");
    if (sync[0] === url.href && Date.now() - sync[1] < 5000)
      return;
    sessionStorage.setItem("gmt-owned-sync", `${url.href} ${Date.now()}`);
    location.replace(url);
  }

  if (/^\/cats\/?$/.test(location.pathname)) {
    // ticks made with godfat's own controls on the Cats list are the new truth
    const mark = () => sessionStorage.setItem("gmt-owned-changed", "1");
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

  globalThis.GMTStorage = {encode, decode, loadMaxed, loadOwned, applyOwned};
})();