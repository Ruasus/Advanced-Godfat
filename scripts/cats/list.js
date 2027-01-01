(() => {
  const {store, godfat} = AG;

  /**

   * Persist category selections submitted by the category list form.

   * @param {*} form

   * @returns {*}

   */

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

  const listForm = document.querySelector('input[name="c"]')?.form;
  if (listForm && !document.querySelector(".ag-detail"))
    setupList(listForm);
})();
