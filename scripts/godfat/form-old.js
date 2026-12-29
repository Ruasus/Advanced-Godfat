(() => {
  function applyFormState(url, form, excluded = new Set()) {
    for (const {name} of form.elements)
      if (!excluded.has(name))
        url.searchParams.delete(name);

    for (const [name, value] of new FormData(form))
      if (!excluded.has(name))
        url.searchParams.append(name, value);
  }

  globalThis.GodfatMultiTrack.form = {applyFormState};
})();
