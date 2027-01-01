(() => {
    /**
   * Extracts the banner ID, date range, and name from a select option.
   *
   * @param option the banner select option
   * @return the parsed banner details
   */
  function parseBannerOption(option) {
    const [date, details] = option.textContent.trim().split(/: (.*)/s, 2);
    return {id: option.value, date, name: details.split(" - ", 1)[0]};
  }

    /**
   * Extracts track cells and metadata from a fetched banner document.
   *
   * @param doc the fetched banner document
   * @return the parsed banner page data
   */
  function parsePage(doc) {
    const cells = new Map([...doc.querySelectorAll("td.position.cat[onclick]")].map(cell => [cell.getAttribute("onclick").match(/pick\('([^']+)'/)[1], cell]));
    return {
      cells,
      rarityCounts: ["Rare:", "Super:", "Uber:", "Legendary:"].map(label => new Set([...doc.querySelectorAll('select[name="find"] optgroup[label="' + label + '"] option')].map(option => option.value)).size),
      hasGuaranteed: cells.has("1AG"),
      backtrack: [...doc.querySelector(".table td[colspan]").childNodes]
    };
  }

  AG.tracksParser = {parseBannerOption, parsePage};
})();