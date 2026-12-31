(() => {
  function parseBannerOption(option) {
    const [date, details] = option.textContent.trim().split(": ", 2);
    return {id: option.value, date, name: details.split(" - ", 1)[0]};
  }

  function parsePage(doc) {
    const cells = new Map([...doc.querySelectorAll("td.position.cat[onclick]")]
      .map(cell => [cell.getAttribute("onclick").match(/pick\('([^']+)'/)[1], cell]));
    const rarityCounts = ["Rare:", "Super:", "Uber:", "Legendary:"].map(label => new Set(
      [...doc.querySelectorAll('select[name="find"] optgroup[label="' + label + '"] option')]
        .map(option => option.value)).size);

    return {
      cells,
      rarityCounts,
      hasGuaranteed: cells.has("1AG"),
      backtrack: [...(doc.querySelector(".table td[colspan]")?.childNodes ?? [])]
    };
  }

  globalThis.GMT ??= {};
  GMT.tracksParser = {parseBannerOption, parsePage};
})();
