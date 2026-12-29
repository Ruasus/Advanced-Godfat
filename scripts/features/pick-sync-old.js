(() => {
  const state = globalThis.GodfatMultiTrack;
  const excluded = new Set(["seed", "last", "event", "pick", "pos"]);

  function bindPick(view, onPick) {
    view.addEventListener("click", event => {
      if (!(event.target instanceof Element) || event.target.closest("a"))
        return;

      const score = event.target.closest(".mte-score");

      if (score) {
        event.preventDefault();
        event.stopPropagation();
        onPick(score.dataset.position, true);
        return;
      }

      const cell = event.target.closest(".mte-reroll, .mte-cell");

      if (!cell?.dataset.position || !cell.querySelector('a[href*="/tracks"]'))
        return;

      event.preventDefault();
      event.stopPropagation();
      onPick(cell.dataset.position, false);
    });
  }

  async function fetchPage(event, form, position, picking) {
    const source = position && !picking &&
      (event.cells.get(position) || event.cells.get(position.replace("R", "")));
    const link = source?.querySelector('a[href*="/tracks"]');

    if (position && !picking && !link)
      throw new Error(`${event.id}: missing ${position} track link`);

    const url = new URL(picking ? event.url : position ? link.href : location.href);

    state.form.applyFormState(url, form, position ? excluded : undefined);
    url.searchParams.set("event", event.id);

    if (picking) {
      url.searchParams.delete("pick");
      url.searchParams.set("pick", position);
      url.hash = `#N${position.replace(/[RGX]/g, "")}`;
    } else {
      url.hash = "";
    }

    return state.parser.parsePage(await state.fetch.fetchDocument(url), {
      ...event,
      url: url.href
    });
  }

  async function load(events, position, picking, root, status, view, form, sourceTable) {
    const revision = ++state.revision;
    root.classList.add("mte-loading");
    root.setAttribute("aria-busy", "true");
    status.textContent = position
      ? `${picking ? "Picking" : "Updating"} ${position} across ${state.pages.length} banners...`
      : "Loading banners...";

    try {
      const targets = position ? state.pages : events;

      if (!targets.length)
        throw new Error("No active events found");

      const updated = await Promise.all(targets.map(event =>
        fetchPage(event, form, position, picking)
      ));

      if (revision !== state.revision)
        return;

      if (new Set(updated.map(page => page.count)).size !== 1)
        throw new Error("Banner track counts do not match");

      state.pages = updated;
      state.dom.render(view, updated);
      status.textContent = "";

      if (!position)
        sourceTable.remove();
    } catch (error) {
      if (revision !== state.revision)
        return;

      console.error(error);
      status.textContent = `${position ? picking ? "Picking" : "Update" : "Loading"} failed: ${error.message}`;
    } finally {
      if (revision === state.revision) {
        root.classList.remove("mte-loading");
        root.setAttribute("aria-busy", "false");
      }
    }
  }

  globalThis.GodfatMultiTrack.pickSync = {bindPick, load};
})();
