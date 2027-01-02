(() => {
  const {store, tracksTable} = AG;
  const bannerSelect = document.getElementById("event_select");
  if (!bannerSelect)
    return;
  const table = tracksTable.create();
  const addOption = new Option("+ Add banner…", "");
  const loader = AG.tracksLoader.createLoader();
  const pendingBanners = new Map();
  let latestRefresh = 0;
  let frame;
  let shown = {pages: [], cats: {owned: new Set(), capped: new Set()}};

  /**
   * Returns the current game day, which rolls over at 11:00 local time.
   *
   * @return the current game date in {@code yyyy-MM-dd} format
   */
  function gameDay() {
    const now = new Date();
    now.setHours(now.getHours() - 11);
    return now.toLocaleDateString("sv");
  }

  /**
   * Gets the end date from a banner date range.
   *
   * @param banner the banner data
   * @return the banner end date
   */
  function endDate(banner) {
    return banner.date.split(" ~ ")[1];
  }

  /**
   * Reloads selected banners and schedules a tracks-table refresh.
   */
  function refresh() {
    const request = ++latestRefresh;
    try {
      const cats = store.loadCats();
      const today = gameDay();
      const ids = store.loadBannerIds();
      const key = "ag-banners:" + (new URL(location.href).searchParams.get("lang") ?? "en");
      const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
      const bannerMap = new Map([...Object.entries(saved).map(([id, banner]) => [Number(id), banner]).filter(([id]) => ids.has(id)), ...pendingBanners]);
      for (const option of bannerSelect.options) {
        if (option === addOption)
          continue;
        const gachaId = store.gachaId(option.value);
        option.hidden = ids.has(gachaId) || pendingBanners.has(gachaId);
        if (!option.hidden)
          continue;
        const banner = AG.tracksParser.parseBannerOption(option);
        const current = bannerMap.get(gachaId);
        if (!current || current.id === banner.id || endDate(current) <= today && endDate(banner) > endDate(current))
          bannerMap.set(gachaId, banner);
      }
      localStorage.setItem(key, JSON.stringify({...saved, ...Object.fromEntries(bannerMap)}));
      const banners = [...bannerMap.values()];
      document.querySelector(".table table")?.remove();
      document.querySelector(".found_cats")?.remove();
      cancelAnimationFrame(frame);
      if (!banners.length)
        table.remove();
      const pages = [];
      for (const [index, page] of loader.loadPages(banners).entries()) {
        const banner = banners[index];
        page.then(loaded => {
          if (pendingBanners.delete(store.gachaId(banner.id)))
            store.addBanner(banner.id);
          pages.push(loaded);
          if (request !== latestRefresh)
            return;
          shown = {pages, cats};
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(() => {
            if (!table.isConnected)
              bannerSelect.closest(".form").after(table);
            tracksTable.render(table, [...shown.pages].sort(tracksTable.compareBanners), {
              today: gameDay(),
              count: Number(document.getElementById("count_input").defaultValue)
            });
            tracksTable.markStatus(table, shown.cats);
            tracksTable.alignAvatars(table);
          });
        }, error => {
          if (request !== latestRefresh)
            return;
          const id = store.gachaId(banner.id);
          if (pendingBanners.get(id) === banner) {
            pendingBanners.delete(id);
            refresh();
          } else if (store.loadBannerIds().has(id))
            store.removeBanner(banner.id);
        });
      }
    } catch (error) {
      store.report(error);
    }
  }

  /**
   * Registers tracks-table and banner-selector event handlers.
   */
  function setupEvents() {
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
        const id = Number(status.dataset.id);
        const cats = store.loadCats();
        if (cats.capped.has(id)) {
          cats.capped.delete(id);
          cats.owned.delete(id);
        } else if (cats.owned.has(id))
          cats.capped.add(id);
        else
          cats.owned.add(id);
        store.saveCats(cats);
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
    bannerSelect.querySelector('[value="custom"]')?.parentNode.remove();
    addOption.hidden = true;
    bannerSelect.prepend(addOption);
    bannerSelect.value = "";
    document.addEventListener("change", event => {
      if (event.target !== bannerSelect || ["", "next_page", "prev_page"].includes(bannerSelect.value))
        return;
      event.stopPropagation();
      const banner = AG.tracksParser.parseBannerOption(bannerSelect.selectedOptions[0]);
      pendingBanners.set(store.gachaId(banner.id), banner);
      bannerSelect.value = "";
      refresh();
    }, true);
  }

  const pageUrl = new URL(location.href);
  AG.godfat.setParam(pageUrl, "event", "");
  history.replaceState(history.state, "", pageUrl);
  setupEvents();
  store.onChanged(refresh);
  refresh();
})();