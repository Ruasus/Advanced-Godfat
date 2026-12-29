(() => {
  const {parser} = globalThis.GodfatMultiTrack;

  function makeCell(page, position, guaranteed) {
    const marker = guaranteed ? `${position}G` : position;
    const source = page.cells.get(marker);
    const cell = document.createElement("div");

    cell.className = "mte-cell";
    cell.dataset.banner = page.id;

    if (!source) {
      cell.classList.add("position", "cat");
      return cell;
    }

    cell.dataset.position = marker;
    cell.classList.add(...source.classList);

    const score = page.scores.get(`${marker}X`);

    if (score) {
      const element = document.createElement("div");
      element.className = `${score.className} mte-score`;
      element.dataset.position = `${marker}X`;
      element.innerHTML = score.innerHTML;
      cell.append(element);
    }

    const result = document.createElement("div");
    result.className = "mte-result";
    result.innerHTML = source.innerHTML;
    cell.append(result);

    const reroll = page.cells.get(guaranteed ? `${position}RG` : `${position}R`);

    if (reroll) {
      const element = document.createElement("div");
      element.className = `${reroll.className} mte-reroll`;
      element.dataset.position = parser.getPosition(reroll);
      element.innerHTML = reroll.innerHTML;
      cell.append(element);
    }

    return cell;
  }

  function makeColumn(page, part, label, guaranteed) {
    const column = document.createElement("div");
    const heading = document.createElement("div");

    column.className = `mte-column mte-column-${part}`;
    column.dataset.banner = page.id;
    heading.className = "mte-column-heading";
    heading.textContent = label;
    column.append(heading);

    for (let index = 1; index <= page.count; index++)
      column.append(makeCell(page, `${index}${part.endsWith("b") ? "B" : "A"}`, guaranteed));

    return column;
  }

  function makeBanner(page) {
    const banner = document.createElement("div");
    const heading = document.createElement("div");
    const columns = document.createElement("div");

    banner.className = "mte-banner";
    banner.dataset.banner = page.id;
    heading.className = "mte-banner-heading";
    heading.textContent = page.name;
    heading.title = page.id;
    columns.className = "mte-columns";
    columns.append(makeColumn(page, "a", "A", false));

    if (page.hasGuaranteed)
      columns.append(makeColumn(page, "guaranteed-a", "[G] A", true));

    columns.append(makeColumn(page, "b", "B", false));

    if (page.hasGuaranteed)
      columns.append(makeColumn(page, "guaranteed-b", "[G] B", true));

    banner.append(heading);

    if (page.backtrack) {
      const backtrack = document.createElement("div");
      backtrack.className = "mte-backtrack";
      backtrack.innerHTML = page.backtrack.innerHTML;
      banner.append(backtrack);
    }

    banner.append(columns);
    return banner;
  }

  function makeNoColumn(count) {
    const column = document.createElement("div");
    const heading = document.createElement("div");

    column.className = "mte-no-column";
    heading.className = "mte-shared-no";
    heading.textContent = "No.";
    column.append(heading);

    for (let index = 1; index <= count; index++) {
      const number = document.createElement("div");
      number.className = "mte-no";
      number.textContent = index;
      number.dataset.row = index;
      column.append(number);
    }

    return column;
  }

  globalThis.GodfatMultiTrack.elements = {makeBanner, makeNoColumn};
})();
