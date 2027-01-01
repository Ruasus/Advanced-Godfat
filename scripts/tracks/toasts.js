(() => {
  const DURATION = 200;
  const OFFSCREEN = "translateX(calc(100% + 16px))";
  const toasts = new Map();
  const container = Object.assign(document.createElement("div"), {className: "ag-toasts"});

  // Moves the other toasts smoothly to where `change` puts them.
  /**
   * Animate the vertical movement of existing toast notifications.
   * @param {*} change
   * @param {*} easing
   * @returns {*}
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

   * Create and display a toast notification element.

   * @param {*} id

   * @returns {*}

   */

  function create(id) {
    const node = Object.assign(document.createElement("div"), {className: "ag-toast"});
    node.append(document.createElement("span"), Object.assign(document.createElement("button"), {type: "button", title: "Close", textContent: "✕"}));
    node.onmouseenter = () => node.timer?.pause();
    node.onmouseleave = () => node.timer?.play();
    toasts.set(id, node);
    if (!container.isConnected)
      document.body.append(container);
    shift(() => container.append(node), "ease-out");
    node.animate({transform: [OFFSCREEN, "none"], opacity: [0, 1]}, {duration: DURATION, delay: container.childElementCount > 1 ? DURATION : 0, easing: "ease-out", fill: "backwards"});
    return node;
  }

  // With `cancel` the toast stays until the work ends; without it, it closes after 5s, paused on hover.
  /**
   * Display a toast message and optionally attach a cancellation action.
   * @param {*} id
   * @param {*} text
   * @param {*} cancel
   * @returns {*}
   */
  function show(id, text, cancel) {
    const node = toasts.get(id) ?? create(id);
    node.firstChild.textContent = text;
    node.lastChild.onclick = () => {
      close(id);
      cancel?.();
    };
    stopTimer(node);
    if (!cancel) {
      // An empty animation is a countdown that can pause and resume.
      node.timer = node.animate([], {duration: 5000});
      node.timer.onfinish = () => close(id);
      if (node.matches(":hover"))
        node.timer.pause();
    }
  }

  /**

   * Cancel and clear a toast's auto-close timer.

   * @param {*} node

   * @returns {*}

   */

  function stopTimer(node) {
    node.timer?.cancel();
    node.timer = null;
  }

  /**

   * Close and remove a toast notification.

   * @param {*} id

   * @returns {*}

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

   * Close toast notifications whose IDs are not in the supplied list.

   * @param {*} ids

   * @returns {*}

   */

  function keep(ids) {
    for (const id of toasts.keys())
      if (!ids.includes(id))
        close(id);
  }

  AG.toasts = {show, close, keep};
})();
