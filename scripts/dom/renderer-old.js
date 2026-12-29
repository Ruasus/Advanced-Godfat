(() => {

  function render(view, pages) {
    view.replaceChildren(
      globalThis.GodfatMultiTrack.elements.makeNoColumn(pages[0].count),
      ...pages.map(globalThis.GodfatMultiTrack.elements.makeBanner)
    );
  }

  globalThis.GodfatMultiTrack.dom = {render};
})();
