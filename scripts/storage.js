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

  globalThis.GMTStorage = {encode, decode, loadMaxed, saveMaxed};
})();
