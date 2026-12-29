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

      if (!match) {
        hit("events.noMatch");
        return [];
      }

      if (match[1] > today || today >= match[2]) {
        hit("events.inactive");
        return [];
      }

      hit("events.active");
      if (/^\[[^\]]+\]/.test(match[3]))
        hit("events.prefixStripped");
      if (!match[3].replace(/^\[[^\]]+\]\s*/, "").split(/\s+-\s+/)[0].trim())
        hit("events.nameFallback");

      return [{
        id: option.value,
        name: match[3].replace(/^\[[^\]]+\]\s*/, "").split(/\s+-\s+/)[0].trim() || match[3]
      }];
    });
  }

  globalThis.GodfatMultiTrack.events = {getActiveEvents};
})();
