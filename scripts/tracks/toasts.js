(() => {
  const DURATION = 200;
  const OFFSCREEN = "translateX(calc(100% + 16px))";
  const toasts = new Map();
  const container = Object.assign(document.createElement("div"), {className: "ag-toasts"});

            /**
   * Closes toast notifications whose IDs are not in the supplied list.
   *
   * @param ids the toast identifiers to keep
   */
  function keep(ids) {
    for (const id of toasts.keys())
      if (!ids.includes(id))
        close(id);
  }

  AG.toasts = {show, close, keep};
})();
