(() => {
  function save() {
    sessionStorage.setItem("agt-view:" + location.href,
      JSON.stringify({
        left: scrollX,
        top: scrollY,
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight
      }));
  }

  function restore() {
    const saved = JSON.parse(performance.getEntriesByType("navigation")[0]?.type === "navigate" ? null : sessionStorage.getItem("agt-view:" + location.href));
    const {style} = document.documentElement;
    const userInput = new AbortController();
    for (const type of ["wheel", "touchstart", "keydown", "mousedown"])
      addEventListener(type, () => userInput.abort(), {passive: true, signal: userInput.signal});
    history.scrollRestoration = "manual";
    if (saved) {
      style.minWidth = saved.width + "px";
      style.minHeight = saved.height + "px";
      scrollTo(saved);
    }
    return () => {
      if (!userInput.signal.aborted)
        if (saved)
          scrollTo(saved);
        else if (location.hash)
          document.getElementById(location.hash.slice(1))?.scrollIntoView();
      style.minWidth = style.minHeight = "";
      userInput.abort();
    };
  }

  globalThis.AGT ??= {};
  AGT.tracksScroll = {save, restore};
})();