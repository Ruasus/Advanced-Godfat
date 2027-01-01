(() => {
  const DURATION = 200;
  const OFFSCREEN = "translateX(calc(100% + 16px))";
  const toasts = new Map();
  const container = Object.assign(document.createElement("div"), {className: "ag-toasts"});

    /**
   * Animates the vertical movement of existing toast notifications.
   *
   * @param change the DOM update to perform
   * @param easing the easing function for the animation
   */
  function shift(change, easing) {
    const tops = new Map([...container.children].map(node => [node, node.getBoundingClientRect().top]));
    change();
    for (const [node, top] of tops) {
      const offset = top - node.getBoundingClientRect().top;
      if (node.isConnected && offset)
        node.animate({translate: ["0 " + offset + "px", "0 0"]}, {duration: DURATION, easing});
    }
  }

    /**
   * Displays a toast message and optionally attaches a cancellation action.
   *
   * @param id the toast identifier
   * @param text the message to display
   * @param cancel the optional cancellation action
   */
  function show(id, text, cancel) {
    let node = toasts.get(id);
    if (!node) {
      node = Object.assign(document.createElement("div"), {className: "ag-toast"});
      node.append(document.createElement("span"), Object.assign(document.createElement("button"), {type: "button", title: "Close", textContent: "✕"}));
      node.onmouseenter = () => node.timer?.pause();
      node.onmouseleave = () => node.timer?.play();
      toasts.set(id, node);
      if (!container.isConnected)
        document.body.append(container);
      shift(() => container.append(node), "ease-out");
      node.animate({transform: [OFFSCREEN, "none"], opacity: [0, 1]}, {duration: DURATION, delay: container.childElementCount > 1 ? DURATION : 0, easing: "ease-out", fill: "backwards"});
    }
    node.firstChild.textContent = text;
    node.lastChild.onclick = () => {
      close(id);
      cancel?.();
    };
    stopTimer(node);
    if (!cancel) {
      node.timer = node.animate([], {duration: 5000});
      node.timer.onfinish = () => close(id);
      if (node.matches(":hover"))
        node.timer.pause();
    }
  }

    /**
   * Cancels and clears a toast's auto-close timer.
   *
   * @param node the toast element
   */
  function stopTimer(node) {
    node.timer?.cancel();
    node.timer = null;
  }

    /**
   * Closes and removes a toast notification.
   *
   * @param id the toast identifier
   */
  function close(id) {
    const node = toasts.get(id);
    if (!node)
      return;
    toasts.delete(id);
    stopTimer(node);
    node.animate({transform: ["none", OFFSCREEN], opacity: [1, 0]}, {duration: DURATION, easing: "ease-in", fill: "forwards"}).onfinish = () => shift(() => node.remove(), "ease-in");
  }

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
