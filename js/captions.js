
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
      ? value : "center";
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
        settings.importantWordSize, 1.18, 1, 2
      )
    };
  }

  function getImportantWordIndex(words, importantWord) {
    const target = String(importantWord || "")
      .trim().toLocaleLowerCase();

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
      words, settings.importantWord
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
        ? `${layout.importantWordSize}em` : "1em";

      span.style.letterSpacing = `${layout.letterSpacing}px`;

      span.style.color = important
        ? (settings.importantWordColor || DEFAULTS.importantWordColor)
        : (settings.color || DEFAULTS.color);

      span.dataset.important = important ? "true" : "false";
    });

    applyPosition(container, settings.position);
  }

  function getTimingStart(timings, index) {
    const timing = timings?.find(item => Number(item.index) === index);

    if (!timing) return Infinity;

    const start = Number(timing.start);
    return Number.isFinite(start) ? start : Infinity;
  }

  function getPhraseStart(timings, index) {
    const phraseStartIndex = Math.floor(index / 3) * 3;
    return getTimingStart(timings, phraseStartIndex);
  }

  function playRevealAnimation(word, animation, important) {
    if (!word) return;

    word.getAnimations().forEach(item => item.cancel());

    word.style.animation = "none";
    word.style.opacity = "1";
    word.style.visibility = "visible";

    if (animation === "static" || animation === "none") {
      word.style.transform = "none";
      word.style.clipPath = "none";
      return;
    }

    if (important) {
      word.animate([
        {
          opacity: 0,
          clipPath: "inset(0 100% 0 0)",
          transform: "translateX(-13px) scale(.94)",
          filter: "blur(2px)"
        },
        {
          opacity: 1,
          clipPath: "inset(0 0 0 0)",
          transform: "translateX(3px) scale(1.1)",
          filter: "blur(0)"
        },
        {
          opacity: 1,
          clipPath: "inset(0 0 0 0)",
          transform: "translateX(0) scale(1)",
          filter: "blur(0)"
        }
      ], {
        duration: 800,
        easing: "cubic-bezier(.16,1,.3,1)",
        fill: "both"
      });

      return;
    }

    if (animation === "typewriter") {
      word.animate([
        {
          opacity: 0,
          clipPath: "inset(0 100% 0 0)",
          transform: "translateX(-5px)"
        },
        {
          opacity: 1,
          clipPath: "inset(0 0 0 0)",
          transform: "translateX(0)"
        }
      ], {
        duration: Math.max(350, word.textContent.length * 65),
        easing: "steps(" + Math.max(4, word.textContent.length) + ", end)",
        fill: "both"
      });

      return;
    }

    if (animation === "phrase-rise") {
      word.animate([
        {
          opacity: 0,
          transform: "translateY(24px)",
          filter: "blur(4px)"
        },
        {
          opacity: 1,
          transform: "translateY(0)",
          filter: "blur(0)"
        }
      ], {
        duration: 650,
        easing: "cubic-bezier(.16,1,.3,1)",
        fill: "both"
      });

      return;
    }

    word.animate([
      {
        opacity: 0,
        transform: "translateY(15px)",
        filter: "blur(3px)"
      },
      {
        opacity: 1,
        transform: "translateY(0)",
        filter: "blur(0)"
      }
    ], {
      duration: 480,
      easing: "cubic-bezier(.16,1,.3,1)",
      fill: "both"
    });
  }

  function revealWords(container, timings, elapsed, options = {}) {
    if (!container) return;

    const words = container.querySelectorAll(".caption-word");
    const position = Math.max(0, Number(elapsed) || 0);
    const settings = { ...DEFAULTS, ...options };
    const animation = settings.animation || "word-rise";

    words.forEach((word, index) => {
      const start = animation === "phrase-rise"
        ? getPhraseStart(timings, index)
        : getTimingStart(timings, index);

      const visible =
        animation === "static" ||
        animation === "none" ||
        position >= start;

      const wasRevealed = word.dataset.revealed === "true";

      if (visible && !wasRevealed) {
        word.dataset.revealed = "true";

        word.classList.remove("is-hidden");
        word.classList.add("is-revealed");

        playRevealAnimation(
          word,
          animation,
          word.dataset.important === "true"
        );
      } else if (!visible && wasRevealed) {
        word.dataset.revealed = "false";

        word.getAnimations().forEach(item => item.cancel());

        word.classList.remove(
          "is-revealed",
          "caption-important-enter"
        );

        word.classList.add("is-hidden");

        word.style.animation = "";
        word.style.opacity = "0";
        word.style.visibility = "hidden";
        word.style.transform = "";
        word.style.clipPath = "";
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

      word.getAnimations().forEach(item => item.cancel());

      word.classList.remove(
        "is-highlighted",
        "is-revealed",
        "caption-important-enter"
      );

      word.classList.add("is-hidden");

      word.style.animation = "";
      word.style.color = "";
      word.style.opacity = "0";
      word.style.visibility = "hidden";
      word.style.transform = "";
      word.style.clipPath = "";
    });
  }

  function estimateWordTimings(text, duration) {
    const words = tokenize(text);

    if (!words.length) return [];

    const safeDuration = Math.max(0.1, Number(duration) || 3);

    const totalWeight = words.reduce(
      (sum, word) => sum + Math.max(1, word.length), 0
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
        index: Number.isFinite(Number(item.index))
          ? Number(item.index) : index,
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
      .sort((a, b) => a.index - b.index);
  }

  function getActiveWord(timings, time) {
    if (!Array.isArray(timings) || !timings.length) return null;

    const position = Math.max(0, Number(time) || 0);

    return timings.find(item =>
      position >= item.start && position < item.end
    ) || null;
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
      const lines = block.split("\n")
        .map(line => line.trim())
        .filter(Boolean);

      const timeIndex = lines.findIndex(line => line.includes("-->"));
      if (timeIndex === -1) continue;

      const timeParts = lines[timeIndex].split("-->");
      if (timeParts.length !== 2) continue;

      const start = parseTimestamp(timeParts[0].trim().split(/\s+/)[0]);
      const end = parseTimestamp(timeParts[1].trim().split(/\s+/)[0]);

      const text = lines.slice(timeIndex + 1)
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
      ? position : "bottom";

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
          ? `${layout.importantWordSize}em` : "1em";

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
