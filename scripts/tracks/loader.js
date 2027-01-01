(() => {
  const {godfat} = AG;

  /**
   * Creates a banner-page loader with a per-query request cache.
   *
   * @return the loader that loads selected banner pages
   */
  function createLoader() {
    const state = {cache: new Map(), key: null};
    return {loadPages: banners => {
      const url = new URL(location.href);
      godfat.setParam(url, "o", "");
      if (url.search !== state.key) {
        state.cache.clear();
        state.key = url.search;
      }
      for (const id of state.cache.keys())
        if (!banners.some(banner => banner.id === id))
          state.cache.delete(id);
      AG.toasts.keep(banners.map(banner => banner.id));
      return banners.map(banner => {
        if (!state.cache.has(banner.id)) {
          const {id, name} = banner;
          const controller = new AbortController();
          const requestUrl = new URL(location.href);
          godfat.setParam(requestUrl, "o", "");
          godfat.setParam(requestUrl, "banner", "");
          godfat.setParam(requestUrl, "event", id);
          const pick = requestUrl.searchParams.get("pick");
          const page = (async () => {
            let response = await fetch(requestUrl, {signal: controller.signal});
            if (pick && response.redirected && new URL(response.url).searchParams.get("pick") !== pick) {
              const target = new URL(response.url);
              godfat.setParam(target, "pick", pick);
              response = await fetch(target, {signal: controller.signal});
            }
            if (response.ok)
              return new DOMParser().parseFromString(await response.text(), "text/html");
            throw new Error("HTTP " + response.status + ": " + requestUrl);
          })().then(AG.tracksParser.parsePage);
          AG.toasts.show(id, "Loading banner: " + name, () => {
            controller.abort();
            state.cache.delete(id);
            if (AG.store.loadBannerIds().has(AG.store.gachaId(id)))
              AG.store.removeBanner(id);
          });
          page.then(() => {
            if (state.cache.get(id) === page)
              AG.toasts.show(id, "Loaded banner: " + name);
          }, error => {
            if (state.cache.get(id) !== page)
              return;
            state.cache.delete(id);
            AG.store.report(error);
            AG.toasts.show(id, "Failed to load banner: " + name);
          });
          state.cache.set(id, page);
        }
        return state.cache.get(banner.id).then(page => ({...banner, ...page}));
      });
    }};
  }

  AG.tracksLoader = {createLoader};
})();