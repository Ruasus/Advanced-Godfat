(() => {
  const {godfat, tracksParser} = GMT;

  function createLoader() {
    const cache = new Map();
    let cacheKey;

    async function fetchDocument(id) {
      const url = new URL(location.href);
      godfat.setParam(url, "banner", "");
      godfat.setParam(url, "event", id);

      const pick = url.searchParams.get("pick");
      let response = await fetch(url);
      if (pick && response.redirected && new URL(response.url).searchParams.get("pick") !== pick) {
        const target = new URL(response.url);
        godfat.setParam(target, "pick", pick);
        response = await fetch(target);
      }
      if (!response.ok)
        throw new Error("HTTP " + response.status + ": " + url);
      return new DOMParser().parseFromString(await response.text(), "text/html");
    }

    function loadPages(banners, reuseId) {
      if (location.search !== cacheKey) {
        cache.clear();
        cacheKey = location.search;
      }
      const bannerIds = new Set(banners.map(({id}) => id));
      for (const id of cache.keys())
        if (!bannerIds.has(id))
          cache.delete(id);

      return Promise.all(banners.map(banner => {
        if (!cache.has(banner.id)) {
          const page = (banner.id === reuseId ? Promise.resolve(document) : fetchDocument(banner.id))
            .then(doc => tracksParser.parsePage(doc));
          cache.set(banner.id, page);
          page.catch(() => {
            if (cache.get(banner.id) === page)
              cache.delete(banner.id);
          });
        }
        return cache.get(banner.id).then(page => ({...banner, ...page}));
      }));
    }

    return {loadPages};
  }

  globalThis.GMT ??= {};
  GMT.tracksLoader = {createLoader};
})();
