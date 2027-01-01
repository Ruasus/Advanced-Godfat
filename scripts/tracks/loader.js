(() => {
  const {godfat} = AG;

  /**

   * Create a banner-page loader with a per-query cache.

   * @returns {*}

   */

  function createLoader() {
    const cache = new Map();
    let cacheKey;
    /**
     * Fetch and parse a banner page document.
     * @param {*} id
     * @param {*} signal
     * @returns {*}
     */
    async function fetchDocument(id, signal) {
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
    /**
     * Load one banner page and report its loading state.
     * @param {*} options
     * @param {*} name
     * @returns {*}
     */
    function loadPage({id, name}) {
      const controller = new AbortController();
      const page = fetchDocument(id, controller.signal).then(AG.tracksParser.parsePage);
      AG.toasts.show(id, "Loading banner: " + name, () => {
        controller.abort();
        cache.delete(id);
        AG.store.removeBanner(id);
      });
      page.then(() => {
        if (cache.get(id) === page)
          AG.toasts.show(id, "Loaded banner: " + name);
      }, error => {
        if (cache.get(id) !== page)
          return;
        cache.delete(id);
        AG.store.report(error);
        AG.toasts.show(id, "Failed to load banner: " + name);
      });
      return page;
    }
    /**
     * Load selected banner pages, reusing cached requests where possible.
     * @param {*} banners
     * @returns {*}
     */
    function loadPages(banners) {
      const url = new URL(location.href);
      godfat.setParam(url, "o", "");
      if (url.search !== cacheKey) {
        cache.clear();
        cacheKey = url.search;
      }
      for (const id of cache.keys())
        if (!banners.some(banner => banner.id === id))
          cache.delete(id);
      AG.toasts.keep(banners.map(banner => banner.id));
      return banners.map(banner => {
        if (!cache.has(banner.id))
          cache.set(banner.id, loadPage(banner));
        return cache.get(banner.id).then(page => ({...banner, ...page}));
      });
    }
    return {loadPages};
  }

  AG.tracksLoader = {createLoader};
})();