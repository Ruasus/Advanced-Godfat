(() => {
  const {godfat} = AG;

  function createLoader() {
    const cache = new Map();
    const toasts = new Map();
    const container = Object.assign(document.createElement("div"), {className: "ag-toasts"});
    let cacheKey;
    async function fetchDocument(id) {
      const url = new URL(location.href);
      godfat.setParam(url, "o", "");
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
    function showToast(id, text) {
      if (!toasts.has(id))
        toasts.set(id, document.createElement("div"));
      const toast = Object.assign(toasts.get(id), {className: "ag-toast", textContent: text, onclick: null});
      if (!container.isConnected)
        document.body.append(container);
      if (!toast.isConnected)
        container.append(toast);
      return toast;
    }
    function closeToast(id) {
      const toast = toasts.get(id);
      toasts.delete(id);
      toast.animate({transform: "translateX(calc(100% + 16px))"}, {duration: 200, easing: "ease-in", fill: "forwards"}).onfinish = () => toast.remove();
    }
    function loadPage({id, name}) {
      showToast(id, "Loading banner: " + name);
      const page = fetchDocument(id).then(AG.tracksParser.parsePage);
      page.then(() => {
        if (cache.get(id) === page)
          closeToast(id);
      }, error => {
        AG.store.report(error);
        if (cache.get(id) !== page)
          return;
        cache.delete(id);
        const toast = showToast(id, "Failed to load banner: " + name + " ✕");
        toast.onclick = () => toast.remove();
      });
      return page;
    }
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
      for (const [id, toast] of toasts)
        if (!banners.some(banner => banner.id === id)) {
          toast.remove();
          toasts.delete(id);
        }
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