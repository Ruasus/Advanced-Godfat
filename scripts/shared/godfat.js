(() => {
  const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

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

  globalThis.GMT ??= {};
  GMT.godfat = {setParam, encode, decode};
})();
