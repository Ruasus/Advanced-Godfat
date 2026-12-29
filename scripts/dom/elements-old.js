(() => {

  function makeReroll(source) {
    const reroll = document.createElement("div");
    const position = globalThis.GodfatMultiTrack.parser.getPosition(source);

    reroll.className = `${source.className} mte-reroll`;
    reroll.innerHTML = source.innerHTML;

    hit(position ? "elements.rerollPosition" : "elements.rerollNoPosition");
    if (position)
      reroll.dataset.position = position;

    return reroll;
  }

  function makeCell(page, position, isGuaranteed) {
    const source = isGuaranteed
      ? globalThis.GodfatMultiTrack.parser.getGuaranteedSource(page, position)
      : page.main.get(position);
    const cell = document.createElement("div");

    cell.className = "mte-cell";
    cell.dataset.banner = page.id;
    cell.dataset.part = isGuaranteed ? "guaranteed" : "main";

    if (!source) {
      hit("elements.cellNoSource");
      cell.dataset.position = position;
      return cell;
    }

    if (!globalThis.GodfatMultiTrack.parser.getPosition(source))
      hit("elements.cellPositionFallback");
    cell.dataset.position = globalThis.GodfatMultiTrack.parser.getPosition(source) || position;
    cell.classList.add(...source.classList);

    for (const attribute of source.attributes) {
      if (!["id", "onclick", "class"].includes(attribute.name)) {
        hit("elements.extraAttribute");
        cell.setAttribute(attribute.name, attribute.value);
      }
    }

    cell.innerHTML = source.innerHTML;

    const reroll = isGuaranteed
      ? page.guaranteedRerolls.get(position)
      : page.rerolls.get(position);

    if (reroll)
      hit("elements.cellReroll");
    if (reroll)
      cell.append(makeReroll(reroll));

    return cell;
  }

  function makeColumn(page, part, label, positions) {
    const column = document.createElement("div");
    const heading = document.createElement("div");

    column.className = `mte-column mte-column-${part}`;
    column.dataset.banner = page.id;
    column.dataset.part = part;
    heading.className = "mte-column-heading";
    heading.textContent = label;
    column.append(heading);

    for (const position of positions) {
      column.append(makeCell(page, position, part.startsWith("guaranteed-")));
    }

    return column;
  }

  function makeBanner(page) {
    const banner = document.createElement("div");
    const heading = document.createElement("div");
    const columns = document.createElement("div");
    const positionsA = [];
    const positionsB = [];

    banner.className = "mte-banner";
    banner.dataset.banner = page.id;
    heading.className = "mte-banner-heading";
    heading.textContent = page.name;
    heading.title = page.id;
    columns.className = "mte-columns";

    for (let index = 1; index <= page.count; index++) {
      positionsA.push(`${index}A`);
      positionsB.push(`${index}B`);
    }

    hit(page.hasGuaranteed ? "elements.bannerGuaranteed" : "elements.bannerNoGuaranteed");

    columns.append(makeColumn(page, "a", "A", positionsA));

    if (page.hasGuaranteed)
      columns.append(makeColumn(page, "guaranteed-a", "[G] A", positionsA));

    columns.append(makeColumn(page, "b", "B", positionsB));

    if (page.hasGuaranteed)
      columns.append(makeColumn(page, "guaranteed-b", "[G] B", positionsB));

    banner.append(heading, columns);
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
