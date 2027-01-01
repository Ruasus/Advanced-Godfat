(() => {
  const {store} = AG;

  /**
   * Create a button for the category detail actions.
   * @returns {*}
   */
  function makeButton() {
    const button = document.createElement("button");
    button.type = "button";
    return button;
  }

  /**
   * Refresh the category action labels from saved state.
   * @param {*} id
   * @param {*} ownedButton
   * @param {*} cappedButton
   * @returns {*}
   */
  function refresh(id, ownedButton, cappedButton) {
    const {owned, capped} = store.loadCats();
    ownedButton.textContent = owned.has(id) ? "Unown and to tracks" : "Own and to tracks";
    cappedButton.textContent = capped.has(id) ? "Uncap and to tracks" : "Cap and to tracks";
  }

  /**
   * Update category state and navigate to the tracks page.
   * @param {*} id
   * @param {*} action
   * @returns {*}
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
   * Attach ownership and cap actions to a category detail page.
   * @param {*} id
   * @param {*} excludeTalentsInput
   * @returns {*}
   */
  function setupDetail(id, excludeTalentsInput) {
    const row = document.createElement("div");
    row.className = "ag-detail";
    const ownedButton = makeButton();
    const cappedButton = makeButton();
    row.append(ownedButton, " ", cappedButton, " ");
    (excludeTalentsInput.closest("label") ?? excludeTalentsInput).before(row);
    ownedButton.addEventListener("click", () => goTracks(id, "owned"));
    cappedButton.addEventListener("click", () => goTracks(id, "capped"));
    refresh(id, ownedButton, cappedButton);
  }

  const detail = location.pathname.match(/^\/cats\/(\d+)/);
  const excludeTalentsInput = document.querySelector('input[name="exclude_talents"]:not([type="hidden"])');
  if (detail && excludeTalentsInput)
    setupDetail(Number(detail[1]), excludeTalentsInput);
})();