(() => {
  function report(error) {
    console.error("Multi-Track:", error);
  }

  function parseHash(hash) {
    const params = new Map();
    let anchor = "";
    for (const part of hash.slice(1).split("&")) {
      const [name, value] = part.split("=");
      if (value !== undefined)
        params.set(name, value);
      else if (name)
        anchor = name;
    }
    return {anchor, c: params.get("c") ?? "", b: params.get("b") ?? ""};
  }

  function formatHash({anchor, c, b}) {
    return [anchor, c && "c=" + c, b && "b=" + b].filter(Boolean).join("&");
  }

  function getOwned() {
    return new URL(location.href).searchParams.get("o") ?? "";
  }

  function replace(url, redraw) {
    history.replaceState(history.state, "", url);
    notify(redraw);
  }

  function notify(redraw = true) {
    carryForms();
    if (!redraw)
      return;
    for (const callback of listeners)
      callback();
  }

  function saveHash(changes, redraw) {
    const url = new URL(location.href);
    url.hash = formatHash({...parseHash(url.hash), ...changes});
    replace(url, redraw);
  }

  function loadCats() {
    return {
      owned: godfat.decode(getOwned()),
      capped: godfat.decode(parseHash(location.hash).c)
    };
  }

  function saveCapped(owned, capped, redraw) {
    saveHash({c: godfat.encode([...capped].filter(id => owned.has(id)))}, redraw);
  }

  function saveCats({owned, capped}, redraw) {
    const url = new URL(location.href);
    const value = godfat.encode(owned);
    godfat.setParam(url, "o", value);
    history.replaceState(history.state, "", url);
    for (const input of document.querySelectorAll('input[name="o"]'))
      input.value = value;
    saveCapped(owned, capped, redraw);
  }

  function tracksUrl({owned, capped}) {
    const url = new URL(location.href);
    url.pathname = "/tracks";
    godfat.setParam(url, "o", godfat.encode(owned));
    url.hash = formatHash({...parseHash(url.hash), c: godfat.encode([...capped].filter(id => owned.has(id)))});
    return url.href;
  }

  function gachaId(eventId) {
    return Number(eventId.split("_").pop());
  }

  function loadBannerIds() {
    return godfat.decode(parseHash(location.hash).b);
  }

  function saveBannerIds(ids) {
    saveHash({b: godfat.encode(ids)});
  }

  function addBanner(eventId) {
    saveBannerIds(loadBannerIds().add(gachaId(eventId)));
  }

  function removeBanner(eventId) {
    const ids = loadBannerIds();
    ids.delete(gachaId(eventId));
    saveBannerIds(ids);
  }

  function onChanged(callback) {
    listeners.push(callback);
  }

  function carry(target) {
    const url = new URL(target, location.href);
    const {c, b} = parseHash(location.hash);
    url.hash = formatHash({anchor: parseHash(url.hash).anchor, c, b});
    if ((url.searchParams.get("o") ?? "") === servedOwned && getOwned() !== servedOwned)
      godfat.setParam(url, "o", getOwned());
    return url.href;
  }

  function carryForms() {
    for (const form of document.forms)
      if (form.method === "get")
        form.action = carry(form.getAttribute("action") || location.pathname);
  }

  function carryLink({target}) {
    const link = target.closest?.("a[href]");
    if (link && link.origin === location.origin && link.getAttribute("href") !== "#")
      link.href = carry(link.href);
  }

  function keepHash({target}) {
    if (target.id === "event_select" && ["next_page", "prev_page"].includes(target.value))
      sessionStorage.setItem(HASH_KEY, location.hash);
  }

  function restoreHash() {
    const saved = sessionStorage.getItem(HASH_KEY);
    if (saved === null)
      return;
    sessionStorage.removeItem(HASH_KEY);
    const url = new URL(location.href);
    const now = parseHash(url.hash);
    const old = parseHash(saved);
    url.hash = formatHash({anchor: now.anchor, c: now.c || old.c, b: now.b || old.b});
    history.replaceState(history.state, "", url);
  }

  const {godfat} = AG;
  const HASH_KEY = "ag-hash";
  restoreHash();
  const listeners = [];
  const servedOwned = getOwned();
  for (const type of ["pointerdown", "click"])
    document.addEventListener(type, carryLink, true);
  document.addEventListener("change", keepHash, true);
  for (const type of ["change", "submit"])
    document.addEventListener(type, carryForms, true);
  carryForms();
  window.addEventListener("hashchange", () => {
    notify();
  });
  globalThis.AG ??= {};
  AG.store = {loadCats, saveCats, saveCapped, tracksUrl, gachaId, loadBannerIds, addBanner, removeBanner, onChanged, report};
})();
