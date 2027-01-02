(() => {
  const {godfat} = AG;
  const HASH_KEY = "ag-hash";
  const listeners = [];

  /**
   * Reports an extension error in the console.
   *
   * @param error the error to report
   */
  function report(error) {
    console.error("Advanced Godfat:", error);
  }

  /**
   * Parses the extension state from a URL hash.
   *
   * @param hash the URL hash to parse
   * @return the parsed anchor, category IDs, and banner IDs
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
   * Serializes extension state into a URL hash.
   *
   * @param options the anchor, category IDs, and banner IDs to serialize
   * @return the formatted URL hash
   */
  function formatHash({anchor, c, b}) {
    return [anchor, c && "c=" + c, b && "b=" + b].filter(Boolean).join("&");
  }

  /**
   * Encodes hash IDs as a bitset or a "-" prefixed list, whichever is shorter.
   *
   * @param ids the IDs to encode
   * @return the encoded IDs
   */
  function packIds(ids) {
    const bitset = godfat.encode(ids);
    const list = "-" + [...ids].join(".");
    return list.length < bitset.length ? list : bitset;
  }

  /**
   * Decodes hash IDs from either format.
   *
   * @param value the encoded IDs
   * @return the decoded IDs
   */
  function unpackIds(value) {
    return value.startsWith("-") ? new Set((value.match(/\d+/g) ?? []).map(Number)) : godfat.decode(value);
  }

  /**
   * Reads the owned-category bitset from the current URL.
   *
   * @return the encoded owned-category IDs
   */
  function getOwned() {
    return new URL(location.href).searchParams.get("o") ?? "";
  }

  /**
   * Synchronizes carried forms and notifies registered listeners.
   */
  function notify() {
    carryForms();
    for (const callback of listeners)
      callback();
  }

  /**
   * Merges changes into the current extension hash and saves it.
   *
   * @param changes the hash properties to update
   */
  function saveHash(changes) {
    const url = new URL(location.href);
    url.hash = formatHash({...parseHash(url.hash), ...changes});
    history.replaceState(history.state, "", url);
    notify();
  }

  /**
   * Loads owned and capped category IDs from the current URL.
   *
   * @return the owned and capped category ID sets
   */
  function loadCats() {
    return {
      owned: godfat.decode(getOwned()),
      capped: unpackIds(parseHash(location.hash).c)
    };
  }

  /**
   * Encodes capped category IDs that are also owned.
   *
   * @param owned the owned category IDs
   * @param capped the capped category IDs
   * @return the encoded capped-category IDs
   */
  function encodeCapped(owned, capped) {
    return packIds([...capped].filter(id => owned.has(id)));
  }

  /**
   * Saves capped categories in the URL hash.
   *
   * @param owned the owned category IDs
   * @param capped the capped category IDs
   */
  function saveCapped(owned, capped) {
    saveHash({c: encodeCapped(owned, capped)});
  }

  /**
   * Saves owned and capped category state to the current URL.
   *
   * @param options the owned and capped category ID sets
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
   * Builds the tracks-page URL with the supplied category state.
   *
   * @param options the owned and capped category ID sets
   * @return the tracks-page URL
   */
  function tracksUrl({owned, capped}) {
    const url = new URL(location.href);
    url.pathname = "/tracks";
    godfat.setParam(url, "o", godfat.encode(owned));
    url.hash = formatHash({...parseHash(url.hash), c: encodeCapped(owned, capped)});
    return url.href;
  }

  /**
   * Extracts the numeric gacha ID from an event ID.
   *
   * @param eventId the event ID
   * @return the numeric gacha ID
   */
  function gachaId(eventId) {
    return Number(eventId.split("_").pop());
  }

  /**
   * Loads selected banner IDs from the URL hash.
   *
   * @return the selected banner IDs
   */
  function loadBannerIds() {
    return unpackIds(parseHash(location.hash).b);
  }

  /**
   * Saves selected banner IDs in the URL hash.
   *
   * @param ids the banner IDs to save
   */
  function saveBannerIds(ids) {
    saveHash({b: packIds(ids)});
  }

  /**
   * Adds a banner to the selected banner IDs.
   *
   * @param eventId the event ID of the banner to add
   */
  function addBanner(eventId) {
    saveBannerIds(loadBannerIds().add(gachaId(eventId)));
  }

  /**
   * Removes a banner from the selected banner IDs.
   *
   * @param eventId the event ID of the banner to remove
   */
  function removeBanner(eventId) {
    const ids = loadBannerIds();
    ids.delete(gachaId(eventId));
    saveBannerIds(ids);
  }

  /**
   * Registers a callback for extension state changes.
   *
   * @param callback the callback to invoke when the state changes
   */
  function onChanged(callback) {
    listeners.push(callback);
  }

  /**
   * Adds the current extension state to a navigation URL.
   *
   * @param target the navigation URL to update
   * @return the URL with the extension state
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
   * Updates GET forms so navigation preserves extension state.
   */
  function carryForms() {
    for (const form of document.forms)
      if (form.method === "get")
        form.action = carry(form.getAttribute("action") || location.pathname);
  }

  const servedOwned = getOwned();

  /**
   * Restores extension state and registers navigation listeners.
   */
  function setupNavigation() {
    const saved = sessionStorage.getItem(HASH_KEY);
    if (saved !== null) {
      sessionStorage.removeItem(HASH_KEY);
      const url = new URL(location.href);
      const now = parseHash(url.hash);
      const old = parseHash(saved);
      url.hash = formatHash({anchor: now.anchor, c: now.c || old.c, b: now.b || old.b});
      history.replaceState(history.state, "", url);
    }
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
  }

  setupNavigation();
  AG.store = {loadCats, saveCats, saveCapped, tracksUrl, gachaId, loadBannerIds, addBanner, removeBanner, onChanged, report};
})();
