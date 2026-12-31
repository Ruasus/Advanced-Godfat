(() => {
  function setupList(form) {
    form.addEventListener("formdata", ({formData}) => {
      const nextOwned = godfat.decode(formData.get("o") ?? "");
      for (const id of godfat.decode(formData.get("c") ?? ""))
        nextOwned.delete(id);
      for (const id of formData.getAll("t"))
        nextOwned.add(Number(id));
      store.saveCapped(nextOwned, store.loadCats().capped);
    });
    for (const type of ["change", "submit"])
      form.addEventListener(type, () => new FormData(form), true);
  }

  const {store, godfat} = AG;
  const listForm = document.querySelector('input[name="c"]')?.form;
  if (!(/^\/cats\/\d+/.test(location.pathname) && document.querySelector('input[name="exclude_talents"]:not([type="hidden"])')) && listForm)
    setupList(listForm);
})();
