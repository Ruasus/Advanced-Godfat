(() => {
  function getActiveEvents() {
    const today = new Date().toLocaleDateString("sv");
    return [...document.querySelector("#event_select").options].flatMap(({value, textContent}) => {
      textContent = textContent.trim();
      if (today < textContent.slice(0, 10) || today >= textContent.slice(13, 23))
        return [];
      return [{id: value, name: textContent.slice(25).split(" - ")[0]}];
    });
  }
})();