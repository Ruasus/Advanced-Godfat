(() => {
  function getPosition(cell) {
    return cell.getAttribute("onclick").split("'")[1];
  }

  function parsePage(doc, event) {
    const cells = new Map([...doc.querySelectorAll("td.position.cat[onclick]")]
      .map(cell => [getPosition(cell), cell]));
    const scores = new Map([...doc.querySelectorAll("td.position.score[onclick]")]
      .map(cell => [getPosition(cell), cell]));
    const backtrack = [...doc.querySelectorAll('td[colspan="3"]')]
      .find(cell => cell.textContent.includes("Backtrack"));

    let count = 0;
    let alternateCount = 0;

    while (cells.has(`${count + 1}A`))
      count++;

    while (cells.has(`${alternateCount + 1}B`))
      alternateCount++;

    if (!count)
      throw new Error(`${event.id}: no track positions`);

    if (count !== alternateCount)
      throw new Error(`${event.id}: A/B track counts do not match (${count}/${alternateCount})`);

    return {
      ...event,
      cells,
      scores,
      backtrack,
      count,
      hasGuaranteed: Boolean(cells.get("1AG")?.querySelector('a[href*="/tracks"]'))
    };
  }

  globalThis.GodfatMultiTrack.parser = {getPosition, parsePage};
})();
