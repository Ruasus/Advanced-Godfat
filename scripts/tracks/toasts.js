(() => {
  const DURATION = 200;
  const OFFSCREEN = "translateX(calc(100% + 16px))";
  const toasts = new Map();
  const container = Object.assign(document.createElement("div"), {className: "ag-toasts"});

  // Moves the other toasts smoothly to where `change` puts them.
  function shift(change, easing) {
    const tops = new Map([...container.children].map(node => [node, node.getBoundingClientRect().top]));
    change();
    for (const [node, top] of tops) {
      const offset = top - node.getBoundingClientRect().top;
      if (node.isConnected && offset)
        node.animate({translate: ["0 " + offset + "px", "0 0"]}, {duration: DURATION, easing});
    }
  }

  function create(id) {
    const node = Object.assign(document.createElement("div"), {className: "ag-toast"});
    node.append(document.createElement("span"), Object.assign(document.createElement("button"), {type: "button", title: "Close", textContent: "✕"}));
    toasts.set(id, node);
    if (!container.isConnected)
      document.body.append(container);
    shift(() => container.append(node), "ease-out");
    node.animate({transform: [OFFSCREEN, "none"]}, {duration: DURATION, delay: container.childElementCount > 1 ? DURATION : 0, easing: "ease-out", fill: "backwards"});
    return node;
  }

  // With `cancel` the toast stays until the work ends; without it, it closes after 3s.
  function show(id, text, cancel) {
    const node = toasts.get(id) ?? create(id);
    node.firstChild.textContent = text;
    node.lastChild.onclick = () => {
      close(id);
      cancel?.();
    };
    clearTimeout(node.timer);
    if (!cancel)
      node.timer = setTimeout(close, 3000, id);
  }

  function close(id) {
    const node = toasts.get(id);
    if (!node)
      return;
    toasts.delete(id);
    clearTimeout(node.timer);
    node.animate({transform: ["none", OFFSCREEN]}, {duration: DURATION, easing: "ease-in", fill: "forwards"}).onfinish = () => shift(() => node.remove(), "ease-in");
  }

  function keep(ids) {
    for (const id of toasts.keys())
      if (!ids.includes(id))
        close(id);
  }

  AG.toasts = {show, close, keep};
})();
