(() => {
  const {storage, owned, tracksData, tracksTable} = GMT;
  const bannerSelect = document.getElementById("event_select");
  const pageBannerId = bannerSelect.value;
  const bannersKey = `events:${document.getElementById("lang_select").value}`;
  const servedSearch = location.search;
  const table = tracksTable.create();
  const bannerLoader = tracksData.createLoader({
    pageBannerId,
    servedSearch,
    isTableConnected: () => table.isConnected
  });
  let latestRefresh = 0;

  async function refresh() {
    const request = ++latestRefresh;
    try {
      await owned.sync();
      const [{maxed}, banners] = await Promise.all([
        storage.loadCats(),
        storage.loadBanners(bannersKey)
      ]);
      const added = new Set(banners.map(({id}) => id));
      for (const option of bannerSelect.options)
        option.hidden = added.has(option.value);

      const pages = await bannerLoader.loadBanners(banners);
      if (request !== latestRefresh)
        return;
      const today = new Date().toISOString().slice(0, 10);
      tracksTable.render(table, pages.sort(tracksData.compareBanners), today);
      if (!table.isConnected) {
        const original = document.querySelector(".table table");
        if (original)
          original.replaceWith(table);
        else
          bannerSelect.closest(".form").after(table);
      }
      tracksTable.markMaxed(table, maxed);
      tracksTable.alignAvatars(table);
    } catch (error) {
      if (request === latestRefresh)
        storage.report(error);
    }
  }

  function updateBanners(update) {
    storage.updateBanners(bannersKey, update);
  }

  function onBannerChange(event) {
    const {value} = bannerSelect;
    if (event.target !== bannerSelect || ["", "custom", "next_page", "prev_page"].includes(value))
      return;
    event.stopPropagation();
    const banner = tracksData.parseBannerOption(bannerSelect.selectedOptions[0]);
    updateBanners(banners => banners.some(({id}) => id === value) ? banners : [...banners, banner]);
    bannerSelect.value = "";
  }

  table.addEventListener("click", event => {
    const remove = event.target.closest(".gmt-banner a");
    if (remove) {
      event.preventDefault();
      const removed = remove.closest("th").title;
      updateBanners(banners => banners.filter(({id}) => id !== removed));
      return;
    }
    const target = event.target.closest("[data-position]");
    if (target && !event.target.closest("a")) {
      const position = target.dataset.position;
      const anchor = `N${position.replace(/[RGX]/g, "")}`;
      const url = new URL(location.href);
      GMT.godfat.setParam(url, "pick", position);
      url.hash = anchor;
      history.replaceState(history.state, "", url);
      refresh().then(() => document.getElementById(anchor)?.scrollIntoView());
    }
  });

  window.addEventListener("pageshow", ({persisted}) => {
    if (!persisted)
      return;
    bannerSelect.value = "";
    refresh();
  });

  window.addEventListener("pagehide", () => {
    sessionStorage.setItem(`gmt-view:${location.href}`, JSON.stringify({left: scrollX, top: scrollY}));
  });

  bannerSelect.prepend(new Option("+ Add banner…", ""));
  bannerSelect.value = "";
  bannerSelect.form.addEventListener("formdata", ({formData}) => {
    if (!formData.get("event"))
      formData.set("event", pageBannerId);
  });
  document.addEventListener("change", onBannerChange, true);
  chrome.storage.onChanged.addListener((changes, area) => {
    if ((area === "local" && changes[bannersKey]) || (area === "sync" && (changes.owned || changes.maxed)))
      refresh();
  });

  const saved = performance.getEntriesByType("navigation")[0]?.type === "navigate"
    ? null : sessionStorage.getItem(`gmt-view:${location.href}`);
  refresh().then(() => {
    if (saved)
      scrollTo(JSON.parse(saved));
    else if (location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  });
})();
