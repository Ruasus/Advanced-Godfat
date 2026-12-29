(() => {

  function getPosition(cell) {
    return cell?.getAttribute("onclick")
      ?.match(/pick\(\s*['"]([^'"]+)['"]/)?.[1] || null;
  }

  function getGuaranteedSource(page, position) {
    const explicit = page.guaranteed.get(position);

    if (explicit)
      return explicit;

    const sibling = page.main.get(position)?.nextElementSibling;

    return sibling?.matches("td.position.cat")
      ? sibling
      : null;
  }

  function parsePage(doc, event) {
    const main = new Map();
    const rerolls = new Map();
    const guaranteed = new Map();
    const guaranteedRerolls = new Map();
    const cells = new Map();

    for (const cell of doc.querySelectorAll(
      "td.position.cat[onclick]"
    )) {
      const marker = getPosition(cell);

      if (!marker)
        continue;

      cells.set(marker, cell);

      const match = marker.match(/^(\d+)([AB])(.*)$/);

      if (!match)
        continue;

      const position = `${match[1]}${match[2]}`;
      const suffix = match[3];

      if (!suffix)
        main.set(position, cell);
      else if (suffix.includes("G") && suffix.includes("R"))
        guaranteedRerolls.set(position, cell);
      else if (suffix.includes("G"))
        guaranteed.set(position, cell);
      else if (suffix.includes("R"))
        rerolls.set(position, cell);
    }

    if (!main.size || main.size % 2 !== 0)
      throw new Error(`${event.id}: invalid track positions (${main.size})`);

    return {
      ...event,
      main,
      rerolls,
      guaranteed,
      guaranteedRerolls,
      cells,
      count: main.size / 2,
      hasGuaranteed: [...main.keys()].some(position =>
        getGuaranteedSource({main, guaranteed}, position)
          ?.querySelector('a[href*="/tracks"]')
      )
    };
  }

  globalThis.GodfatMultiTrack.parser = {
    getPosition,
    getGuaranteedSource,
    parsePage
  };
})();
