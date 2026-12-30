(() => {
  const ownedInputs = [...document.querySelectorAll('input[name="t"]')];
  if (!ownedInputs.length)
    return;

  const maxedInputs = new Map();
  let maxed;

  function save() {
    return GMTStorage.saveMaxed(maxed);
  }

  function onOwnedChange(event) {
    const input = event.target;
    if (input.name !== "t" || input.checked)
      return;

    const id = Number(input.value);
    if (!maxed.delete(id))
      return;

    event.stopImmediatePropagation();
    save().then(() => input.dispatchEvent(new Event("change", {bubbles: true})));
  }

  async function setup() {
    maxed = await GMTStorage.loadMaxed();

    for (const owned of ownedInputs) {
      const id = Number(owned.value);
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "gmt-maxed";
      checkbox.title = "Maxxed";
      checkbox.checked = maxed.has(id) && owned.checked;

      if (!owned.checked)
        maxed.delete(id);

      maxedInputs.set(id, checkbox);
      owned.after(checkbox);

      checkbox.addEventListener("change", async () => {
        if (checkbox.checked) {
          maxed.add(id);
          if (!owned.checked) {
            owned.checked = true;
            await save();
            owned.dispatchEvent(new Event("change", {bubbles: true}));
            return;
          }
        } else {
          maxed.delete(id);
        }
        await save();
      });
    }

    document.querySelector("form").addEventListener("change", onOwnedChange, true);
    await save();
  }

  setup();
})();
