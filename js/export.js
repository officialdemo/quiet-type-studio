(() => {
  "use strict";

  const Captions = window.QuietTypeCaptions;
  const DB_NAME = "quiet-type-studio-exports";
  const STORE = "videos";

  function openDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) {
          request.result.createObjectStore(STORE, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Cannot open export storage."));
    });
  }

  async function saveExport(blob, filename) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        filename, blob, size: blob.size, createdAt: Date.now(), type: blob.type
      });
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error || new Error("Could not save exported video.")); };
      tx.onabort = () => { db.close(); reject(tx.error || new Error("Export storage was interrupted.")); };
    });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function timeSRT(seconds) {
    const ms = Math.max(0, Math.round(seconds * 1000));
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const milli = ms % 1000;
    return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")},${String(milli).padStart(3,"0")}`;
  }

  function exportSRT(scenes, filename = "captions.srt") {
    let cursor = 0;
    let index = 1;
    let text = "";
    (scenes || []).forEach(scene => {
      const duration = Math.max(.1, Number(scene.duration) || 3);
      const caption = String(scene.caption || "").trim();
      if (caption) {
        const timings = Captions && scene.wordTimings
          ? Captions.normalizeWordTimings(scene.wordTimings) : [];
        if (timings.length) {
          timings.forEach(t => {
            const word = (caption.match(/\S+/g) || [])[t.index];
            if (!word) return;
            text += `${index++}\n${timeSRT(cursor+t.start)} --> ${timeSRT(cursor+t.end)}\n${word}\n\n`;
          });
        } else {
          text += `${index++}\n${timeSRT(cursor)} --> ${timeSRT(cursor+duration)}\n${caption}\n\n`;
        }
      }
      cursor += duration;
    });
    if (!text.trim()) throw new Error("There are no captions to export.");
    downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), filename);
  }

  function exportProject(project, filename = "quiet-type-project.json") {
    downloadBlob(new Blob([JSON.stringify(project, null, 2)], { type: "application/json" }), filename);
  }

  function importProject(file) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error("No project file selected."));
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const project = JSON.parse(reader.result);
          if (!project || !Array.isArray(project.scenes) || !project.scenes.length) throw new Error("Invalid project file.");
          resolve(project);
        } catch (e) { reject(e); }
      };
      reader.onerror = () => reject(new Error("Could not read project file."));
      reader.readAsText(file);
    });
  }

  function loadImage(src) {
    return new Promise(resolve => {
      if (!src) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function cover(ctx, img, w, h, scale, motion, progress) {
    ctx.fillStyle = "#08080b";
    ctx.fillRect(0, 0, w, h);
    if (!img) return;
    const fit = Math.max(w / img.width, h / img.height);
    let zoom = scale;
    if (motion === "slow-zoom") zoom *= 1 + .08 * progress;
    if (motion === "zoom-out") zoom *= 1.08 - .08 * progress;
    const dw = img.width * fit * zoom;
    const dh = img.height * fit * zoom;
    let x = (w-dw)/2;
    if (motion === "pan-left") x -= w * .08 * progress;
    if (motion === "pan-right") x += w * .08 * progress;
    ctx.drawImage(img, x, (h-dh)/2, dw, dh);
  }

  function drawCaption(ctx, scene, elapsed, w, h) {
    const words = String(scene.caption || "").match(/\S+/g) || [];
    if (!words.length) return;
    const s = {
      fontSize: 42, fontFamily: "Poppins, sans-serif", fontWeight: 700,
      color: "#fff", highlightColor: "#ffd43b", position: "bottom",
      alignment: "center", wordSpacing: 12, lineSpacing: 1.35,
      ...(scene.captionSettings || {})
    };
    const timings = Captions && scene.wordTimings
      ? Captions.normalizeWordTimings(scene.wordTimings)
      : (Captions ? Captions.estimateWordTimings(scene.caption, Number(scene.duration)||3) : []);
    const size = Math.max(14, Math.min(110, Number(s.fontSize)||42));
    const spacing = Math.max(0, Number(s.wordSpacing)||0);
    const lineH = size * Math.max(1, Number(s.lineSpacing)||1.35);
    const maxW = w * .88;
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(0,0,0,.9)";
    ctx.shadowBlur = 5;
    const lines = [];
    let line = [], lineW = 0;
    words.forEach((word, i) => {
      ctx.font = `${s.fontWeight} ${size}px ${s.fontFamily}`;
      const ww = ctx.measureText(word).width;
      if (line.length && lineW + spacing + ww > maxW) { lines.push(line); line=[]; lineW=0; }
      line.push({ word, i, width: ww });
      lineW += ww + (line.length > 1 ? spacing : 0);
    });
    if (line.length) lines.push(line);
    const totalH = lines.length * lineH;
    let y = s.position === "top" ? h*.13 : s.position === "center" ? (h-totalH)/2+lineH/2 : h*.86-totalH+lineH/2;
    lines.forEach(row => {
      const rowW = row.reduce((n,item)=>n+item.width,0) + spacing*(row.length-1);
      let x = s.alignment === "left" ? w*.06 : s.alignment === "right" ? w*.94-rowW : (w-rowW)/2;
      row.forEach(item => {
        const t = timings.find(v => v.index === item.i);
        const start = t ? t.start : 0;
        if (elapsed >= start) {
          const active = t && elapsed >= t.start && elapsed < t.end;
          ctx.font = `${s.fontWeight} ${size}px ${s.fontFamily}`;
          ctx.fillStyle = active ? (s.highlightColor || "#ffd43b") : (s.color || "#fff");
          ctx.fillText(item.word, x, y);
        }
        x += item.width + spacing;
      });
      y += lineH;
    });
    ctx.shadowBlur = 0;
  }

  async function decodeAudio(file, audioContext) {
    if (!file) return null;
    const buffer = await file.arrayBuffer();
    return audioContext.decodeAudioData(buffer.slice(0));
  }
  async function exportVideo(options = {}) {
    const {
      scenes = [],
      format = "9:16",
      voiceFile = null,
      musicFile = null,
      voiceVolume = 1,
      musicVolume = .25
    } = options;

    if (!scenes.length) throw new Error("Add at least one scene first.");
    if (!window.MediaRecorder) throw new Error("This browser does not support video recording.");

    const canvas = document.createElement("canvas");
    canvas.width = format === "16:9" ? 1920 : 1080;
    canvas.height = format === "16:9" ? 1080 : 1920;

    const ctx = canvas.getContext("2d");
    const stream = canvas.captureStream(30);

    let audioContext = null;
    let recorder = null;
    let chunks = [];

    try {
      if (voiceFile || musicFile) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) throw new Error("Audio is not supported in this browser.");

        audioContext = new AudioCtx();
        await audioContext.resume();

        const destination = audioContext.createMediaStreamDestination();

        if (voiceFile) {
          const voiceBuffer = await decodeAudio(voiceFile, audioContext);
          const voiceSource = audioContext.createBufferSource();
          const voiceGain = audioContext.createGain();

          voiceSource.buffer = voiceBuffer;
          voiceGain.gain.value = Math.max(0, Number(voiceVolume) || 0);
          voiceSource.connect(voiceGain);
          voiceGain.connect(destination);
          voiceSource.start(0);
        }

        if (musicFile) {
          const musicBuffer = await decodeAudio(musicFile, audioContext);
          const musicSource = audioContext.createBufferSource();
          const musicGain = audioContext.createGain();

          musicSource.buffer = musicBuffer;
          musicSource.loop = true;
          musicGain.gain.value = Math.max(0, Number(musicVolume) || 0);
          musicSource.connect(musicGain);
          musicGain.connect(destination);
          musicSource.start(0);
        }

        destination.stream.getAudioTracks().forEach(track => stream.addTrack(track));
      }

      const mimeTypes = [
        "video/mp4;codecs=h264,aac",
        "video/mp4",
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm"
      ];

      const mimeType = mimeTypes.find(type => MediaRecorder.isTypeSupported(type));

      if (!mimeType) throw new Error("No supported video format found.");

      recorder = new MediaRecorder(stream, { mimeType });

      const recording = new Promise((resolve, reject) => {
        recorder.ondataavailable = event => {
          if (event.data && event.data.size) chunks.push(event.data);
        };

        recorder.onerror = event => {
          reject(event.error || new Error("Video recording failed."));
        };

        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType }));
        };
      });

      const images = await Promise.all(
        scenes.map(scene => loadImage(scene.imageData))
      );

      recorder.start(250);

      let elapsed = 0;

      for (let i = 0; i < scenes.length; i++) {
        const scene = scenes[i];
        const duration = Math.max(.5, Number(scene.duration) || 3);
        const start = performance.now();

        while (performance.now() - start < duration * 1000) {
          const progress = Math.min(1, (performance.now() - start) / (duration * 1000));

          cover(ctx, images[i], canvas.width, canvas.height, 1, scene.motion || "none", progress);
          drawCaption(ctx, scene, progress * duration, canvas.width, canvas.height);

          await new Promise(resolve => requestAnimationFrame(resolve));
        }

        elapsed += duration;
      }

      recorder.stop();

      const blob = await recording;

      if (!blob || !blob.size) {
        throw new Error("Export created an empty video.");
      }

      const extension = mimeType.includes("mp4") ? "mp4" : "webm";
      const filename = `quiet-type-${Date.now()}.${extension}`;

      await saveExport(blob, filename);
      downloadBlob(blob, filename);

      return { filename, size: blob.size, type: blob.type };

    } catch (error) {
      if (recorder && recorder.state !== "inactive") {
        try { recorder.stop(); } catch (_) {}
      }
      throw error;
    } finally {
      stream.getTracks().forEach(track => track.stop());
      if (audioContext && audioContext.state !== "closed") {
        await audioContext.close();
      }
    }
  }

  window.QuietTypeExport = {
    exportVideo,
    exportSRT,
    exportProject,
    importProject,
    saveExport
  };

})();