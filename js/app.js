
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];

  const STORAGE_KEY = "quiet-type-studio-project-v1";

  const el = {
    title: $("#project-title"),
    undo: $("#undo-button"),
    export: $("#export-button"),
    add: $("#add-scene-button"),
    caption: $("#scene-caption"),
    duration: $("#scene-duration"),
    animation: $("#caption-animation"),
    image: $("#scene-image"),
    motion: $("#image-motion"),
    frame: $("#preview-frame"),
    previewImage: $("#preview-image"),
    previewCaption: $("#caption-preview"),
    previewTime: $("#preview-time"),
    previewFormat: $("#preview-format"),
    visualTrack: $("#visual-track"),
    voiceTrack: $("#voice-track"),
    musicTrack: $("#music-track"),
    play: $("#play-button"),
    previous: $("#previous-scene"),
    next: $("#next-scene")
  };

  const createScene = (number) => ({
    id: `scene-${Date.now()}-${number}`,
    name: `Scene ${number}`,
    caption: "",
    duration: 3,
    animation: "word-rise",
    motion: "none",
    imageData: ""
  });

  const state = {
    scenes: [createScene(1)],
    selectedId: null,
    format: "9:16",
    playing: false,
    playTimer: null,
    history: [],
    projectTitle: "Untitled project"
  };

  state.selectedId = state.scenes[0].id;

  function currentScene() {
    return state.scenes.find(s => s.id === state.selectedId) || state.scenes[0];
  }

  function saveHistory() {
    state.history.push(JSON.stringify({
      scenes: state.scenes,
      selectedId: state.selectedId,
      format: state.format,
      projectTitle: state.projectTitle
    }));

    if (state.history.length > 30) state.history.shift();
    el.undo.disabled = state.history.length === 0;
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        scenes: state.scenes,
        selectedId: state.selectedId,
        format: state.format,
        projectTitle: state.projectTitle
      }));
    } catch (error) {
      console.warn("Local save failed:", error);
    }
  }

  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");

      if (!saved || !Array.isArray(saved.scenes) || !saved.scenes.length) return;

      state.scenes = saved.scenes;
      state.selectedId = saved.selectedId || saved.scenes[0].id;
      state.format = saved.format === "16:9" ? "16:9" : "9:16";
      state.projectTitle = saved.projectTitle || "Untitled project";
    } catch (error) {
      console.warn("Restore failed:", error);
    }
  }

  function totalDuration() {
    return state.scenes.reduce(
      (sum, scene) => sum + (Number(scene.duration) || 0),
      0
    );
  }

  function timeLabel(seconds) {
    const value = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(value / 60);
    const secs = Math.floor(value % 60);

    return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function renderCaption(scene) {
    el.previewCaption.textContent =
      scene.caption.trim() || "Your captions will appear here";

    el.previewCaption.dataset.animation = scene.animation;
  }

  function renderImage(scene) {
    el.previewImage.replaceChildren();

    if (scene.imageData) {
      const image = document.createElement("img");

      image.src = scene.imageData;
      image.alt = "Scene visual";
      image.className = `scene-preview-image motion-${scene.motion}`;

      el.previewImage.append(image);
      el.previewImage.classList.add("has-image");
    } else {
      el.previewImage.classList.remove("has-image");

      const symbol = document.createElement("span");
      symbol.className = "placeholder-symbol";
      symbol.textContent = "✳";

      const label = document.createElement("span");
      label.textContent = "Scene visual preview";

      el.previewImage.append(symbol, label);
    }
  }

  function renderTimeline() {
    el.visualTrack.replaceChildren();

    if (!state.scenes.length) {
      const empty = document.createElement("div");
      empty.className = "empty-track";
      empty.textContent = "Add a scene to begin";
      el.visualTrack.append(empty);
    } else {
      state.scenes.forEach((scene, index) => {
        const clip = document.createElement("button");

        clip.type = "button";
        clip.className = "scene-clip";
        clip.textContent = `${index + 1}. ${scene.name}`;
        clip.title = `${scene.name} · ${scene.duration} sec`;

        if (scene.id === state.selectedId) {
          clip.classList.add("is-selected");
        }

        clip.addEventListener("click", () => selectScene(scene.id));
        el.visualTrack.append(clip);
      });
    }

    el.voiceTrack.innerHTML =
      '<div class="empty-track">Add a voiceover to begin</div>';

    el.musicTrack.innerHTML =
      '<div class="empty-track">Background music track</div>';
  }

  function renderFormat() {
    const landscape = state.format === "16:9";

    el.frame.classList.toggle("landscape", landscape);
    el.frame.classList.toggle("portrait", !landscape);

    el.previewFormat.textContent = state.format;

    $$("[data-format]").forEach(button => {
      button.classList.toggle(
        "is-selected",
        button.dataset.format === state.format
      );
    });
  }

  function renderInspector() {
    const scene = currentScene();
    if (!scene) return;

    el.caption.value = scene.caption;
    el.duration.value = scene.duration;
    el.animation.value = scene.animation;
    el.motion.value = scene.motion;
    el.image.value = "";

    renderCaption(scene);
    renderImage(scene);
  }

  function render() {
    const scene = currentScene();

    if (!scene) return;

    el.title.textContent = state.projectTitle;

    renderFormat();
    renderInspector();
    renderTimeline();

    const index = state.scenes.findIndex(
      item => item.id === state.selectedId
    );

    const elapsed = state.scenes
      .slice(0, Math.max(0, index))
      .reduce((sum, item) => sum + Number(item.duration || 0), 0);

    el.previewTime.textContent =
      `${timeLabel(elapsed)} / ${timeLabel(totalDuration())}`;

    persist();
  }

  function selectScene(id) {
    stopPlayback();
    state.selectedId = id;
    render();
  }

  function addScene() {
    saveHistory();

    const scene = createScene(state.scenes.length + 1);

    state.scenes.push(scene);
    state.selectedId = scene.id;

    render();
  }

  function updateScene(key, value) {
    const scene = currentScene();
    if (!scene) return;

    saveHistory();
    scene[key] = value;

    render();
  }

  function undo() {
    const snapshot = state.history.pop();
    if (!snapshot) return;

    const previous = JSON.parse(snapshot);

    state.scenes = previous.scenes;
    state.selectedId = previous.selectedId;
    state.format = previous.format;
    state.projectTitle = previous.projectTitle;

    el.undo.disabled = state.history.length === 0;

    render();
  }

  function moveScene(direction) {
    const index = state.scenes.findIndex(
      scene => scene.id === state.selectedId
    );

    const nextIndex = index + direction;

    if (nextIndex < 0 || nextIndex >= state.scenes.length) return;

    selectScene(state.scenes[nextIndex].id);
  }

  function stopPlayback() {
    state.playing = false;

    if (state.playTimer) {
      clearTimeout(state.playTimer);
      state.playTimer = null;
    }

    el.play.textContent = "▶";
    el.play.setAttribute("aria-label", "Play preview");
  }

  function playScene() {
    if (state.playing) {
      stopPlayback();
      return;
    }

    state.playing = true;
    el.play.textContent = "Ⅱ";

    function advance() {
      if (!state.playing) return;

      const index = state.scenes.findIndex(
        scene => scene.id === state.selectedId
      );

      if (index >= state.scenes.length - 1) {
        stopPlayback();
        return;
      }

      state.selectedId = state.scenes[index + 1].id;
      render();

      state.playing = true;
      el.play.textContent = "Ⅱ";

      state.playTimer = setTimeout(
        advance,
        Math.max(500, Number(currentScene().duration) * 1000)
      );
    }

    state.playTimer = setTimeout(
      advance,
      Math.max(500, Number(currentScene().duration) * 1000)
    );
  }

  el.add.addEventListener("click", addScene);
  el.undo.addEventListener("click", undo);

  el.caption.addEventListener("input", event => {
    const scene = currentScene();
    if (!scene) return;

    scene.caption = event.target.value;

    renderCaption(scene);
    persist();
  });

  el.duration.addEventListener("change", event => {
    const value = Math.min(
      60,
      Math.max(0.5, Number(event.target.value) || 3)
    );

    updateScene("duration", value);
  });

  el.animation.addEventListener("change", event => {
    updateScene("animation", event.target.value);
  });

  el.motion.addEventListener("change", event => {
    updateScene("motion", event.target.value);
  });

  el.image.addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please choose an image file.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      updateScene("imageData", String(reader.result));
    };

    reader.onerror = () => {
      alert("Could not read this image.");
    };

    reader.readAsDataURL(file);
  });

  $$("[data-format]").forEach(button => {
    button.addEventListener("click", () => {
      saveHistory();
      state.format = button.dataset.format;
      render();
    });
  });

  $$("[data-panel]").forEach(button => {
    button.addEventListener("click", () => {
      $$("[data-panel]").forEach(item => {
        item.classList.toggle("is-active", item === button);
      });

      const panel = button.dataset.panel;

      if (panel === "captions") el.caption.focus();
      if (panel === "visuals") el.image.focus();
      if (panel === "scenes") el.add.focus();

      if (panel === "audio") {
        alert("Audio controls will be added in the audio module.");
      }
    });
  });

  el.previous.addEventListener("click", () => moveScene(-1));
  el.next.addEventListener("click", () => moveScene(1));
  el.play.addEventListener("click", playScene);

  el.export.addEventListener("click", () => {
    alert("Video export is not available yet.");
  });

  restore();
  render();
})();
    
