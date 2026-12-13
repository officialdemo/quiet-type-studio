
(() => {
  "use strict";

  const Captions = window.QuietTypeCaptions;

  // =========================
  // PERMANENT EXPORT STORAGE
  // =========================

  const DB_NAME = "quiet-type-studio-exports";
  const DB_VERSION = 1;
  const STORE_NAME = "videos";

  function openExportDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("Browser storage is not supported."));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, {
            keyPath: "id"
          });
          store.createIndex("createdAt", "createdAt");
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(
        request.error || new Error("Could not open export storage.")
      );
    });
  }

  async function saveExport(blob, filename, duration, mimeType) {
    const db = await openExportDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");

      const record = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        filename,
        blob,
        size: blob.size,
        duration,
        mimeType,
        createdAt: Date.now()
      };

      transaction.objectStore(STORE_NAME).add(record);

      transaction.oncomplete = () => {
        db.close();
        resolve(record);
      };

      transaction.onerror = () => {
        db.close();
        reject(transaction.error || new Error("Could not save video."));
      };

      transaction.onabort = () => {
        db.close();
        reject(transaction.error || new Error("Video storage was interrupted."));
      };
    });
  }

  async function listSavedExports() {
    const db = await openExportDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).getAll();

      request.onsuccess = () => {
        const records = request.result || [];
        records.sort((a, b) => b.createdAt - a.createdAt);
        resolve(records);
      };

      request.onerror = () => reject(request.error);
      transaction.oncomplete = () => db.close();
      transaction.onerror = () => db.close();
    });
  }

  async function getSavedExport(id) {
    const db = await openExportDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(id);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
      transaction.oncomplete = () => db.close();
      transaction.onerror = () => db.close();
    });
  }

  async function deleteSavedExport(id) {
    const db = await openExportDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(id);

      transaction.oncomplete = () => {
        db.close();
        resolve(true);
      };

      transaction.onerror = () => {
        db.close();
        reject(transaction.error);
      };
    });
  }

  function formatBytes(bytes) {
    if (!bytes) return "0 B";

    const units = ["B", "KB", "MB", "GB"];
    const index = Math.min(
      Math.floor(Math.log(bytes) / Math.log(1024)),
      units.length - 1
    );

    return `${(bytes / Math.pow(1024, index)).toFixed(index ? 2 : 0)} ${units[index]}`;
  }

  function formatDate(timestamp) {
    return new Date(timestamp).toLocaleString();
  }

  async function getStorageInfo() {
    if (!navigator.storage?.estimate) {
      return { usage: null, quota: null, persistent: false };
    }

    try {
      const estimate = await navigator.storage.estimate();

      const persistent = navigator.storage.persisted
        ? await navigator.storage.persisted()
        : false;

      return {
        usage: estimate.usage || 0,
        quota: estimate.quota || 0,
        persistent
      };
    } catch {
      return { usage: null, quota: null, persistent: false };
    }
  }

  async function requestPersistentStorage() {
    if (!navigator.storage?.persist) return false;

    try {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  }

  function downloadSavedBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  // =========================
  // MY EXPORTS PANEL
  // =========================

  function createStoragePanel() {
    let panel = document.getElementById("quiet-type-my-exports");
    if (panel) return panel;

    const inspector = document.querySelector(".inspector");
    if (!inspector) return null;

    panel = document.createElement("section");
    panel.id = "quiet-type-my-exports";

    panel.style.cssText = `
      margin-top:24px;
      padding:16px;
      border:1px solid var(--border-color,#333);
      border-radius:12px;
      background:var(--panel-bg,#171717);
      color:var(--text-color,#fff);
    `;

    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <h3 style="margin:0;font-size:16px;">My Exports</h3>
        <button type="button" id="qt-refresh-exports">Refresh</button>
      </div>
      <p id="qt-storage-usage" style="font-size:12px;opacity:.7;">
        Loading storage...
      </p>
      <div id="qt-export-list">Loading saved videos...</div>
      <p style="font-size:11px;opacity:.6;margin-top:12px;">
        Videos stay saved in this browser until deleted or browser site data is cleared.
        Download important videos as backups.
      </p>
    `;

    inspector.appendChild(panel);

    panel.querySelector("#qt-refresh-exports").addEventListener(
      "click",
      refreshStoragePanel
    );

    return panel;
  }

  async function refreshStoragePanel() {
    const panel = createStoragePanel();
    if (!panel) return;

    const list = panel.querySelector("#qt-export-list");
    const usage = panel.querySelector("#qt-storage-usage");

    list.textContent = "Loading saved videos...";

    try {
      const [records, info] = await Promise.all([
        listSavedExports(),
        getStorageInfo()
      ]);

      const totalSize = records.reduce(
        (sum, item) => sum + (item.size || 0),
        0
      );

      const quotaText = info.quota
        ? ` · Browser: ${formatBytes(info.usage)} / ${formatBytes(info.quota)}`
        : "";

      usage.textContent =
        `${records.length} saved video(s) · ${formatBytes(totalSize)} saved${quotaText}` +
        (info.persistent
          ? " · Persistent storage enabled"
          : " · Persistent storage not guaranteed");

      list.replaceChildren();

      if (!records.length) {
        list.textContent = "No saved exports yet.";
        return;
      }

      records.forEach(record => {
        const item = document.createElement("div");

        item.style.cssText =
          "padding:12px 0;border-top:1px solid var(--border-color,#333);";

        const title = document.createElement("div");
        title.textContent = record.filename || "Exported video";

        title.style.cssText =
          "font-size:13px;font-weight:600;overflow-wrap:anywhere;";

        const details = document.createElement("div");

        details.textContent =
          `${formatBytes(record.size)} · ${formatDate(record.createdAt)}`;

        details.style.cssText =
          "font-size:11px;opacity:.65;margin:5px 0 10px;";

        const actions = document.createElement("div");
        actions.style.cssText = "display:flex;gap:8px;";

        const download = document.createElement("button");
        download.type = "button";
        download.textContent = "Download";

        download.addEventListener("click", async () => {
          try {
            const saved = await getSavedExport(record.id);

            if (!saved?.blob) {
              throw new Error("Saved video not found.");
            }

            downloadSavedBlob(saved.blob, saved.filename);
          } catch (error) {
            alert(error.message);
          }
        });

        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "Delete";

        remove.addEventListener("click", async () => {
          if (!confirm(`Delete ${record.filename}?`)) return;

          try {
            await deleteSavedExport(record.id);
            await refreshStoragePanel();
          } catch (error) {
            alert(error.message || "Could not delete video.");
          }
        });

        actions.append(download, remove);
        item.append(title, details, actions);
        list.appendChild(item);
      });
    } catch (error) {
      usage.textContent = "Storage unavailable.";
      list.textContent = error.message || "Could not load saved videos.";
    }
  }

  // =========================
  // SRT / PROJECT UTILITIES
  // =========================

  function formatSRTTime(seconds) {
    const ms = Math.max(0, Math.round(seconds * 1000));

    const hours = Math.floor(ms / 3600000);
    const minutes = Math.floor((ms % 3600000) / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    const milli = ms % 1000;

    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")},${String(milli).padStart(3, "0")}`;
  }

  function durationOf(scene) {
    return Math.max(0.1, Number(scene.duration) || 3);
  }

  function getWordTimings(scene) {
    const supplied = Array.isArray(scene.wordTimings)
      ? scene.wordTimings
      : Array.isArray(scene.captionTimings)
        ? scene.captionTimings
        : null;

    if (supplied?.length) {
      return Captions.normalizeWordTimings(supplied);
    }

    return Captions.estimateWordTimings(
      scene.caption || "",
      durationOf(scene)
    );
  }

  function createSRT(scenes) {
    let output = "";
    let index = 1;
    let cursor = 0;

    scenes.forEach(scene => {
      const duration = durationOf(scene);
      const caption = String(scene.caption || "").trim();

      if (caption) {
        const words = caption.match(/\S+/g) || [];
        const timings = getWordTimings(scene);

        if (timings.length) {
          timings.forEach(timing => {
            const word = words[timing.index];
            if (!word) return;

            output += `${index++}\n`;
            output += `${formatSRTTime(cursor + timing.start)} --> ${formatSRTTime(cursor + timing.end)}\n`;
            output += `${word}\n\n`;
          });
        } else {
          output += `${index++}\n`;
          output += `${formatSRTTime(cursor)} --> ${formatSRTTime(cursor + duration)}\n`;
          output += `${caption}\n\n`;
        }
      }

      cursor += duration;
    });

    return output.trim();
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.append(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function downloadFile(content, filename, mimeType) {
    downloadBlob(
      new Blob([content], { type: mimeType }),
      filename
    );
  }

  function exportSRT(scenes, filename = "captions.srt") {
    const content = createSRT(scenes);

    if (!content) {
      throw new Error("There are no captions to export.");
    }

    downloadFile(content, filename, "text/plain;charset=utf-8");
  }

  function exportProject(
    project,
    filename = "quiet-type-project.json"
  ) {
    downloadFile(
      JSON.stringify(project, null, 2),
      filename,
      "application/json;charset=utf-8"
    );
  }

  function importProject(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error("No project file selected."));
        return;
      }

      const reader = new FileReader();

      reader.onload = () => {
        try {
          const project = JSON.parse(reader.result);

          if (
            !project ||
            !Array.isArray(project.scenes) ||
            !project.scenes.length
          ) {
            throw new Error("Invalid project file.");
          }

          resolve(project);
        } catch (error) {
          reject(error);
        }
      };

      reader.onerror = () => {
        reject(new Error("Could not read project file."));
      };

      reader.readAsText(file);
    });
  }

  function getDuration(scenes) {
    return scenes.reduce(
      (total, scene) => total + durationOf(scene),
      0
    );
  }

  function getSceneAtTime(scenes, time) {
    let cursor = 0;

    for (const scene of scenes) {
      const duration = durationOf(scene);

      if (time < cursor + duration) {
        return {
          scene,
          start: cursor,
          elapsed: time - cursor
        };
      }

      cursor += duration;
    }

    const last = scenes[scenes.length - 1];

    return {
      scene: last,
      start: cursor - durationOf(last),
      elapsed: durationOf(last)
    };
  }

  function loadImage(source) {
    return new Promise(resolve => {
      if (!source) return resolve(null);

      const image = new Image();

      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);

      image.src = source;
    });
  }

  function drawCover(ctx, image, width, height, scale = 1, offsetX = 0) {
    if (!image) {
      ctx.fillStyle = "#08080b";
      ctx.fillRect(0, 0, width, height);
      return;
    }

    const ratio = Math.max(
      width / image.width,
      height / image.height
    ) * scale;

    const drawWidth = image.width * ratio;
    const drawHeight = image.height * ratio;

    ctx.drawImage(
      image,
      (width - drawWidth) / 2 + offsetX,
      (height - drawHeight) / 2,
      drawWidth,
      drawHeight
    );
  }

  // =========================
  // CAPTION RENDERING
  // =========================

  function measureSpaced(ctx, text, spacing) {
    const chars = [...text];

    if (!spacing) {
      return ctx.measureText(text).width;
    }

    return chars.reduce(
      (sum, char) => sum + ctx.measureText(char).width,
      0
    ) + spacing * Math.max(0, chars.length - 1);
  }

  function fillSpaced(ctx, text, x, y, spacing) {
    if (!spacing) {
      ctx.fillText(text, x, y);
      return;
    }

    let cursor = x;

    for (const char of [...text]) {
      ctx.fillText(char, cursor, y);
      cursor += ctx.measureText(char).width + spacing;
    }
  }

  function drawCaption(ctx, scene, elapsed, width, height, timings) {
    const words = String(scene.caption || "").match(/\S+/g) || [];
    if (!words.length) return;

    const settings = {
      fontSize: 42,
      fontFamily: "'Poppins', sans-serif",
      fontWeight: 700,
      color: "#ffffff",
      highlightColor: "#ffd43b",
      importantWordColor: "#ffd43b",
      position: "bottom",
      alignment: "center",
      wordSpacing: 12,
      lineSpacing: 1.4,
      letterSpacing: 0,
      importantWord: "",
      importantWordSize: 1.18,
      ...(scene.captionSettings || {})
    };

    const baseSize = Math.max(
      12,
      Math.min(120, Number(settings.fontSize) || 42)
    );

    const fontFamily = settings.fontFamily || "Arial";
    const fontWeight = settings.fontWeight || 700;

    const wordSpacing = Math.max(
      0,
      Number(settings.wordSpacing) || 0
    );

    const letterSpacing = Number(settings.letterSpacing) || 0;

    const lineHeight = baseSize * Math.max(
      0.8,
      Math.min(3, Number(settings.lineSpacing) || 1.4)
    );

    const maxWidth = width * 0.88;
    const animation = scene.animation || "word-rise";

    const importantIndex = Captions.getImportantWordIndex(
      words,
      settings.importantWord
    );

    const importantScale = Math.max(
      1,
      Math.min(1.8, Number(settings.importantWordSize) || 1.18)
    );

    const timingsByIndex = new Map(
      timings.map(item => [item.index, item])
    );

    const items = words.map((word, index) => {
      const important = index === importantIndex;

      const size = important
        ? baseSize * importantScale
        : baseSize;

      ctx.font = `${fontWeight} ${size}px ${fontFamily}`;

      const timing = timingsByIndex.get(index);

      return {
        word,
        index,
        important,
        size,
        start: important ? 0 : (timing?.start ?? 0),
        end: timing?.end ?? Infinity,
        width: measureSpaced(ctx, word, letterSpacing)
      };
    });

    const lines = [];
    let line = [];
    let lineWidth = 0;

    items.forEach(item => {
      const nextWidth = line.length
        ? lineWidth + wordSpacing + item.width
        : item.width;

      if (nextWidth > maxWidth && line.length) {
        lines.push(line);
        line = [];
        lineWidth = 0;
      }

      line.push(item);

      lineWidth += item.width +
        (line.length > 1 ? wordSpacing : 0);
    });

    if (line.length) lines.push(line);

    const totalHeight = lines.length * lineHeight;

    const firstY = settings.position === "top"
      ? height * 0.12
      : settings.position === "center"
        ? (height - totalHeight) / 2 + lineHeight / 2
        : height * 0.88 - totalHeight + lineHeight / 2;

    lines.forEach((currentLine, lineIndex) => {
      const currentWidth = currentLine.reduce(
        (sum, item) => sum + item.width,
        0
      ) + wordSpacing * (currentLine.length - 1);

      let x = settings.alignment === "left"
        ? width * 0.06
        : settings.alignment === "right"
          ? width * 0.94 - currentWidth
          : (width - currentWidth) / 2;

      const baseline = firstY + lineIndex * lineHeight;

      currentLine.forEach(item => {
        const visible =
          animation === "static" ||
          animation === "none" ||
          elapsed >= item.start;

        if (!visible) {
          x += item.width + wordSpacing;
          return;
        }

        const active =
          elapsed >= item.start && elapsed < item.end;

        ctx.save();

        ctx.font = `${fontWeight} ${item.size}px ${fontFamily}`;
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";

        if (item.important) {
          // Important word: typewriter reveal + pan from right.
          const rawProgress = Math.max(
            0,
            Math.min(1, elapsed / 0.8)
          );

          const progress = 1 - Math.pow(1 - rawProgress, 3);

          ctx.globalAlpha = progress;
          ctx.shadowColor = "rgba(0,0,0,0.95)";
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 2;

          ctx.fillStyle =
            settings.importantWordColor ||
            settings.highlightColor ||
            "#ffd43b";

          const shift = (1 - progress) * -18;
          const revealWidth = item.width * progress;

          ctx.beginPath();
          ctx.rect(
            x + shift,
            baseline - item.size,
            revealWidth,
            item.size * 2
          );
          ctx.clip();

          fillSpaced(
            ctx,
            item.word,
            x + shift,
            baseline,
            letterSpacing
          );
        } else {
          // Normal words: smooth slide-up + fade-in.
          if (
            animation === "word-rise" ||
            animation === "phrase-rise"
          ) {
            const rawProgress = Math.max(
              0,
              Math.min(1, (elapsed - item.start) / 0.48)
            );

            const progress = 1 - Math.pow(1 - rawProgress, 3);

            ctx.globalAlpha = progress;
            ctx.translate(0, (1 - progress) * 18);
          }

          ctx.shadowColor = "rgba(0,0,0,0.95)";
          ctx.shadowBlur = 8;
          ctx.shadowOffsetY = 2;

          ctx.fillStyle = active
            ? settings.highlightColor
            : settings.color;

          fillSpaced(
            ctx,
            item.word,
            x,
            baseline,
            letterSpacing
          );
        }

        ctx.restore();

        x += item.width + wordSpacing;
      });
    });

    ctx.globalAlpha = 1;
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }

  function drawScene(ctx, scene, elapsed, image, width, height, timings) {
    ctx.clearRect(0, 0, width, height);

    const duration = durationOf(scene);
    const progress = Math.max(
      0,
      Math.min(1, elapsed / duration)
    );

    let scale = 1;
    let offsetX = 0;

    switch (scene.motion) {
      case "slow-zoom":
        scale = 1 + progress * 0.18;
        break;

      case "zoom-out":
        scale = 1.18 - progress * 0.18;
        break;

      case "pan-left":
        scale = 1.15;
        offsetX = progress * -width * 0.06;
        break;

      case "pan-right":
        scale = 1.15;
        offsetX = progress * width * 0.06;
        break;
    }

    drawCover(ctx, image, width, height, scale, offsetX);

    drawCaption(
      ctx,
      scene,
      elapsed,
      width,
      height,
      timings
    );
  }

  // =========================
  // AUDIO DECODING / MIXING
  // =========================

  async function decodeAudioFile(context, file) {
    if (!file) return null;

    const buffer = await file.arrayBuffer();
    return context.decodeAudioData(buffer);
  }

  // =========================
  // VIDEO EXPORT
  // =========================

  async function exportVideo(options = {}) {
    const scenes = options.scenes;

    if (!Array.isArray(scenes) || !scenes.length) {
      throw new Error("Add at least one scene before exporting.");
    }

    if (
      !window.MediaRecorder ||
      !HTMLCanvasElement.prototype.captureStream
    ) {
      throw new Error("Video recording is not supported in this browser.");
    }

    const width = options.format === "16:9" ? 1920 : 1080;
    const height = options.format === "16:9" ? 1080 : 1920;

    const fps = 30;
    const duration = getDuration(scenes);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d", { alpha: false });

    if (!ctx) {
      throw new Error("Could not create export canvas.");
    }

    const canvasStream = canvas.captureStream(fps);

    let audioContext = null;
    let audioDestination = null;
    let voiceSource = null;
    let musicSource = null;
    let voiceGain = null;
    let musicGain = null;
    let mixedStream = null;

    try {
      if (options.voiceFile || options.musicFile) {
        const AudioContextClass =
          window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) {
          throw new Error("Audio mixing is not supported in this browser.");
        }

        audioContext = new AudioContextClass();
        await audioContext.resume();

        audioDestination =
          audioContext.createMediaStreamDestination();

        if (options.voiceFile) {
          const voiceBuffer = await decodeAudioFile(
            audioContext,
            options.voiceFile
          );

          voiceSource = audioContext.createBufferSource();
          voiceGain = audioContext.createGain();

          voiceSource.buffer = voiceBuffer;

          voiceGain.gain.value = Math.max(
            0,
            Math.min(1, Number(options.voiceVolume ?? 1))
          );

          voiceSource.connect(voiceGain);
          voiceGain.connect(audioDestination);
        }

        if (options.musicFile) {
          const musicBuffer = await decodeAudioFile(
            audioContext,
            options.musicFile
          );

          musicSource = audioContext.createBufferSource();
          musicGain = audioContext.createGain();

          musicSource.buffer = musicBuffer;
          musicSource.loop = true;

          musicGain.gain.value = Math.max(
            0,
            Math.min(1, Number(options.musicVolume ?? 0.25))
          );

          musicSource.connect(musicGain);
          musicGain.connect(audioDestination);
        }
      }

      const videoTrack = canvasStream.getVideoTracks()[0];
      const tracks = [videoTrack];

      if (audioDestination) {
        tracks.push(
          ...audioDestination.stream.getAudioTracks()
        );
      }

      mixedStream = new MediaStream(tracks);

      const mimeCandidates = [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm"
      ];

      const mimeType = mimeCandidates.find(type =>
        MediaRecorder.isTypeSupported(type)
      );

      if (!mimeType) {
        throw new Error(
          "This browser cannot export WebM video. Try Chrome."
        );
      }

      const recorder = new MediaRecorder(mixedStream, {
        mimeType,
        videoBitsPerSecond: 6000000
      });

      const chunks = [];

      recorder.ondataavailable = event => {
        if (event.data?.size) chunks.push(event.data);
      };

      const recordingFinished = new Promise((resolve, reject) => {
        recorder.onstop = () => {
          if (!chunks.length) {
            reject(new Error("No video data was recorded."));
            return;
          }

          resolve(new Blob(chunks, { type: mimeType }));
        };

        recorder.onerror = event => {
          reject(
            event.error || new Error("Video recording failed.")
          );
        };
      });

      const images = await Promise.all(
        scenes.map(scene => loadImage(scene.imageData))
      );

      const timings = scenes.map(scene => getWordTimings(scene));

      drawScene(
        ctx,
        scenes[0],
        0,
        images[0],
        width,
        height,
        timings[0]
      );

      await new Promise(resolve =>
        requestAnimationFrame(resolve)
      );

      recorder.start(1000);

      if (voiceSource) voiceSource.start(0);
      if (musicSource) musicSource.start(0);

      const startedAt = performance.now();

      await new Promise((resolve, reject) => {
        let frameId = null;
        let stopped = false;

        const cleanup = () => {
          if (frameId) {
            cancelAnimationFrame(frameId);
          }
        };

        const renderFrame = now => {
          if (stopped) return;

          const elapsed = Math.min(
            duration,
            (now - startedAt) / 1000
          );

          const current = getSceneAtTime(scenes, elapsed);
          const index = scenes.indexOf(current.scene);

          drawScene(
            ctx,
            current.scene,
            current.elapsed,
            images[index],
            width,
            height,
            timings[index]
          );

          if (elapsed >= duration) {
            stopped = true;
            cleanup();

            setTimeout(() => {
              try {
                recorder.stop();
                resolve();
              } catch (error) {
                reject(error);
              }
            }, 150);

            return;
          }

          frameId = requestAnimationFrame(renderFrame);
        };

        frameId = requestAnimationFrame(renderFrame);
      });

      const blob = await recordingFinished;

      const filename = `quiet-type-${Date.now()}.webm`;

      await saveExport(blob, filename, duration, mimeType);

      downloadBlob(blob, filename);

      await refreshStoragePanel();

      return {
        blob,
        filename,
        mimeType,
        duration
      };

    } finally {
      try {
        if (voiceSource) voiceSource.stop();
      } catch {}

      try {
        if (musicSource) musicSource.stop();
      } catch {}

      if (mixedStream) {
        mixedStream.getTracks().forEach(track => track.stop());
      } else {
        canvasStream.getTracks().forEach(track => track.stop());
      }

      if (audioContext && audioContext.state !== "closed") {
        await audioContext.close().catch(() => {});
      }
    }
  }

  // =========================
  // INITIALIZE
  // =========================

  window.QuietTypeExport = {
    exportVideo,
    exportSRT,
    exportProject,
    importProject,
    createSRT,
    getDuration,
    getSceneAtTime,
    saveExport,
    listSavedExports,
    getSavedExport,
    deleteSavedExport,
    getStorageInfo,
    requestPersistentStorage,
    refreshStoragePanel
  };

  requestPersistentStorage();
  refreshStoragePanel();
})();
