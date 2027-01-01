(() => {
  const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

    /**
   * Sets or removes a URL parameter while preserving the existing pick parameter.
   *
   * @param url the URL to update
   * @param name the parameter name
   * @param value the parameter value, or an empty value to remove the parameter
   */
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

    /**
   * Encodes category IDs as a compact base-62 bitset.
   *
   * @param ids the category IDs to encode
   * @return the encoded bitset
   */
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

    /**
   * Decodes a compact base-62 bitset into category IDs.
   *
   * @param value the encoded bitset
   * @return the decoded category IDs
   */
  function decode(value) {
    const ids = new Set();
    let bits = [...value.replace(/[^0-9a-zA-Z]/g, "")].reduce((sum, char) => sum * 62n + BigInt(DIGITS.indexOf(char)), 0n);
    for (let id = 0; bits; id++, bits >>= 1n)
      if (bits & 1n)
        ids.add(id);
    return ids;
  }

  globalThis.AG ??= {};
  AG.godfat = {setParam, encode, decode};
})();
