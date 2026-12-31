(() => {
  function save() {
    sessionStorage.setItem("gmt-view:" + location.href, JSON.stringify({left: scrollX, top: scrollY}));
  }

  function restore() {
    const saved = performance.getEntriesByType("navigation")[0]?.type === "navigate"
      ? null : sessionStorage.getItem("gmt-view:" + location.href);
    if (saved)
      scrollTo(JSON.parse(saved));
    else if (location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }

  globalThis.GMT ??= {};
  GMT.tracksScroll = {save, restore};
})();
