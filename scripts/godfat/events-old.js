(() => {

  function getActiveEvents(eventSelect) {
    const date = new Date();
    const today = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");

    return [...eventSelect.options].flatMap(option => {
      const match = option.textContent.replace(/\s+/g, " ").trim().match(
        /^(\d{4}-\d{2}-\d{2})\s~\s(\d{4}-\d{2}-\d{2}):\s(.*)$/
      );

      if (!match || match[1] > today || today >= match[2])
        return [];

      return [{
        id: option.value,
        name: match[3].replace(/^\[[^\]]+\]\s*/, "").split(/\s+-\s+/)[0].trim() || match[3]
      }];
    });
  }

  globalThis.GodfatMultiTrack.events = {getActiveEvents};
})();
