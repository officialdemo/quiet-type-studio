
(() => {
  "use strict";

  const DEFAULTS = {
    animation: "word-rise",
    fontSize: 42,
    fontFamily: "'Poppins', sans-serif",
    fontWeight: 700,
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

  function getAlignment(value) {
    const allowed = ["left", "center", "right"];
    return allowed.includes(value) ? value : "center";
  }

  function getNumber(value, fallback, min, max) {
    const number = Number(value);

    if (!Number.isFinite(number)) return fallback;

    return Math.min(max, Math.max(min, number));
  }

  function createWordElements(container, text, options = {}) {
    if (!container) return;

    const settings = { ...DEFAULTS, ...options };
    const cleanText = String(text || "");
    const words = tokenize(cleanText);

    const existingWords = container.querySelectorAll(".caption-word");

    // Reuse existing elements during playback.
    // This prevents the animation from restarting every frame.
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

        container.append(span);
      });

      container.dataset.captionText = cleanText;
    }

    container.dataset.animation = settings.animation || "word-rise";
    container.dataset.position = settings.position || "bottom";

    const alignment = getAlignment(settings.alignment);
    const fontSize = getNumber(settings.fontSize, 42, 8, 160);
    const wordSpacing = getNumber(settings.wordSpacing, 12, 0, 60);
    const lineSpacing = getNumber(settings.lineSpacing, 1.4, 0.8, 3);

    Object.assign(container.style, {
      display: "flex",
      flexWrap: "wrap",
      width: "100%",
      boxSizing: "border-box",
      justifyContent:
        alignment === "left" ? "flex-start" :
        alignment === "right" ? "flex-end" : "center",
      alignItems: "baseline",
      columnGap: `${wordSpacing}px`,
      rowGap: "0px",
      fontFamily: settings.fontFamily || DEFAULTS.fontFamily,
      fontSize: `${fontSize}px`,
      fontWeight: settings.fontWeight || 700,
      lineHeight: String(lineSpacing),
      color: settings.color || DEFAULTS.color,
      textAlign: alignment,
      overflowWrap: "anywhere"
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
      const active = index === Number(wordIndex);

      if (word.classList.contains("is-highlighted") !== active) {
        word.classList.toggle("is-highlighted", active);
      }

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

  // Fallback only. These are estimated timings, not speech detection.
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
    if (!Array.isArray(timings) || !timings.length) {
      return null;
    }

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

      const timeIndex = lines.findIndex(line =>
        line.includes("-->")
      );

      if (timeIndex === -1) continue;

      const timeParts = lines[timeIndex].split("-->");

      if (timeParts.length !== 2) continue;

      const start = parseTimestamp(
        timeParts[0].trim().split(/\s+/)[0]
      );

      const end = parseTimestamp(
        timeParts[1].trim().split(/\s+/)[0]
      );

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

    const allowed = ["top", "center", "bottom"];

    const safePosition = allowed.includes(position)
      ? position
      : "bottom";

    container.classList.add(`caption-${safePosition}`);
  }

  function updateStyle(container, options = {}) {
    if (!container) return;

    const settings = { ...DEFAULTS, ...options };

    const alignment = getAlignment(settings.alignment);
    const fontSize = getNumber(settings.fontSize, 42, 8, 160);
    const wordSpacing = getNumber(settings.wordSpacing, 12, 0, 60);
    const lineSpacing = getNumber(settings.lineSpacing, 1.4, 0.8, 3);

    Object.assign(container.style, {
      fontFamily: settings.fontFamily || DEFAULTS.fontFamily,
      fontSize: `${fontSize}px`,
      fontWeight: settings.fontWeight || 700,
      color: settings.color || DEFAULTS.color,
      columnGap: `${wordSpacing}px`,
      rowGap: "0px",
      lineHeight: String(lineSpacing),
      textAlign: alignment,
      justifyContent:
        alignment === "left" ? "flex-start" :
        alignment === "right" ? "flex-end" : "center"
    });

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
    normalizeWordTimings,
    getActiveWord,
    parseTimestamp,
    parseSubtitles,
    getActiveCue,
    applyPosition,
    updateStyle
  };
})();
