(() => {
  const {store, godfat} = AG;

  /**
   * Sets up category state tracking on the category list form.
   */
  function setupList() {
    const listForm = document.querySelector('input[name="c"]')?.form;
    if (listForm && !document.querySelector(".ag-detail")) {
      listForm.addEventListener("formdata", ({formData}) => {
        const nextOwned = godfat.decode(formData.get("o") ?? "");
        for (const id of godfat.decode(formData.get("c") ?? ""))
          nextOwned.delete(id);
        for (const id of formData.getAll("t"))
          nextOwned.add(Number(id));
        store.saveCapped(nextOwned, store.loadCats().capped);
      });
      for (const type of ["change", "submit"])
        listForm.addEventListener(type, () => new FormData(listForm), true);
    }
  }

  setupList();
})();