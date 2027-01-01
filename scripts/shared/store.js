(() => {
  const {godfat} = AG;
  const HASH_KEY = "ag-hash";
  const listeners = [];

                                        /**
   * Updates GET forms so navigation preserves extension state.
   */
  function carryForms() {
    for (const form of document.forms)
      if (form.method === "get")
        form.action = carry(form.getAttribute("action") || location.pathname);
  }

  const saved = sessionStorage.getItem(HASH_KEY);
  if (saved !== null) {
    sessionStorage.removeItem(HASH_KEY);
    const url = new URL(location.href);
    const now = parseHash(url.hash);
    const old = parseHash(saved);
    url.hash = formatHash({anchor: now.anchor, c: now.c || old.c, b: now.b || old.b});
    history.replaceState(history.state, "", url);
  }
  const servedOwned = getOwned();
  for (const type of ["pointerdown", "click"])
    document.addEventListener(type, ({target}) => {
      const link = target.closest?.("a[href]");
      if (link && link.origin === location.origin && link.getAttribute("href") !== "#")
        link.href = carry(link.href);
    }, true);
  document.addEventListener("change", ({target}) => {
    if (target.id === "event_select" && ["next_page", "prev_page"].includes(target.value))
      sessionStorage.setItem(HASH_KEY, location.hash);
  }, true);
  for (const type of ["change", "submit"])
    document.addEventListener(type, carryForms, true);
  carryForms();
  window.addEventListener("hashchange", notify);
  AG.store = {loadCats, saveCats, saveCapped, tracksUrl, gachaId, loadBannerIds, addBanner, removeBanner, onChanged, report};
})();
