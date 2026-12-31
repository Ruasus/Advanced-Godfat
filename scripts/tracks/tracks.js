(() => {
  const {store, tracksTable, tracksScroll} = GMT;
  const bannerSelect = document.getElementById("event_select");
  const pageBannerId = bannerSelect.value;
  const lang = document.getElementById("lang_select").value;
  const servedSearch = location.search;
  const table = tracksTable.create();
  const loader = GMT.tracksLoader.createLoader();
  const removing = new Set();
  let latestRefresh = 0;
  let shown = {pages: [], maxed: new Set()};

  function draw() {
    tracksTable.render(table, shown.pages.filter(({id}) => !removing.has(id)).sort(tracksTable.compareBanners), {
      today: new Date().toISOString().slice(0, 10),
      count: Number(document.getElementById("count_input").defaultValue)
    });
    tracksTable.markMaxed(table, shown.maxed);
    tracksTable.alignAvatars(table);
  }

  async function refresh() {
    const request = ++latestRefresh;
    try {
      await GMT.ownedUrl.sync();
      const [{maxed}, banners] = await Promise.all([
        store.loadCats(),
        store.loadBanners(lang)
      ]);
      for (const option of bannerSelect.options)
        option.hidden = !removing.has(option.value) && banners.some(({id}) => id === option.value);

      const pages = await loader.loadPages(banners,
        !table.isConnected && location.search === servedSearch ? pageBannerId : null);
      if (request !== latestRefresh)
        return;
      shown = {pages, maxed};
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

  function onBannerChange(event) {
    if (event.target !== bannerSelect || ["", "custom", "next_page", "prev_page"].includes(bannerSelect.value))
      return;
    event.stopPropagation();
    store.addBanner(lang, GMT.tracksParser.parseBannerOption(bannerSelect.selectedOptions[0]));
    bannerSelect.value = "";
  }

  function removeBanner(removed) {
    removing.add(removed);
    for (const option of bannerSelect.options)
      if (option.value === removed)
        option.hidden = false;
    draw();
    store.removeBanner(lang, removed).then(() => removing.delete(removed));
  }

  table.addEventListener("click", event => {
    const remove = event.target.closest(".gmt-banner a");
    if (remove) {
      event.preventDefault();
      removeBanner(remove.closest("th").title);
      return;
    }
    const target = event.target.closest("[data-position]");
    if (target && !event.target.closest("a")) {
      const position = target.dataset.position;
      const url = new URL(location.href);
      GMT.godfat.setParam(url, "pick", position);
      url.hash = "N" + position.replace(/[RGX]/g, "");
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
  store.onBannersChanged(lang, refresh);
  store.onCatsChanged(refresh);

  refresh().then(tracksScroll.restore());
})();