(() => {

  async function fetchDocument(url) {
    const response = await fetch(url, {
      credentials: "same-origin"
    });

    hit(response.redirected ? "fetch.redirected" : "fetch.direct");

    if (!response.ok) {
      hit("fetch.httpError");
      throw new Error(`HTTP ${response.status}: ${url}`);
    }

    return new DOMParser().parseFromString(
      await response.text(),
      "text/html"
    );
  }

  globalThis.GodfatMultiTrack.fetch = {fetchDocument};
})();
