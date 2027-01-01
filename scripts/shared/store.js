(() => {
  const {godfat} = AG;
  const HASH_KEY = "ag-hash";
  const listeners = [];

  /**

   * Report an extension error in the console.

   * @param {*} error

   * @returns {*}

   */

  function report(error) {
    console.error("Advanced Godfat:", error);
  }

  /**

   * Parse the extension's URL hash state.

   * @param {*} hash

   * @returns {*}

   */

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

  /**

   * Serialize extension hash state into a URL hash string.

   * @param {*} options

   * @param {*} c

   * @param {*} b

   * @returns {*}

   */

  function formatHash({anchor, c, b}) {
    return [anchor, c && "c=" + c, b && "b=" + b].filter(Boolean).join("&");
  }

  /**

   * Read the owned-category bitset from the current URL.

   * @returns {*}

   */

  function getOwned() {
    return new URL(location.href).searchParams.get("o") ?? "";
  }

  /**

   * Replace the current history entry and notify state listeners.

   * @param {*} url

   * @returns {*}

   */

  function replace(url) {
    history.replaceState(history.state, "", url);
    notify();
  }

  /**

   * Synchronize carried form state and notify registered listeners.

   * @returns {*}

   */

  function notify() {
    carryForms();
    for (const callback of listeners)
      callback();
  }

  /**

   * Merge changes into the current extension hash and save it.

   * @param {*} changes

   * @returns {*}

   */

  function saveHash(changes) {
    const url = new URL(location.href);
    url.hash = formatHash({...parseHash(url.hash), ...changes});
    replace(url);
  }

  /**

   * Load owned and capped category IDs from the current URL.

   * @returns {*}

   */

  function loadCats() {
    return {
      owned: godfat.decode(getOwned()),
      capped: godfat.decode(parseHash(location.hash).c)
    };
  }

  /**

   * Encode only capped IDs that are also owned.

   * @param {*} owned

   * @param {*} capped

   * @returns {*}

   */

  function encodeCapped(owned, capped) {
    return godfat.encode([...capped].filter(id => owned.has(id)));
  }

  /**

   * Save capped categories in the URL hash.

   * @param {*} owned

   * @param {*} capped

   * @returns {*}

   */

  function saveCapped(owned, capped) {
    saveHash({c: encodeCapped(owned, capped)});
  }

  /**

   * Save owned and capped category state to the current URL.

   * @param {*} options

   * @param {*} capped

   * @returns {*}

   */

  function saveCats({owned, capped}) {
    const url = new URL(location.href);
    const value = godfat.encode(owned);
    godfat.setParam(url, "o", value);
    history.replaceState(history.state, "", url);
    for (const input of document.querySelectorAll('input[name="o"]'))
      input.value = value;
    saveCapped(owned, capped);
  }

  /**

   * Build the tracks-page URL with the supplied category state.

   * @param {*} options

   * @param {*} capped

   * @returns {*}

   */

  function tracksUrl({owned, capped}) {
    const url = new URL(location.href);
    url.pathname = "/tracks";
    godfat.setParam(url, "o", godfat.encode(owned));
    url.hash = formatHash({...parseHash(url.hash), c: encodeCapped(owned, capped)});
    return url.href;
  }

  /**

   * Extract the numeric gacha ID from an event ID.

   * @param {*} eventId

   * @returns {*}

   */

  function gachaId(eventId) {
    return Number(eventId.split("_").pop());
  }

  /**

   * Load selected banner IDs from the URL hash.

   * @returns {*}

   */

  function loadBannerIds() {
    return godfat.decode(parseHash(location.hash).b);
  }

  /**

   * Save selected banner IDs in the URL hash.

   * @param {*} ids

   * @returns {*}

   */

  function saveBannerIds(ids) {
    saveHash({b: godfat.encode(ids)});
  }

  /**

   * Add a banner to the selected banner IDs.

   * @param {*} eventId

   * @returns {*}

   */

  function addBanner(eventId) {
    saveBannerIds(loadBannerIds().add(gachaId(eventId)));
  }

  /**

   * Remove a banner from the selected banner IDs.

   * @param {*} eventId

   * @returns {*}

   */

  function removeBanner(eventId) {
    const ids = loadBannerIds();
    ids.delete(gachaId(eventId));
    saveBannerIds(ids);
  }

  /**

   * Register a callback for extension state changes.

   * @param {*} callback

   * @returns {*}

   */

  function onChanged(callback) {
    listeners.push(callback);
  }

  /**

   * Add the current extension state to a navigation URL.

   * @param {*} target

   * @returns {*}

   */

  function carry(target) {
    const url = new URL(target, location.href);
    const {c, b} = parseHash(location.hash);
    url.hash = formatHash({anchor: parseHash(url.hash).anchor, c, b});
    if ((url.searchParams.get("o") ?? "") === servedOwned && getOwned() !== servedOwned)
      godfat.setParam(url, "o", getOwned());
    return url.href;
  }

  /**

   * Update GET forms so navigation preserves extension state.

   * @returns {*}

   */

  function carryForms() {
    for (const form of document.forms)
      if (form.method === "get")
        form.action = carry(form.getAttribute("action") || location.pathname);
  }

  /**

   * Preserve extension state when an internal link is activated.

   * @param {*} options

   * @returns {*}

   */

  function carryLink({target}) {
    const link = target.closest?.("a[href]");
    if (link && link.origin === location.origin && link.getAttribute("href") !== "#")
      link.href = carry(link.href);
  }

  /**

   * Save the current hash before moving between event pages.

   * @param {*} options

   * @returns {*}

   */

  function keepHash({target}) {
    if (target.id === "event_select" && ["next_page", "prev_page"].includes(target.value))
      sessionStorage.setItem(HASH_KEY, location.hash);
  }

  /**

   * Restore extension hash state saved before event-page navigation.

   * @returns {*}

   */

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
