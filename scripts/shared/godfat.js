(() => {
  const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

        /**
   * Decodes a compact base-62 bitset into category IDs.
   *
   * @param value the encoded bitset
   * @return the decoded category IDs
   */
  function decode(value) {
    const ids = new Set();
    let bits = [...value].reduce((sum, char) => sum * 62n + BigInt(DIGITS.indexOf(char)), 0n);
    for (let id = 0; bits; id++, bits >>= 1n)
      if (bits & 1n)
        ids.add(id);
    return ids;
  }

  globalThis.AG ??= {};
  AG.godfat = {setParam, encode, decode};
})();
