(() => {
  const selector = "input[name], select[name], textarea[name]";

  function getFormEntries(form) {
    if (form)
      return [...new FormData(form).entries()].filter(([, value]) => typeof value === "string");

    return [...document.querySelectorAll(selector)].flatMap(control => {
      if (control.disabled || ((control.type === "checkbox" || control.type === "radio") && !control.checked))
        return [];

      if (control instanceof HTMLSelectElement && control.multiple)
        return [...control.selectedOptions].map(option => [control.name, option.value]);

      return [[control.name, control.value]];
    });
  }

  function applyFormState(url, form, excluded = new Set()) {
    for (const name of new Set((form ? [...form.elements] : [...document.querySelectorAll(selector)]).map(control => control.name).filter(Boolean)))
      if (!excluded.has(name))
        url.searchParams.delete(name);

    for (const [name, value] of getFormEntries(form))
      if (!excluded.has(name))
        url.searchParams.append(name, value);
  }

  globalThis.GodfatMultiTrack.form = {applyFormState};
})();
