(() => {
  const selector = "input[name], select[name], textarea[name]";

  function getFormEntries(form) {
    if (form) {
      hit("form.hasForm");
      return [...new FormData(form).entries()].filter(([, value]) => {
        if (typeof value !== "string")
          hit("form.nonStringValue");
        return typeof value === "string";
      });
    }

    hit("form.noForm");

    return [...document.querySelectorAll(selector)].flatMap(control => {
      if (control.disabled || ((control.type === "checkbox" || control.type === "radio") && !control.checked))
        return (hit("form.noForm.skipped"), []);

      if (control instanceof HTMLSelectElement && control.multiple)
        return (hit("form.noForm.multiple"), [...control.selectedOptions]).map(option => [control.name, option.value]);

      return [[control.name, control.value]];
    });
  }

  function applyFormState(url, form, excluded = new Set()) {
    for (const name of new Set((form ? [...form.elements] : [...document.querySelectorAll(selector)]).map(control => control.name).filter(Boolean)))
      if (!excluded.has(name)) {
        hit(url.searchParams.has(name) ? "form.deleteExisting" : "form.deleteAbsent");
        url.searchParams.delete(name);
      } else
        hit("form.deleteExcluded");

    for (const [name, value] of getFormEntries(form))
      if (!excluded.has(name)) {
        hit("form.append");
        url.searchParams.append(name, value);
      } else
        hit("form.appendExcluded");
  }

  globalThis.GodfatMultiTrack.form = {applyFormState};
})();
