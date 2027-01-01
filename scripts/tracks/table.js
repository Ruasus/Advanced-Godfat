(() => {
                /**
   * Adds category ownership controls and updates category links.
   *
   * @param table the tracks table
   * @param options the owned and capped category ID sets
   */
  function markStatus(table, {owned, capped}) {
    for (const link of table.querySelectorAll('a[href*="/cats/"]')) {
      const id = Number(link.pathname.split("/").pop());
      const [icon, title] = capped.has(id) ? ["⭐", "Capped: unown"] : owned.has(id) ? ["✅", "Owned: cap"] : ["➕", "Not owned: own"];
      const button = element("a", {href: "#", className: "ag-status", textContent: icon, title});
      button.dataset.id = id;
      link.after(button);
      link.closest("[data-position]")?.classList.toggle("ag-owned", owned.has(id));
    }
    const value = AG.godfat.encode(owned);
    for (const link of table.querySelectorAll('a[href]:not([href="#"])'))
      if (link.origin === location.origin) {
        const url = new URL(link.href);
        AG.godfat.setParam(url, "o", value);
        link.href = url.href;
      }
  }

  AG.tracksTable = {create, compareBanners, render, alignAvatars, markStatus};
})();