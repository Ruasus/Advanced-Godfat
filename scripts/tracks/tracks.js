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
  const removing = new Set();
  let latestRefresh = 0;
  let shown = {pages: [], maxed: new Set()};

  function draw() {
    const pages = shown.pages.filter(({id}) => !removing.has(id));
    const today = new Date().toISOString().slice(0, 10);
    tracksTable.render(table, pages.sort(tracksData.compareBanners), today);
    tracksTable.markMaxed(table, shown.maxed);
    tracksTable.alignAvatars(table);
  }

  function clearPending() {
    table.removeAttribute("aria-busy");
    table.querySelector(".gmt-pending")?.classList.remove("gmt-pending");
  }

  async function refresh() {
    const request = ++latestRefresh;
    try {
      await owned.sync();
      const [{maxed}, banners] = await Promise.all([
        storage.loadCats(),
        storage.loadBanners(bannersKey)
      ]);
      const added = new Set(banners.map(({id}) => id).filter(id => !removing.has(id)));
      for (const option of bannerSelect.options)
        option.hidden = added.has(option.value);

      const pages = await bannerLoader.loadBanners(banners);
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
      clearPending();
    } catch (error) {
      if (request === latestRefresh) {
        clearPending();
        storage.report(error);
      }
    }
  }

  function updateBanners(update) {
    return storage.updateBanners(bannersKey, update);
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

  function removeBanner(removed) {
    removing.add(removed);
    for (const option of bannerSelect.options)
      if (option.value === removed)
        option.hidden = false;
    draw();
    updateBanners(banners => banners.filter(({id}) => id !== removed))
      .then(() => removing.delete(removed));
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
      const anchor = `N${position.replace(/[RGX]/g, "")}`;
      const url = new URL(location.href);
      GMT.godfat.setParam(url, "pick", position);
      url.hash = anchor;
      history.replaceState(history.state, "", url);
      clearPending();
      target.classList.add("gmt-pending");
      table.setAttribute("aria-busy", "true");
      refresh();
    }
  });

  window.addEventListener("pageshow", ({persisted}) => {
    if (!persisted)
      return;
    bannerSelect.value = "";
    refresh();
  });

  window.addEventListener("pagehide", () => {
    const {scrollWidth: width, scrollHeight: height} = document.documentElement;
    sessionStorage.setItem(`gmt-view:${location.href}`,
      JSON.stringify({left: scrollX, top: scrollY, width, height}));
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

  const saved = JSON.parse(performance.getEntriesByType("navigation")[0]?.type === "navigate"
    ? null : sessionStorage.getItem(`gmt-view:${location.href}`));
  const {style} = document.documentElement;
  const userInput = new AbortController();
  for (const type of ["wheel", "touchstart", "keydown", "mousedown"])
    addEventListener(type, () => userInput.abort(), {passive: true, signal: userInput.signal});

  history.scrollRestoration = "manual";
  if (saved) {
    style.minWidth = `${saved.width}px`;
    style.minHeight = `${saved.height}px`;
    scrollTo(saved);
  }
  refresh().then(() => {
    if (!userInput.signal.aborted) {
      if (saved)
        scrollTo(saved);
      else if (location.hash)
        document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
    style.minWidth = style.minHeight = "";
    userInput.abort();
  });
})();