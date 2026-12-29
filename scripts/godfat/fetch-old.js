(() => {

  async function fetchDocument(url) {
    const response = await fetch(url, {
      credentials: "same-origin"
    });

    if (!response.ok)
      throw new Error(`HTTP ${response.status}: ${url}`);

    return new DOMParser().parseFromString(
      await response.text(),
      "text/html"
    );
  }

  globalThis.GodfatMultiTrack.fetch = {fetchDocument};
})();
