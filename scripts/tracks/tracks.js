(() => {
  const {store, tracksTable} = AG;
  const bannerSelect = document.getElementById("event_select");
  if (!bannerSelect)
    return;
  const table = tracksTable.create();
  const addOption = new Option("+ Add banner…", "");
  const loader = AG.tracksLoader.createLoader();
  let latestRefresh = 0;
  let frame;
  let shown = {pages: [], cats: {owned: new Set(), capped: new Set()}};

  // A banner day starts at 11:00 local time.
  /**
   * Return the current game day, which rolls over at 11:00 local time.
   * @returns {*}
   */
  function gameDay() {
    const now = new Date();
    now.setHours(now.getHours() - 11);
    return now.toLocaleDateString("sv");
  }

  /**

   * Render the current banner pages and category status into the table.

   * @returns {*}

   */

  function draw() {
    tracksTable.render(table, [...shown.pages].sort(tracksTable.compareBanners), {
      today: gameDay(),
      count: Number(document.getElementById("count_input").defaultValue)
    });
    tracksTable.markStatus(table, shown.cats);
    tracksTable.alignAvatars(table);
  }

  /**

   * Attach the tracks table to the page and render it.

   * @returns {*}

   */

  function show() {
    if (!table.isConnected)
      bannerSelect.closest(".form").after(table);
    draw();
  }

  /**

   * Reload selected banners and schedule a table refresh.

   * @returns {*}

   */

  function refresh() {
    const request = ++latestRefresh;
    try {
      const cats = store.loadCats();
      const banners = syncBanners();
      document.querySelector(".table table")?.remove();
      cancelAnimationFrame(frame);
      if (!banners.length)
        table.remove();
      const pages = [];
      for (const page of loader.loadPages(banners))
        page.then(loaded => {
          pages.push(loaded);
          if (request !== latestRefresh)
            return;
          shown = {pages, cats};
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(show);
        }, () => {}); // load errors are reported by the loader
    } catch (error) {
      store.report(error);
    }
  }

  /**

   * Synchronize selected banners with the current page's available events.

   * @returns {*}

   */

  function syncBanners() {
    const today = gameDay();
    const ids = store.loadBannerIds();
    const key = "ag-banners:" + (new URL(location.href).searchParams.get("lang") ?? "en");
    const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
    const banners = new Map(Object.entries(saved).map(([id, banner]) => [Number(id), banner]).filter(([id]) => ids.has(id)));
    /**
     * Get the end date from a banner date range.
     * @param {*} banner
     * @returns {*} 
     */
    const end = banner => banner.date.split(" ~ ")[1];
    for (const option of bannerSelect.options) {
      if (option === addOption)
        continue;
      const gachaId = store.gachaId(option.value);
      option.hidden = ids.has(gachaId);
      if (!option.hidden)
        continue;
      const banner = AG.tracksParser.parseBannerOption(option);
      const current = banners.get(gachaId);
      if (!current || current.id === banner.id || end(current) <= today && end(banner) > end(current))
        banners.set(gachaId, banner);
    }
    localStorage.setItem(key, JSON.stringify({...saved, ...Object.fromEntries(banners)}));
    return [...banners.values()];
  }

  /**

   * Cycle a category between unowned, owned, and capped states.

   * @param {*} id

   * @returns {*}

   */

  function cycleStatus(id) {
    const cats = store.loadCats();
    if (cats.capped.has(id)) {
      cats.capped.delete(id);
      cats.owned.delete(id);
    } else if (cats.owned.has(id))
      cats.capped.add(id);
    else
      cats.owned.add(id);
    store.saveCats(cats);
  }

  /**

   * Handle selection of a banner from the event selector.

   * @param {*} event

   * @returns {*}

   */

  function onBannerChange(event) {
    if (event.target !== bannerSelect || ["", "custom", "next_page", "prev_page"].includes(bannerSelect.value))
      return;
    event.stopPropagation();
    store.addBanner(bannerSelect.value);
    bannerSelect.value = "";
  }

  table.addEventListener("click", event => {
    const remove = event.target.closest(".ag-banner a");
    if (remove) {
      event.preventDefault();
      store.removeBanner(remove.closest("th").title);
      return;
    }
    const status = event.target.closest(".ag-status");
    if (status) {
      event.preventDefault();
      cycleStatus(Number(status.dataset.id));
      return;
    }
    const target = event.target.closest("[data-position]");
    if (target && !event.target.closest("a")) {
      const url = new URL(location.href);
      AG.godfat.setParam(url, "pick", target.dataset.position);
      history.replaceState(history.state, "", url);
      refresh();
    }
  });
  window.addEventListener("pageshow", ({persisted}) => {
    if (!persisted)
      return;
    bannerSelect.value = "";
    refresh();
  });
  addOption.hidden = true;
  bannerSelect.prepend(addOption);
  bannerSelect.value = "";
  document.addEventListener("change", onBannerChange, true);
  store.onChanged(refresh);
  refresh();
})();
