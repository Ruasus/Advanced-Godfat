(() => {
  function createLoader() {
    const cache = new Map();
    let cacheKey;
    let controller;
    async function fetchDocument(id) {
      const {signal} = controller;
      const url = new URL(location.href);
      godfat.setParam(url, "o", "");
      godfat.setParam(url, "banner", "");
      godfat.setParam(url, "event", id);
      const pick = url.searchParams.get("pick");
      let response = await fetch(url, {signal});
      if (pick && response.redirected && new URL(response.url).searchParams.get("pick") !== pick) {
        const target = new URL(response.url);
        godfat.setParam(target, "pick", pick);
        response = await fetch(target, {signal});
      }
      if (!response.ok)
        throw new Error("HTTP " + response.status + ": " + url);
      return new DOMParser().parseFromString(await response.text(), "text/html");
    }
    function loadPages(banners, reuseId) {
      const url = new URL(location.href);
      godfat.setParam(url, "o", "");
      if (url.search !== cacheKey) {
        controller?.abort();
        controller = new AbortController();
        cache.clear();
        cacheKey = url.search;
      }
      for (const id of cache.keys())
        if (!banners.some(banner => banner.id === id))
          cache.delete(id);
      return Promise.all(banners.map(banner => {
        if (!cache.has(banner.id)) {
          const page = (banner.id === reuseId ? Promise.resolve(document) : fetchDocument(banner.id)).then(doc => AG.tracksParser.parsePage(doc));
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

  const {godfat} = AG;
  globalThis.AG ??= {};
  AG.tracksLoader = {createLoader};
})();