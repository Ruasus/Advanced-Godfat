(() => {

  function init() {
    const eventSelect = document.querySelector("#event_select");
    const sourceTable = document.querySelector("#N1A")?.closest("table");

    if (!eventSelect || !sourceTable)
      return;

    const form = eventSelect.form || document.querySelector('select[name="lang"]')?.form;
    const root = document.createElement("section");
    const status = document.createElement("div");
    const view = document.createElement("div");

    status.className = "mte-status";
    view.className = "mte-view";
    root.append(status, view);
    sourceTable.before(root);
    sourceTable.classList.add("mte-source-hidden");

    globalThis.GodfatMultiTrack.pickSync.bindPick(view, position =>
      globalThis.GodfatMultiTrack.pickSync.syncPick(
        position, root, status, view, form
      )
    );

    async function load() {
      const events = globalThis.GodfatMultiTrack.events.getActiveEvents(eventSelect);

      if (!events.length) {
        status.textContent = "No active events found.";
        return;
      }

      status.textContent = `Loading ${events.length} banners...`;

      try {
        const loaded = await Promise.all(events.map(async event => {
          const url = new URL(location.href);

          globalThis.GodfatMultiTrack.form.applyFormState(url, form);
          url.hash = "";
          url.searchParams.set("event", event.id);
          return globalThis.GodfatMultiTrack.parser.parsePage(await globalThis.GodfatMultiTrack.fetch.fetchDocument(url), event);
        }));

        if (new Set(loaded.map(page => page.count)).size !== 1)
          throw new Error("Banner track counts do not match");

        globalThis.GodfatMultiTrack.pages = loaded;
        globalThis.GodfatMultiTrack.dom.render(view, globalThis.GodfatMultiTrack.pages);
        status.textContent = "";
      } catch (error) {
        console.error(error);
        status.textContent = `Loading failed: ${error.message}`;
      }
    }

    load();
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init, {once: true});
  else
    init();
})();
