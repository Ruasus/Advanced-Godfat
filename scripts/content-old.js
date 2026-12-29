(() => {
  if (document.getElementById("godfat-multi-track"))
    return;

  const eventSelect = document.querySelector("#event_select");
  const sourceTable = document.querySelector("#N1A")?.closest(".table");

  if (!eventSelect || !sourceTable)
    return;

  const form = eventSelect.form || document.querySelector('select[name="lang"]')?.form;
  const root = document.createElement("section");
  const status = document.createElement("div");
  const view = document.createElement("div");

  root.id = "godfat-multi-track";
  status.className = "mte-status";
  view.className = "mte-view";
  root.append(status, view);
  sourceTable.before(root);

  globalThis.GodfatMultiTrack.pickSync.bindPick(view, (position, picking) =>
    globalThis.GodfatMultiTrack.pickSync.load(
      null, position, picking, root, status, view, form, sourceTable
    )
  );

  globalThis.GodfatMultiTrack.pickSync.load(
    globalThis.GodfatMultiTrack.events.getActiveEvents(eventSelect),
    null, false, root, status, view, form, sourceTable
  );
})();
