(() => {

  function getActiveEvents(eventSelect) {
    const today = new Date().toLocaleDateString("sv");

    return [...eventSelect.options].flatMap(({value, textContent}) => {
      textContent = textContent.trim();

      if (today < textContent.slice(0, 10) || today >= textContent.slice(13, 23))
        return [];

      return [{id: value, name: textContent.slice(25).split(" - ")[0]}];
    });
  }

  globalThis.GodfatMultiTrack.events = {getActiveEvents};
})();
