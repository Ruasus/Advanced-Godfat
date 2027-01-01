(() => {
  const {godfat} = AG;
  const HASH_KEY = "ag-hash";
  const listeners = [];

  function report(error) {
    console.error("Advanced Godfat:", error);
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

  function replace(url) {
    history.replaceState(history.state, "", url);
    notify();
  }

  function notify() {
    carryForms();
    for (const callback of listeners)
      callback();
  }

  function saveHash(changes) {
    const url = new URL(location.href);
    url.hash = formatHash({...parseHash(url.hash), ...changes});
    replace(url);
  }

  function loadCats() {
    return {
      owned: godfat.decode(getOwned()),
      capped: godfat.decode(parseHash(location.hash).c)
    };
  }

  function encodeCapped(owned, capped) {
    return godfat.encode([...capped].filter(id => owned.has(id)));
  }

  function saveCapped(owned, capped) {
    saveHash({c: encodeCapped(owned, capped)});
  }

  function saveCats({owned, capped}) {
    const url = new URL(location.href);
    const value = godfat.encode(owned);
    godfat.setParam(url, "o", value);
    history.replaceState(history.state, "", url);
    for (const input of document.querySelectorAll('input[name="o"]'))
      input.value = value;
    saveCapped(owned, capped);
  }

  function tracksUrl({owned, capped}) {
    const url = new URL(location.href);
    url.pathname = "/tracks";
    godfat.setParam(url, "o", godfat.encode(owned));
    url.hash = formatHash({...parseHash(url.hash), c: encodeCapped(owned, capped)});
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

  restoreHash();
  const servedOwned = getOwned();
  for (const type of ["pointerdown", "click"])
    document.addEventListener(type, carryLink, true);
  document.addEventListener("change", keepHash, true);
  for (const type of ["change", "submit"])
    document.addEventListener(type, carryForms, true);
  carryForms();
  window.addEventListener("hashchange", notify);
  AG.store = {loadCats, saveCats, saveCapped, tracksUrl, gachaId, loadBannerIds, addBanner, removeBanner, onChanged, report};
})();
