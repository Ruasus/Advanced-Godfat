(() => {

  function bindPick(view, onPick) {
    view.addEventListener("click", event => {
      if (!(event.target instanceof Element) || event.target.closest("a"))
        return;

      const cell = event.target.closest(".mte-reroll, .mte-cell");

      if (!cell || !cell.querySelector('a[href*="/tracks"]'))
        return;

      event.preventDefault();
      event.stopPropagation();
      onPick(cell.dataset.position);
    });
  }

  async function syncPick(position, root, status, view, form) {
    const revision = ++globalThis.GodfatMultiTrack.revision;

    root.classList.add("mte-loading");
    root.setAttribute("aria-busy", "true");
    status.textContent = `Updating ${position} across ${globalThis.GodfatMultiTrack.pages.length} banners...`;

    try {
      const updated = await Promise.all(globalThis.GodfatMultiTrack.pages.map(async page => {
        const link = (page.cells.get(position) ||
          (position.endsWith("R") && page.cells.get(position.slice(0, -1))))
          ?.querySelector('a[href*="/tracks"]');

        if (!link)
          throw new Error(`${page.id}: missing ${position} track link`);

        const url = new URL(link.href);

        globalThis.GodfatMultiTrack.form.applyFormState(url, form, new Set([
          "seed", "last", "event", "pick", "pos"
        ]));
        url.searchParams.set("event", page.id);
        url.hash = "";

        return globalThis.GodfatMultiTrack.parser.parsePage(await globalThis.GodfatMultiTrack.fetch.fetchDocument(url), page);
      }));

      if (revision !== globalThis.GodfatMultiTrack.revision)
        return;

      if (new Set(updated.map(page => page.count)).size !== 1)
        throw new Error("Banner track counts do not match");

      globalThis.GodfatMultiTrack.pages = updated;
      globalThis.GodfatMultiTrack.dom.render(view, globalThis.GodfatMultiTrack.pages);
      status.textContent = "";
    } catch (error) {
      if (revision !== globalThis.GodfatMultiTrack.revision)
        return;

      console.error(error);
      status.textContent = `Update failed: ${error.message}`;
    } finally {
      if (revision === globalThis.GodfatMultiTrack.revision) {
        root.classList.remove("mte-loading");
        root.setAttribute("aria-busy", "false");
      }
    }
  }

  globalThis.GodfatMultiTrack.pickSync = {bindPick, syncPick};
})();
