(() => {

  function getPosition(cell) {
    return cell.getAttribute("onclick").split("'")[1];
  }

  function parsePage(doc, event) {
    const cells = new Map([...doc.querySelectorAll("td.position.cat[onclick]")]
      .map(cell => [getPosition(cell), cell]));

    let count = 0;
    while (cells.has(`${count + 1}A`) && cells.has(`${count + 1}B`))
      count++;

    if (!count)
      throw new Error(`${event.id}: no track positions`);

    return {...event, cells, count, hasGuaranteed: cells.has("1AG")};
  }

  globalThis.GodfatMultiTrack.parser = {
    getPosition,
    parsePage
  };
})();
