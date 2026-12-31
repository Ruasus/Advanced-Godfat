(() => {
  const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let writes = Promise.resolve();

  // godfat's "o" format: a base62 bit set of cat ids, at least two digits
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

  // like godfat, anything that is not base62 is an empty set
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

  async function load() {
    const {owned = "", maxed = ""} = await chrome.storage.sync.get(["owned", "maxed"]);
    return {owned: decode(owned), maxed: decode(maxed)};
  }

  // every write goes through here: a cat that is not owned cannot stay Maxxed
  function save(owned, maxed) {
    const data = {owned: encode(owned), maxed: encode([...maxed].filter(id => owned.has(id)))};
    writes = writes.then(() => chrome.storage.sync.set(data)).catch(report);
    return writes;
  }

  // godfat's canonical redirect drops "pick" unless it is the last parameter
  function setParam(url, name, value) {
    const pick = name === "pick" ? null : url.searchParams.get("pick");
    url.searchParams.delete("pick");
    if (value)
      url.searchParams.set(name, value);
    else
      url.searchParams.delete(name);
    if (pick)
      url.searchParams.set("pick", pick);
  }

  // The stored list wins over the URL's "o"; the first "o" ever seen is adopted.
  // Returns whether the URL and godfat's form were changed.
  async function applyOwned() {
    const url = new URL(location.href);
    const o = url.searchParams.get("o") ?? "";
    const {owned, maxed = ""} = await chrome.storage.sync.get(["owned", "maxed"]);
    if (owned === undefined) {
      if (o)
        await save(decode(o), decode(maxed));
      return false;
    }
    if (owned === o)
      return false;

    setParam(url, "o", owned);
    history.replaceState(history.state, "", url);
    for (const input of document.querySelectorAll('input[name="o"]'))
      input.value = owned;
    return true;
  }

  globalThis.GMT = {decode, load, save, setParam, applyOwned, report};
})();