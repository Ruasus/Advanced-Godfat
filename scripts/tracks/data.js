(() => {
  const {godfat} = GMT;

  function parseBannerOption(option) {
    const [date, details] = option.textContent.trim().split(": ", 2);
    return {id: option.value, date, name: details.split(" - ", 1)[0]};
  }

  function compareBanners(a, b) {
    return a.rarityCounts.reduce((diff, count, index) => diff || b.rarityCounts[index] - count, 0)
      || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  }

  function createLoader({pageBannerId, servedSearch, isTableConnected}) {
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
        throw new Error(`HTTP ${response.status}: ${url}`);
      return new DOMParser().parseFromString(await response.text(), "text/html");
    }

    async function loadBanner(banner) {
      const doc = !isTableConnected() && banner.id === pageBannerId && location.search === servedSearch
        ? document : await fetchDocument(banner.id);
      const source = new Map([...doc.querySelectorAll("td.position.cat[onclick]")]
        .map(cell => [cell.getAttribute("onclick").match(/pick\('([^']+)'/)[1], cell]));

      function copy(tag, marker) {
        const td = source.get(marker);
        const node = document.createElement(tag);
        node.className = td.className;
        node.append(...document.importNode(td, true).childNodes);
        node.dataset.position = marker;
        return node;
      }

      const cells = new Map();
      for (const marker of source.keys()) {
        if (marker.includes("R"))
          continue;
        const cell = copy("td", marker);
        const rerollMarker = marker.replace(/^\d+[AB]/, "$&R");
        if (source.has(rerollMarker))
          cell.append(copy("div", rerollMarker));
        cells.set(marker, cell);
      }

      const rarityCounts = ["Rare:", "Super:", "Uber:", "Legendary:"].map(label => new Set(
        [...doc.querySelectorAll(`select[name="find"] optgroup[label="${label}"] option`)]
          .map(option => option.value)).size);

      return {
        ...banner, cells, rarityCounts,
        hasGuaranteed: source.has("1AG"),
        backtrack: [...doc.querySelector(".table td[colspan]")?.childNodes ?? []]
          .map(node => document.importNode(node, true))
      };
    }

    function loadBanners(banners) {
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
          const page = loadBanner(banner);
          cache.set(banner.id, page);
          page.catch(() => {
            if (cache.get(banner.id) === page)
              cache.delete(banner.id);
          });
        }
        return cache.get(banner.id);
      }));
    }

    return {loadBanners};
  }

  globalThis.GMT ??= {};
  GMT.tracksData = {parseBannerOption, compareBanners, createLoader};
})();
