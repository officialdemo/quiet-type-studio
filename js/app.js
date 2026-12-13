
(() => {
  "use strict";

  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];

  const Scenes = window.QuietTypeScenes;
  const Timeline = window.QuietTypeTimeline;
  const Captions = window.QuietTypeCaptions;
  const Audio = window.QuietTypeAudio;
  const Exporter = window.QuietTypeExport;

  const STORAGE_KEY = "quiet-type-studio-project-v2";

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
    next: $("#next-scene"),

    voiceFile: $("#voice-file"),
    musicFile: $("#music-file"),
    voiceVolume: $("#voice-volume"),
    musicVolume: $("#music-volume"),
    voiceName: $("#voice-name"),
    musicName: $("#music-name"),

    font: $("#caption-font"),
    fontSize: $("#caption-size"),
    fontWeight: $("#caption-weight"),
    wordSpacing: $("#word-spacing"),
    lineSpacing: $("#line-spacing"),
    highlight: $("#caption-highlight"),

    duplicate: $("#duplicate-scene"),
    rename: $("#rename-scene"),
    remove: $("#delete-scene"),
    moveUp: $("#move-scene-up"),
    moveDown: $("#move-scene-down"),

    importProject: $("#import-project"),
    exportSrt: $("#export-srt")
  };

  const state = {
    scenes: [Scenes.createScene()],
    selectedId: null,
    format: "9:16",
    history: [],
    projectTitle: "Untitled project",
    playing: false,
    animationFrame: null,
    playbackStart: 0,
    playbackOffset: 0
  };

  state.selectedId = state.scenes[0].id;

  let voiceFile = null;
  let musicFile = null;

  // =========================
  // EXTRA CAPTION CONTROLS
  // =========================

  function createExtraCaptionControls() {
    if (!el.caption) return;

    if ($("#qt-extra-caption-controls")) return;

    const wrapper = document.createElement("div");
    wrapper.id = "qt-extra-caption-controls";

    wrapper.style.cssText = `
      display:grid;
      gap:12px;
      margin-top:14px;
      padding:14px;
      border:1px solid var(--border-color,#333);
      border-radius:10px;
    `;

    wrapper.innerHTML = `
      <div>
        <label for="qt-important-word"
          style="display:block;margin-bottom:6px;font-size:13px;">
          Important Word
        </label>
        <input id="qt-important-word" type="text"
          placeholder="Example: CHANGE"
          autocomplete="off"
          style="width:100%;box-sizing:border-box;padding:10px;">
        <small style="opacity:.65;">
          Enter a word already present in your caption.
          It appears with the special opening animation.
        </small>
      </div>

      <div>
        <label for="qt-important-color"
          style="display:block;margin-bottom:6px;font-size:13px;">
          Important Word Color
        </label>
        <input id="qt-important-color" type="color"
          value="#ffd43b"
          style="width:100%;height:42px;cursor:pointer;">
      </div>

      <div>
        <label for="qt-letter-spacing"
          style="display:block;margin-bottom:6px;font-size:13px;">
          Letter Spacing
          <span id="qt-letter-spacing-value">0 px</span>
        </label>
        <input id="qt-letter-spacing" type="range"
          min="-2" max="12" step="0.5" value="0"
          style="width:100%;">
      </div>

      <div>
        <label for="qt-important-size"
          style="display:block;margin-bottom:6px;font-size:13px;">
          Important Word Size
          <span id="qt-important-size-value">118%</span>
        </label>
        <input id="qt-important-size" type="range"
          min="100" max="180" step="1" value="118"
          style="width:100%;">
      </div>
    `;

    el.caption.insertAdjacentElement("afterend", wrapper);

    const importantInput = $("#qt-important-word");
    const importantColorInput = $("#qt-important-color");
    const letterInput = $("#qt-letter-spacing");
    const sizeInput = $("#qt-important-size");

    importantInput.addEventListener("change", event => {
      updateCaptionSetting(
        "importantWord",
        event.target.value.trim()
      );
    });

    importantColorInput.addEventListener("input", event => {
      updateCaptionSettingWithoutHistory(
        "importantWordColor",
        event.target.value
      );
    });

    importantColorInput.addEventListener("change", () => {
      saveHistory();
      persist();
    });

    letterInput.addEventListener("input", event => {
      $("#qt-letter-spacing-value").textContent =
        `${event.target.value} px`;

      updateCaptionSettingWithoutHistory(
        "letterSpacing",
        Number(event.target.value)
      );
    });

    letterInput.addEventListener("change", () => {
      saveHistory();
      persist();
    });

    sizeInput.addEventListener("input", event => {
      $("#qt-important-size-value").textContent =
        `${event.target.value}%`;

      updateCaptionSettingWithoutHistory(
        "importantWordSize",
        Number(event.target.value) / 100
      );
    });

    sizeInput.addEventListener("change", () => {
      saveHistory();
      persist();
    });
  }

  function currentScene() {
    return state.scenes.find(
      scene => scene.id === state.selectedId
    ) || state.scenes[0];
  }

  function sceneIndex() {
    return state.scenes.findIndex(
      scene => scene.id === state.selectedId
    );
  }

  function totalDuration() {
    return Scenes.getTotalDuration(state.scenes);
  }

  function saveHistory() {
    state.history.push(JSON.stringify({
      scenes: state.scenes,
      selectedId: state.selectedId,
      format: state.format,
      projectTitle: state.projectTitle
    }));

    if (state.history.length > 40) {
      state.history.shift();
    }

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
      console.warn("Autosave unavailable:", error);
    }
  }

  function restore() {
    try {
      const saved = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || "null"
      );

      if (
        !saved ||
        !Array.isArray(saved.scenes) ||
        !saved.scenes.length
      ) return;

      state.scenes = saved.scenes;
      state.selectedId = saved.selectedId;
      state.format = saved.format === "16:9" ? "16:9" : "9:16";
      state.projectTitle = saved.projectTitle || "Untitled project";

      if (!state.scenes.some(scene => scene.id === state.selectedId)) {
        state.selectedId = state.scenes[0].id;
      }
    } catch (error) {
      console.warn("Project restore failed:", error);
    }
  }

  function formatTime(seconds) {
    return Timeline.formatTime(seconds);
  }

  function getCaptionSettings(scene) {
    return {
      ...(scene.captionSettings || {}),
      animation: scene.animation || "word-rise",
      fontWeight: Number(scene.captionSettings?.fontWeight ?? 700),
      lineSpacing: Number(scene.captionSettings?.lineSpacing ?? 1.4),
      letterSpacing: Number(scene.captionSettings?.letterSpacing ?? 0),
      importantWord: scene.captionSettings?.importantWord || "",
      importantWordColor:
        scene.captionSettings?.importantWordColor || "#ffd43b",
      importantWordSize: Number(
        scene.captionSettings?.importantWordSize ?? 1.18
      )
    };
  }

  function getSceneTimings(scene) {
    const supplied = scene.wordTimings || scene.captionTimings;

    const timings = supplied
      ? Captions.normalizeWordTimings(supplied)
      : Captions.estimateWordTimings(
          scene.caption || "",
          Number(scene.duration) || 3
        );

    const words = Captions.tokenize(scene.caption || "");
    const importantIndex = Captions.getImportantWordIndex(
      words,
      scene.captionSettings?.importantWord
    );

    return timings.map(item => ({
      ...item,
      start: item.index === importantIndex ? 0 : item.start
    }));
  }

  function renderCaption(scene, elapsed = 0) {
    const settings = getCaptionSettings(scene);

    Captions.createWordElements(
      el.previewCaption,
      scene.caption || "",
      settings
    );

    const timings = getSceneTimings(scene);

    Captions.revealWords(
      el.previewCaption,
      timings,
      elapsed,
      settings
    );
  }

  function renderImage(scene) {
    el.previewImage.replaceChildren();

    if (scene.imageData) {
      const image = document.createElement("img");

      image.src = scene.imageData;
      image.alt = "Scene visual";
      image.className =
        "scene-preview-image motion-" + (scene.motion || "none");

      el.previewImage.append(image);
      el.previewImage.classList.add("has-image");
      return;
    }

    el.previewImage.classList.remove("has-image");

    const symbol = document.createElement("span");
    symbol.className = "placeholder-symbol";
    symbol.textContent = "✳";

    const label = document.createElement("span");
    label.textContent = "Scene visual preview";

    el.previewImage.append(symbol, label);
  }

  function renderTracks() {
    Timeline.renderTrack(
      el.visualTrack,
      state.scenes,
      state.selectedId,
      selectScene
    );

    if (el.voiceTrack) {
      el.voiceTrack.replaceChildren();

      const item = document.createElement("div");
      item.className = voiceFile ? "audio-clip" : "empty-track";
      item.textContent = voiceFile
        ? voiceFile.name
        : "Add a voiceover to begin";

      el.voiceTrack.append(item);
    }

    if (el.musicTrack) {
      el.musicTrack.replaceChildren();

      const item = document.createElement("div");
      item.className = musicFile ? "audio-clip" : "empty-track";
      item.textContent = musicFile
        ? musicFile.name
        : "Background music track";

      el.musicTrack.append(item);
    }
  }

  function renderExtraControls(settings) {
    const importantInput = $("#qt-important-word");
    const importantColorInput = $("#qt-important-color");
    const letterInput = $("#qt-letter-spacing");
    const sizeInput = $("#qt-important-size");

    if (importantInput) {
      importantInput.value = settings.importantWord || "";
    }

    if (importantColorInput) {
      importantColorInput.value =
        settings.importantWordColor || "#ffd43b";
    }

    if (letterInput) {
      letterInput.value = settings.letterSpacing ?? 0;

      $("#qt-letter-spacing-value").textContent =
        `${letterInput.value} px`;
    }

    if (sizeInput) {
      sizeInput.value = (settings.importantWordSize || 1.18) * 100;

      $("#qt-important-size-value").textContent =
        `${sizeInput.value}%`;
    }
  }

  function render() {
    const scene = currentScene();
    if (!scene) return;

    el.title.textContent = state.projectTitle;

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

    el.caption.value = scene.caption || "";
    el.duration.value = scene.duration || 3;
    el.animation.value = scene.animation || "word-rise";
    el.motion.value = scene.motion || "none";
    el.image.value = "";

    renderImage(scene);
    renderCaption(scene);

    const settings = getCaptionSettings(scene);

    if (el.font) {
      el.font.value = settings.fontFamily || "'Poppins', sans-serif";
    }

    if (el.fontSize) {
      el.fontSize.value = settings.fontSize || 42;
    }

    if (el.fontWeight) {
      el.fontWeight.value = String(settings.fontWeight);
    }

    if (el.wordSpacing) {
      el.wordSpacing.value = settings.wordSpacing ?? 12;
    }

    if (el.lineSpacing) {
      el.lineSpacing.value = settings.lineSpacing;
    }

    if (el.highlight) {
      el.highlight.value = settings.highlightColor || "#ffd43b";
    }

    renderExtraControls(settings);
    renderTracks();

    const start = Scenes.getSceneStartTime(
      state.scenes,
      scene.id
    );

    el.previewTime.textContent =
      formatTime(start) + " / " + formatTime(totalDuration());

    el.undo.disabled = state.history.length === 0;

    persist();
  }

  function selectScene(id) {
    stopPlayback();
    state.selectedId = id;
    render();
  }

  function addScene() {
    saveHistory();

    const scene = Scenes.createScene();
    scene.name = "Scene " + (state.scenes.length + 1);

    state.scenes.push(scene);
    state.selectedId = scene.id;

    render();
  }

  function duplicateScene() {
    saveHistory();

    const copy = Scenes.duplicateScene(currentScene());

    state.scenes.splice(sceneIndex() + 1, 0, copy);
    state.selectedId = copy.id;

    render();
  }

  function renameScene() {
    const scene = currentScene();
    const name = prompt("Scene name:", scene.name || "Scene");

    if (name === null) return;

    saveHistory();
    Scenes.renameScene(scene, name);
    render();
  }

  function deleteScene() {
    if (state.scenes.length <= 1) {
      alert("At least one scene is required.");
      return;
    }

    if (!confirm("Delete this scene?")) return;

    saveHistory();

    const oldIndex = sceneIndex();

    state.scenes = Scenes.removeScene(
      state.scenes,
      state.selectedId
    );

    state.selectedId =
      state.scenes[Math.min(oldIndex, state.scenes.length - 1)].id;

    render();
  }

  function moveScene(direction) {
    const moved = Scenes.moveScene(
      state.scenes,
      state.selectedId,
      direction
    );

    if (moved === state.scenes) return;

    saveHistory();
    state.scenes = moved;
    render();
  }

  function updateScene(key, value) {
    saveHistory();
    currentScene()[key] = value;
    render();
  }

  function updateCaptionSetting(key, value) {
    saveHistory();

    const scene = currentScene();

    scene.captionSettings = {
      ...(scene.captionSettings || {}),
      [key]: value
    };

    renderCaption(scene);
    persist();
  }

  function updateCaptionSettingWithoutHistory(key, value) {
    const scene = currentScene();

    scene.captionSettings = {
      ...(scene.captionSettings || {}),
      [key]: value
    };

    renderCaption(scene);
  }

  function undo() {
    const previous = state.history.pop();
    if (!previous) return;

    const saved = JSON.parse(previous);

    state.scenes = saved.scenes;
    state.selectedId = saved.selectedId;
    state.format = saved.format;
    state.projectTitle = saved.projectTitle;

    render();
  }

  function stopPlayback() {
    state.playing = false;

    if (state.animationFrame) {
      cancelAnimationFrame(state.animationFrame);
      state.animationFrame = null;
    }

    Audio.pauseVoice();
    Audio.pauseMusic();

    el.play.textContent = "▶";
  }

  function playPlayback() {
    if (state.playing) {
      stopPlayback();
      return;
    }

    state.playing = true;

    state.playbackOffset = Scenes.getSceneStartTime(
      state.scenes,
      state.selectedId
    );

    state.playbackStart = performance.now();

    if (voiceFile) {
      Audio.seekVoice(state.playbackOffset);
      Audio.playVoice().catch(() => {});
    }

    if (musicFile) {
      Audio.seekMusic(state.playbackOffset);
      Audio.playMusic().catch(() => {});
    }

    el.play.textContent = "Ⅱ";

    playbackTick();
  }

  function playbackTick() {
    if (!state.playing) return;

    const elapsed =
      state.playbackOffset +
      (performance.now() - state.playbackStart) / 1000;

    if (elapsed >= totalDuration()) {
      stopPlayback();
      return;
    }

    const item = Timeline.findSceneAtTime(
      state.scenes,
      elapsed
    );

    if (item && item.id !== state.selectedId) {
      state.selectedId = item.id;

      const scene = currentScene();

      renderImage(scene);
      renderCaption(scene, elapsed - item.start);
      renderTracks();
    } else {
      const scene = currentScene();

      const start = Scenes.getSceneStartTime(
        state.scenes,
        scene.id
      );

      renderCaption(scene, elapsed - start);
    }

    el.previewTime.textContent =
      formatTime(elapsed) + " / " + formatTime(totalDuration());

    state.animationFrame = requestAnimationFrame(playbackTick);
  }

  function loadAudio(file, type) {
    if (!file) return;

    Audio.loadTrack(file, type)
      .then(metadata => {
        if (type === "voice") {
          voiceFile = file;
          if (el.voiceName) el.voiceName.textContent = metadata.name;
        } else {
          musicFile = file;
          if (el.musicName) el.musicName.textContent = metadata.name;
        }

        renderTracks();
      })
      .catch(error => alert(error.message));
  }

  // =========================
  // EVENT LISTENERS
  // =========================

  el.add.addEventListener("click", addScene);
  el.undo.addEventListener("click", undo);

  el.caption.addEventListener("input", event => {
    currentScene().caption = event.target.value;
    renderCaption(currentScene());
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
      alert("Choose a valid image.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      updateScene("imageData", String(reader.result));
    };

    reader.onerror = () => alert("Could not read this image.");

    reader.readAsDataURL(file);
  });

  $$("[data-format]").forEach(button => {
    button.addEventListener("click", () => {
      saveHistory();
      state.format = button.dataset.format;
      render();
    });
  });

  el.previous.addEventListener("click", () => {
    const index = sceneIndex();
    if (index > 0) selectScene(state.scenes[index - 1].id);
  });

  el.next.addEventListener("click", () => {
    const index = sceneIndex();

    if (index < state.scenes.length - 1) {
      selectScene(state.scenes[index + 1].id);
    }
  });

  el.play.addEventListener("click", playPlayback);

  if (el.duplicate) {
    el.duplicate.addEventListener("click", duplicateScene);
  }

  if (el.rename) {
    el.rename.addEventListener("click", renameScene);
  }

  if (el.remove) {
    el.remove.addEventListener("click", deleteScene);
  }

  if (el.moveUp) {
    el.moveUp.addEventListener("click", () => moveScene(-1));
  }

  if (el.moveDown) {
    el.moveDown.addEventListener("click", () => moveScene(1));
  }

  if (el.voiceFile) {
    el.voiceFile.addEventListener("change", event => {
      loadAudio(event.target.files[0], "voice");
    });
  }

  if (el.musicFile) {
    el.musicFile.addEventListener("change", event => {
      loadAudio(event.target.files[0], "music");
    });
  }

  if (el.voiceVolume) {
    el.voiceVolume.addEventListener("input", event => {
      Audio.setVoiceVolume(Number(event.target.value) / 100);
    });
  }

  if (el.musicVolume) {
    el.musicVolume.addEventListener("input", event => {
      Audio.setMusicVolume(Number(event.target.value) / 100);
    });
  }

  if (el.font) {
    el.font.addEventListener("change", event => {
      updateCaptionSetting("fontFamily", event.target.value);
    });
  }

  if (el.fontSize) {
    el.fontSize.addEventListener("change", event => {
      const value = Math.min(
        120,
        Math.max(12, Number(event.target.value) || 42)
      );

      updateCaptionSetting("fontSize", value);
    });
  }

  if (el.fontWeight) {
    el.fontWeight.addEventListener("change", event => {
      updateCaptionSetting("fontWeight", Number(event.target.value));
    });
  }

  if (el.wordSpacing) {
    el.wordSpacing.addEventListener("change", event => {
      updateCaptionSetting("wordSpacing", Number(event.target.value));
    });
  }

  if (el.lineSpacing) {
    el.lineSpacing.addEventListener("change", event => {
      updateCaptionSetting("lineSpacing", Number(event.target.value));
    });
  }

  if (el.highlight) {
    el.highlight.addEventListener("change", event => {
      updateCaptionSetting("highlightColor", event.target.value);
    });
  }

  $$("[data-panel]").forEach(button => {
    button.addEventListener("click", () => {
      $$("[data-panel]").forEach(item => {
        item.classList.toggle("is-active", item === button);
      });

      const panel = button.dataset.panel;

      const target =
        panel === "audio" ? el.voiceFile :
        panel === "visuals" ? el.image :
        panel === "captions" ? el.font :
        el.add;

      if (target) {
        target.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });
      }
    });
  });

  if (el.exportSrt) {
    el.exportSrt.addEventListener("click", () => {
      try {
        Exporter.exportSRT(state.scenes);
      } catch (error) {
        alert(error.message);
      }
    });
  }

  if (el.export) {
    el.export.addEventListener("click", async () => {
      if (typeof Exporter.exportVideo !== "function") {
        alert("Video export engine is unavailable.");
        return;
      }

      const voiceVolume = el.voiceVolume
        ? Number(el.voiceVolume.value) / 100
        : 1;

      const musicVolume = el.musicVolume
        ? Number(el.musicVolume.value) / 100
        : 0.25;

      el.export.disabled = true;

      try {
        await Exporter.exportVideo({
          scenes: state.scenes,
          format: state.format,
          voiceFile,
          musicFile,
          voiceVolume,
          musicVolume
        });
      } catch (error) {
        alert("Export failed: " + error.message);
      } finally {
        el.export.disabled = false;
      }
    });
  }

  if (el.importProject) {
    el.importProject.addEventListener("change", async event => {
      try {
        const project = await Exporter.importProject(
          event.target.files[0]
        );

        saveHistory();

        state.scenes = project.scenes;
        state.selectedId =
          project.selectedId || project.scenes[0].id;
        state.format = project.format || "9:16";
        state.projectTitle =
          project.projectTitle || "Imported project";

        render();
      } catch (error) {
        alert(error.message);
      }

      event.target.value = "";
    });
  }

  // =========================
  // INITIALIZE
  // =========================

  createExtraCaptionControls();

  restore();

  if (el.voiceVolume) {
    Audio.setVoiceVolume(Number(el.voiceVolume.value) / 100);
  }

  if (el.musicVolume) {
    Audio.setMusicVolume(Number(el.musicVolume.value) / 100);
  }

  render();
})();
