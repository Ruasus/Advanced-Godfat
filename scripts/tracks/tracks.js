(() => {
  function draw() {
    tracksTable.render(table, [...shown.pages].sort(tracksTable.compareBanners), {
      today: new Date().toISOString().slice(0, 10),
      count: Number(document.getElementById("count_input").defaultValue)
    });
    tracksTable.markStatus(table, shown.cats);
    tracksTable.alignAvatars(table);
  }

  async function refresh() {
    const request = ++latestRefresh;
    try {
      const cats = store.loadCats();
      const banners = selectedBanners();
      document.querySelector(".table table")?.remove();
      if (!banners.length) {
        table.remove();
        return;
      }
      const pages = await loader.loadPages(banners);
      if (request !== latestRefresh)
        return;
      shown = {pages, cats};
      if (!table.isConnected)
        bannerSelect.closest(".form").after(table);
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
      const selected = ids.has(gachaId);
      const end = option.textContent.match(/~ (\d{4}-\d\d-\d\d)/)?.[1];
      option.hidden = selected || end < today;
      if (!selected)
        continue;
      const banner = AG.tracksParser.parseBannerOption(option);
      const current = banners.get(gachaId);
      if (!current || current.date.split(" ~ ")[1] < today)
        banners.set(gachaId, banner);
    }
    for (const group of bannerSelect.querySelectorAll("optgroup"))
      group.hidden = [...group.children].every(option => option.hidden);
    return [...banners.values()];
  }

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

  function onBannerChange(event) {
    if (event.target !== bannerSelect || ["", "custom"].includes(bannerSelect.value))
      return;
    event.stopPropagation();
    store.addBanner(bannerSelect.value);
    bannerSelect.value = "";
  }

  const {store, tracksTable} = AG;
  const bannerSelect = document.getElementById("event_select");
  if (!bannerSelect)
    return;
  const pageUrl = new URL(location.href);
  if (Number(pageUrl.searchParams.get("event_page")) > 1) {
    AG.godfat.setParam(pageUrl, "event_page", "");
    location.replace(pageUrl);
    return;
  }
  for (const option of bannerSelect.querySelectorAll('option[value$="_page"]'))
    option.remove();
  const table = tracksTable.create();
  const loader = AG.tracksLoader.createLoader();
  let latestRefresh = 0;
  let shown = {pages: [], cats: {owned: new Set(), capped: new Set()}};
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
  bannerSelect.prepend(new Option("+ Add banner…", ""));
  bannerSelect.value = "";
  document.addEventListener("change", onBannerChange, true);
  store.onChanged(refresh);
  refresh();
})();
