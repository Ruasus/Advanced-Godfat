(() => {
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

  globalThis.GMT ??= {};
  GMT.godfat = {setParam};
})();
