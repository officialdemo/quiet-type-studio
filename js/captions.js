(() => {
  "use strict";

  const DEFAULTS = {
    animation: "word-rise",
    fontSize: 42,
    fontFamily: "'Poppins', sans-serif",
    color: "#ffffff",
    highlightColor: "#ffd43b",
    position: "bottom",
    alignment: "center",
    wordSpacing: 12,
    lineSpacing: 1.4
  };

  const FONT_OPTIONS = [
    { name: "Arial", value: "Arial, sans-serif" },
    { name: "Poppins", value: "'Poppins', sans-serif" },
    { name: "Montserrat", value: "'Montserrat', sans-serif" }
  ];

  function tokenize(text) {
    return String(text || "").match(/\S+/g) || [];
  }

  function createWordElements(container, text, options = {}) {
    if (!container) return;

    const settings = { ...DEFAULTS, ...options };
    const words = tokenize(text);

    container.replaceChildren();

    container.dataset.animation = settings.animation;
    container.dataset.position = settings.position;

    container.style.fontSize = `${settings.fontSize}px`;
    container.style.fontFamily = settings.fontFamily;
    container.style.color = settings.color;
    container.style.textAlign = settings.alignment;
    container.style.columnGap = `${settings.wordSpacing}px`;
    container.style.rowGap = `${settings.lineSpacing}em`;
    container.style.display = "flex";
    container.style.flexWrap = "wrap";
    container.style.justifyContent = settings.alignment;
    container.style.alignItems = "baseline";

    words.forEach((word, index) => {
      const span = document.createElement("span");

      span.className = "caption-word";
      span.textContent = word;
      span.dataset.wordIndex = String(index);

      container.append(span);
    });

    applyPosition(container, settings.position);
  }

  function highlightWord(
    container,
    wordIndex,
    color = DEFAULTS.highlightColor
  ) {
    if (!container) return;

    const words = container.querySelectorAll(".caption-word");

    words.forEach((word, index) => {
      const active = index === wordIndex;

      word.classList.toggle("is-highlighted", active);
      word.style.color = active ? color : "";
    });
  }

  function resetHighlight(container) {
    if (!container) return;

    container.querySelectorAll(".caption-word").forEach(word => {
      word.classList.remove("is-highlighted");
      word.style.color = "";
    });
  }

  function estimateWordTimings(text, duration) {
    const words = tokenize(text);
    if (!words.length) return [];

    const safeDuration = Math.max(0.1, Number(duration) || 3);

    const totalWeight = words.reduce(
      (sum, word) => sum + Math.max(1, word.length),
      0
    );

    let cursor = 0;

    return words.map((word, index) => {
      const weight = Math.max(1, word.length);
      const wordDuration = safeDuration * weight / totalWeight;

      const timing = {
        index,
        word,
        start: cursor,
        end: cursor + wordDuration
      };

      cursor += wordDuration;

      return timing;
    });
  }

  function getActiveWord(timings, time) {
    const position = Math.max(0, Number(time) || 0);

    return timings.find(item =>
      position >= item.start && position < item.end
    ) || null;
  }

  function applyPosition(container, position) {
    if (!container) return;

    container.classList.remove(
      "caption-top",
      "caption-center",
      "caption-bottom"
    );

    const allowed = ["top", "center", "bottom"];
    const safePosition = allowed.includes(position) ? position : "bottom";

    container.classList.add(`caption-${safePosition}`);
  }

  function updateStyle(container, options = {}) {
    if (!container) return;

    const settings = { ...DEFAULTS, ...options };

    container.style.fontFamily = settings.fontFamily;
    container.style.fontSize = `${settings.fontSize}px`;
    container.style.color = settings.color;
    container.style.columnGap = `${settings.wordSpacing}px`;
    container.style.rowGap = `${settings.lineSpacing}em`;
    container.style.textAlign = settings.alignment;
    container.style.justifyContent = settings.alignment;

    applyPosition(container, settings.position);
  }

  window.QuietTypeCaptions = {
    DEFAULTS,
    FONT_OPTIONS,
    tokenize,
    createWordElements,
    highlightWord,
    resetHighlight,
    estimateWordTimings,
    getActiveWord,
    applyPosition,
    updateStyle
  };
})();
