(() => {
  function draw() {
    tracksTable.render(table, [...shown.pages].sort(tracksTable.compareBanners), {
      today: new Date().toISOString().slice(0, 10),
      count: Number(document.getElementById("count_input").defaultValue)
    });
    tracksTable.markCapped(table, shown.capped);
    tracksTable.alignAvatars(table);
  }

  async function refresh() {
    const request = ++latestRefresh;
    try {
      const {capped} = store.loadCats();
      const banners = selectedBanners();
      if (!banners.length && !table.isConnected)
        return;
      const pages = await loader.loadPages(banners, !table.isConnected && location.search === servedSearch ? pageBannerId : null);
      if (request !== latestRefresh)
        return;
      shown = {pages, capped};
      if (!table.isConnected) {
        const original = document.querySelector(".table table");
        if (original)
          original.replaceWith(table);
        else
          bannerSelect.closest(".form").after(table);
      }
      draw();
    } catch (error) {
      if (request === latestRefresh)
        store.report(error);
    }
  }

  function selectedBanners() {
    const today = new Date().toISOString().slice(0, 10);
    const ids = store.loadBannerIds();
    const banners = new Map();
    for (const option of bannerSelect.options) {
      const gachaId = store.gachaId(option.value);
      option.hidden = ids.has(gachaId);
      if (!option.hidden)
        continue;
      const banner = AG.tracksParser.parseBannerOption(option);
      const current = banners.get(gachaId);
      if (!current || current.date.split(" ~ ")[1] < today)
        banners.set(gachaId, banner);
    }
    return [...banners.values()];
  }

  function onBannerChange(event) {
    if (event.target !== bannerSelect || ["", "custom", "next_page", "prev_page"].includes(bannerSelect.value))
      return;
    event.stopPropagation();
    store.addBanner(bannerSelect.value);
    bannerSelect.value = "";
  }

  const {store, tracksTable, tracksScroll} = AG;
  const bannerSelect = document.getElementById("event_select");
  const pageBannerId = bannerSelect.value;
  const servedSearch = location.search;
  const table = tracksTable.create();
  const loader = AG.tracksLoader.createLoader();
  let latestRefresh = 0;
  let shown = {pages: [], capped: new Set()};
  table.addEventListener("click", event => {
    const remove = event.target.closest(".ag-banner a");
    if (remove) {
      event.preventDefault();
      store.removeBanner(remove.closest("th").title);
      return;
    }
    const target = event.target.closest("[data-position]");
    if (target && !event.target.closest("a")) {
      const position = target.dataset.position;
      const url = new URL(location.href);
      AG.godfat.setParam(url, "pick", position);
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
  window.addEventListener("pagehide", tracksScroll.save);
  bannerSelect.prepend(new Option("+ Add banner…", ""));
  bannerSelect.value = "";
  bannerSelect.form.addEventListener("formdata", ({formData}) => {
    if (!formData.get("event"))
      formData.set("event", pageBannerId);
  });
  document.addEventListener("change", onBannerChange, true);
  store.onChanged(refresh);
  refresh().then(tracksScroll.restore());
})();
