
(() => {
  "use strict";

  const DEFAULTS = {
    animation: "word-rise",
    fontSize: 42,
    fontFamily: "'Poppins', sans-serif",
    fontWeight: 700,
    color: "#ffffff",
    highlightColor: "#ffd43b",
    importantWordColor: "#ffd43b",
    position: "bottom",
    alignment: "center",
    wordSpacing: 12,
    letterSpacing: 0,
    lineSpacing: 1.4,
    importantWord: "",
    importantWordSize: 1.18
  };

  const FONT_OPTIONS = [
    { name: "Arial", value: "Arial, sans-serif" },
    { name: "Poppins", value: "'Poppins', sans-serif" },
    { name: "Montserrat", value: "'Montserrat', sans-serif" },
    { name: "Open Sans", value: "'Open Sans', sans-serif" },
    { name: "Inter", value: "'Inter', sans-serif" },
    { name: "Roboto", value: "'Roboto', sans-serif" },
    { name: "Anton", value: "'Anton', sans-serif" },
    { name: "Oswald", value: "'Oswald', sans-serif" }
  ];

  function tokenize(text) {
    return String(text || "").match(/\S+/g) || [];
  }

  function getAlignment(value) {
    return ["left", "center", "right"].includes(value)
      ? value
      : "center";
  }

  function getNumber(value, fallback, min, max) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, number));
  }

  function getLayoutSettings(settings = {}) {
    const fontSize = getNumber(settings.fontSize, 42, 8, 160);
    const lineSpacing = getNumber(settings.lineSpacing, 1.4, 0.8, 3);

    return {
      fontSize,
      lineSpacing,
      rowGap: Math.max(0, fontSize * (lineSpacing - 1)),
      wordSpacing: getNumber(settings.wordSpacing, 12, 0, 100),
      letterSpacing: getNumber(settings.letterSpacing, 0, -5, 30),
      importantWordSize: getNumber(
        settings.importantWordSize,
        1.18,
        1,
        2
      )
    };
  }

  function getImportantWordIndex(words, importantWord) {
    const target = String(importantWord || "").trim().toLocaleLowerCase();

    if (!target) return -1;

    return words.findIndex(word =>
      word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")
        .toLocaleLowerCase() === target
    );
  }

  function createWordElements(container, text, options = {}) {
    if (!container) return;

    const settings = { ...DEFAULTS, ...options };
    const cleanText = String(text || "");
    const words = tokenize(cleanText);

    let existingWords = container.querySelectorAll(".caption-word");

    const sameText =
      container.dataset.captionText === cleanText &&
      existingWords.length === words.length;

    if (!sameText) {
      container.replaceChildren();

      words.forEach((word, index) => {
        const span = document.createElement("span");

        span.className = "caption-word";
        span.textContent = word;
        span.dataset.wordIndex = String(index);
        span.dataset.revealed = "false";

        container.append(span);
      });

      container.dataset.captionText = cleanText;
    }

    existingWords = container.querySelectorAll(".caption-word");

    const layout = getLayoutSettings(settings);
    const alignment = getAlignment(settings.alignment);
    const importantIndex = getImportantWordIndex(
      words,
      settings.importantWord
    );

    container.dataset.animation = settings.animation || "word-rise";
    container.dataset.position = settings.position || "bottom";
    container.dataset.importantWord = settings.importantWord || "";

    Object.assign(container.style, {
      display: "flex",
      flexWrap: "wrap",
      width: "100%",
      boxSizing: "border-box",
      justifyContent:
        alignment === "left" ? "flex-start" :
        alignment === "right" ? "flex-end" : "center",
      alignItems: "baseline",
      columnGap: `${layout.wordSpacing}px`,
      rowGap: `${layout.rowGap}px`,
      fontFamily: settings.fontFamily || DEFAULTS.fontFamily,
      fontSize: `${layout.fontSize}px`,
      fontWeight: settings.fontWeight || 700,
      lineHeight: "1",
      color: settings.color || DEFAULTS.color,
      textAlign: alignment,
      overflowWrap: "anywhere"
    });

    existingWords.forEach((span, index) => {
      const important = index === importantIndex;

      span.classList.toggle("caption-important-word", important);

      span.style.fontSize = important
        ? `${layout.importantWordSize}em`
        : "1em";

      span.style.letterSpacing = `${layout.letterSpacing}px`;

      span.style.color = important
        ? (settings.importantWordColor || DEFAULTS.importantWordColor)
        : (settings.color || DEFAULTS.color);

      span.dataset.important = important ? "true" : "false";
    });

    applyPosition(container, settings.position);
  }

  function revealWords(container, timings, elapsed, options = {}) {
    if (!container) return;

    const words = container.querySelectorAll(".caption-word");
    const position = Math.max(0, Number(elapsed) || 0);
    const settings = { ...DEFAULTS, ...options };
    const animation = settings.animation || "word-rise";

    words.forEach((word, index) => {
      const timing = timings?.find(item => item.index === index);

      const start = timing
        ? Number(timing.start)
        : Infinity;

      const visible =
        animation === "static" ||
        animation === "none" ||
        position >= start;

      const wasRevealed = word.dataset.revealed === "true";

      if (visible && !wasRevealed) {
        word.dataset.revealed = "true";

        word.classList.remove(
          "is-hidden",
          "is-revealed",
          "caption-important-enter"
        );

        void word.offsetWidth;

        word.classList.add("is-revealed");

        if (word.dataset.important === "true") {
          word.classList.add("caption-important-enter");
        }
      } else if (!visible && wasRevealed) {
        word.dataset.revealed = "false";

        word.classList.remove(
          "is-revealed",
          "caption-important-enter"
        );

        word.classList.add("is-hidden");
      }

      if (!visible) {
        word.style.opacity = "0";
        word.style.visibility = "hidden";
      } else {
        word.style.opacity = "";
        word.style.visibility = "";
      }
    });
  }

  function highlightWord(container, wordIndex) {
    if (!container) return;

    const words = container.querySelectorAll(".caption-word");
    const activeIndex = Number(wordIndex);

    words.forEach((word, index) => {
      const visible = index <= activeIndex;

      word.dataset.revealed = visible ? "true" : "false";
      word.classList.toggle("is-revealed", visible);
      word.classList.toggle("is-hidden", !visible);

      word.style.opacity = visible ? "1" : "0";
      word.style.visibility = visible ? "visible" : "hidden";

      word.classList.remove("is-highlighted");
    });
  }

  function resetHighlight(container) {
    if (!container) return;

    container.querySelectorAll(".caption-word").forEach(word => {
      word.dataset.revealed = "false";

      word.classList.remove(
        "is-highlighted",
        "is-revealed",
        "caption-important-enter"
      );

      word.classList.add("is-hidden");

      word.style.color = "";
      word.style.opacity = "0";
      word.style.visibility = "hidden";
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
        end: cursor + wordDuration,
        source: "estimated"
      };

      cursor += wordDuration;
      return timing;
    });
  }

  function normalizeWordTimings(items) {
    if (!Array.isArray(items)) return [];

    return items
      .map((item, index) => ({
        index,
        word: String(item.word || item.text || "").trim(),
        start: Number(item.start),
        end: Number(item.end),
        source: item.source || "provided"
      }))
      .filter(item =>
        item.word &&
        Number.isFinite(item.start) &&
        Number.isFinite(item.end) &&
        item.start >= 0 &&
        item.end > item.start
      )
      .sort((a, b) => a.start - b.start)
      .map((item, index) => ({ ...item, index }));
  }

  function getActiveWord(timings, time) {
    if (!Array.isArray(timings) || !timings.length) return null;

    const position = Math.max(0, Number(time) || 0);

    let low = 0;
    let high = timings.length - 1;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const item = timings[mid];

      if (position < item.start) {
        high = mid - 1;
      } else if (position >= item.end) {
        low = mid + 1;
      } else {
        return item;
      }
    }

    return null;
  }

  function parseTimestamp(value) {
    const match = String(value).trim().match(
      /^(?:(\d{1,2}):)?(\d{2}):(\d{2})[,.](\d{3})$/
    );

    if (!match) return NaN;

    const hours = Number(match[1] || 0);
    const minutes = Number(match[2]);
    const seconds = Number(match[3]);
    const milliseconds = Number(match[4]);

    return (
      hours * 3600 +
      minutes * 60 +
      seconds +
      milliseconds / 1000
    );
  }

  function parseSubtitles(source) {
    const input = String(source || "")
      .replace(/\r/g, "")
      .replace(/^WEBVTT[^\n]*\n/, "");

    const blocks = input.split(/\n\s*\n/);
    const cues = [];

    for (const block of blocks) {
      const lines = block
        .split("\n")
        .map(line => line.trim())
        .filter(Boolean);

      const timeIndex = lines.findIndex(line => line.includes("-->"));

      if (timeIndex === -1) continue;

      const timeParts = lines[timeIndex].split("-->");
      if (timeParts.length !== 2) continue;

      const start = parseTimestamp(timeParts[0].trim().split(/\s+/)[0]);
      const end = parseTimestamp(timeParts[1].trim().split(/\s+/)[0]);

      const text = lines
        .slice(timeIndex + 1)
        .join(" ")
        .replace(/<[^>]*>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .trim();

      if (
        Number.isFinite(start) &&
        Number.isFinite(end) &&
        end > start &&
        text
      ) {
        cues.push({ start, end, text });
      }
    }

    return cues.sort((a, b) => a.start - b.start);
  }

  function getActiveCue(cues, time) {
    const position = Math.max(0, Number(time) || 0);

    return (cues || []).find(cue =>
      position >= cue.start && position < cue.end
    ) || null;
  }

  function applyPosition(container, position) {
    if (!container) return;

    container.classList.remove(
      "caption-top",
      "caption-center",
      "caption-bottom"
    );

    const safePosition = ["top", "center", "bottom"].includes(position)
      ? position
      : "bottom";

    container.classList.add(`caption-${safePosition}`);
  }

  function updateStyle(container, options = {}) {
    if (!container) return;

    const settings = { ...DEFAULTS, ...options };
    const alignment = getAlignment(settings.alignment);
    const layout = getLayoutSettings(settings);

    Object.assign(container.style, {
      fontFamily: settings.fontFamily || DEFAULTS.fontFamily,
      fontSize: `${layout.fontSize}px`,
      fontWeight: settings.fontWeight || 700,
      color: settings.color || DEFAULTS.color,
      columnGap: `${layout.wordSpacing}px`,
      rowGap: `${layout.rowGap}px`,
      lineHeight: "1",
      textAlign: alignment,
      justifyContent:
        alignment === "left" ? "flex-start" :
        alignment === "right" ? "flex-end" : "center"
    });

    container.querySelectorAll(".caption-word").forEach(word => {
      word.style.letterSpacing = `${layout.letterSpacing}px`;
      word.style.fontSize =
        word.dataset.important === "true"
          ? `${layout.importantWordSize}em`
          : "1em";

      word.style.color = word.dataset.important === "true"
        ? (settings.importantWordColor || DEFAULTS.importantWordColor)
        : (settings.color || DEFAULTS.color);
    });

    applyPosition(container, settings.position);
  }

  window.QuietTypeCaptions = {
    DEFAULTS,
    FONT_OPTIONS,
    tokenize,
    getLayoutSettings,
    getImportantWordIndex,
    createWordElements,
    revealWords,
    highlightWord,
    resetHighlight,
    estimateWordTimings,
    normalizeWordTimings,
    getActiveWord,
    parseTimestamp,
    parseSubtitles,
    getActiveCue,
    applyPosition,
    updateStyle
  };
})();
