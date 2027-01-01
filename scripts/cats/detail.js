(() => {
  const {store} = AG;

  /**
   * Creates a button element for category actions.
   *
   * @return the button element
   */
  function makeButton() {
    const button = document.createElement("button");
    button.type = "button";
    return button;
  }

  /**
   * Updates category ownership and cap status, then navigates to the tracks page.
   *
   * @param id the category ID
   * @param action the category action to apply, either {@code "owned"} or {@code "capped"}
   */
  function goTracks(id, action) {
    const cats = store.loadCats();
    if (action === "owned") {
      if (cats.owned.has(id)) {
        cats.owned.delete(id);
        cats.capped.delete(id);
      } else
        cats.owned.add(id);
    } else if (cats.capped.has(id))
      cats.capped.delete(id);
    else {
      cats.owned.add(id);
      cats.capped.add(id);
    }
    store.saveCats(cats);
    location.assign(store.tracksUrl(cats));
  }

  /**
   * Sets up the category detail actions.
   */
  function setupDetail() {
    const detail = location.pathname.match(/^\\/cats\\/(\\d+)/);
    const excludeTalentsInput = document.querySelector('input[name="exclude_talents"]:not([type="hidden"])');
    if (detail && excludeTalentsInput) {
      const id = Number(detail[1]);
      const row = document.createElement("div");
      row.className = "ag-detail";
      const ownedButton = makeButton();
      const cappedButton = makeButton();
      row.append(ownedButton, " ", cappedButton, " ");
      (excludeTalentsInput.closest("label") ?? excludeTalentsInput).before(row);
      ownedButton.addEventListener("click", () => goTracks(id, "owned"));
      cappedButton.addEventListener("click", () => goTracks(id, "capped"));
      const {owned, capped} = store.loadCats();
      ownedButton.textContent = owned.has(id) ? "Unown and to tracks" : "Own and to tracks";
      cappedButton.textContent = capped.has(id) ? "Uncap and to tracks" : "Cap and to tracks";
    }
  }

  setupDetail();
})();