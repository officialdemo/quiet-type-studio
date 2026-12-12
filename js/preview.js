
(() => {
  "use strict";

  let scenes = [];
  let currentIndex = 0;
  let timer = null;
  let playing = false;
  let sceneStartedAt = 0;
  let elapsedBeforeScene = 0;

  let elements = {};

  function initialize(options = {}) {
    elements = {
      frame: document.querySelector("#preview-frame"),
      image: document.querySelector("#preview-image"),
      caption: document.querySelector("#caption-preview"),
      time: document.querySelector("#preview-time"),
      play: document.querySelector("#play-button"),
      ...options
    };

    return true;
  }

  function setScenes(nextScenes) {
    scenes = Array.isArray(nextScenes) ? nextScenes : [];
    currentIndex = Math.min(currentIndex, Math.max(0, scenes.length - 1));
    render();
  }

  function getCurrentScene() {
    return scenes[currentIndex] || null;
  }

  function getTotalDuration() {
    return scenes.reduce(
      (sum, scene) => sum + Math.max(0.1, Number(scene.duration) || 3),
      0
    );
  }

  function getElapsedBefore(index) {
    return scenes.slice(0, index).reduce(
      (sum, scene) => sum + Math.max(0.1, Number(scene.duration) || 3),
      0
    );
  }

  function render() {
    const scene = getCurrentScene();

    if (!scene) return;

    if (elements.caption) {
      if (window.QuietTypeCaptions) {
        window.QuietTypeCaptions.createWordElements(
          elements.caption,
          scene.caption || "",
          scene.captionSettings || {}
        );
      } else {
        elements.caption.textContent = scene.caption || "";
      }
    }

    if (elements.image) {
      elements.image.replaceChildren();

      if (scene.imageData) {
        const img = document.createElement("img");
        img.src = scene.imageData;
        img.alt = "Scene visual";
        img.className = `scene-preview-image motion-${scene.motion || "none"}`;
        elements.image.append(img);
      } else {
        const placeholder = document.createElement("span");
        placeholder.className = "placeholder-symbol";
        placeholder.textContent = "✳";
        elements.image.append(placeholder);
      }
    }

    if (elements.time) {
      const start = getElapsedBefore(currentIndex);
      const total = getTotalDuration();

      elements.time.textContent =
        `${formatTime(start)} / ${formatTime(total)}`;
    }
  }

  function formatTime(seconds) {
    const value = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(value / 60);
    const remaining = Math.floor(value % 60);

    return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
  }

  function selectScene(index) {
    if (index < 0 || index >= scenes.length) return;

    currentIndex = index;
    render();
  }

  function play() {
    if (playing || !scenes.length) return;

    playing = true;
    sceneStartedAt = Date.now();
    elapsedBeforeScene = 0;

    if (elements.play) elements.play.textContent = "Ⅱ";

    tick();
  }

  function tick() {
    if (!playing) return;

    const scene = getCurrentScene();

    if (!scene) {
      stop();
      return;
    }

    const duration = Math.max(0.1, Number(scene.duration) || 3);
    const elapsed = (Date.now() - sceneStartedAt) / 1000;

    if (window.QuietTypeCaptions) {
      const timings = window.QuietTypeCaptions.estimateWordTimings(
        scene.caption || "",
        duration
      );

      const active = window.QuietTypeCaptions.getActiveWord(
        timings,
        elapsed
      );

      if (active) {
        window.QuietTypeCaptions.highlightWord(
          elements.caption,
          active.index
        );
      } else {
        window.QuietTypeCaptions.resetHighlight(elements.caption);
      }
    }

    if (elapsed >= duration) {
      if (currentIndex >= scenes.length - 1) {
        stop();
        return;
      }

      currentIndex++;
      sceneStartedAt = Date.now();
      elapsedBeforeScene += duration;

      render();
    }

    timer = requestAnimationFrame(tick);
  }

  function pause() {
    playing = false;

    if (timer) cancelAnimationFrame(timer);
    timer = null;

    if (elements.play) elements.play.textContent = "▶";
  }

  function stop() {
    pause();
    currentIndex = 0;
    render();
  }

  function toggle() {
    if (playing) pause();
    else play();
  }

  function destroy() {
    stop();
    scenes = [];
    elements = {};
  }

  window.QuietTypePreview = {
    initialize,
    setScenes,
    getCurrentScene,
    getTotalDuration,
    selectScene,
    render,
    play,
    pause,
    stop,
    toggle,
    destroy
  };
})();
