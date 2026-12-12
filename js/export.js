
(() => {
  "use strict";

  function formatSRTTime(seconds) {
    const milliseconds = Math.round(seconds * 1000);
    const hours = Math.floor(milliseconds / 3600000);
    const minutes = Math.floor((milliseconds % 3600000) / 60000);
    const secs = Math.floor((milliseconds % 60000) / 1000);
    const ms = milliseconds % 1000;

    return (
      `${String(hours).padStart(2, "0")}:` +
      `${String(minutes).padStart(2, "0")}:` +
      `${String(secs).padStart(2, "0")},` +
      `${String(ms).padStart(3, "0")}`
    );
  }

  function createSRT(scenes) {
    let output = "";
    let index = 1;
    let cursor = 0;

    scenes.forEach(scene => {
      const duration = Math.max(0.1, Number(scene.duration) || 3);
      const caption = String(scene.caption || "").trim();

      if (caption) {
        output +=
          `${index++}\n` +
          `${formatSRTTime(cursor)} --> ${formatSRTTime(cursor + duration)}\n` +
          `${caption}\n\n`;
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

    setTimeout(() => URL.revokeObjectURL(url), 3000);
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

  function exportProject(project, filename = "quiet-type-project.json") {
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

          if (!project || !Array.isArray(project.scenes)) {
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
      (total, scene) =>
        total + Math.max(0.1, Number(scene.duration) || 3),
      0
    );
  }

  function getSceneAtTime(scenes, time) {
    let cursor = 0;

    for (const scene of scenes) {
      const duration = Math.max(0.1, Number(scene.duration) || 3);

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
      start: cursor - Math.max(0.1, Number(last.duration) || 3),
      elapsed: 0
    };
  }

  function loadImage(source) {
    return new Promise((resolve, reject) => {
      if (!source) {
        resolve(null);
        return;
      }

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

    const x = (width - drawWidth) / 2 + offsetX;
    const y = (height - drawHeight) / 2;

    ctx.drawImage(image, x, y, drawWidth, drawHeight);
  }

  function getWordTimings(scene) {
    const words = String(scene.caption || "").match(/\S+/g) || [];

    const supplied = Array.isArray(scene.wordTimings)
      ? scene.wordTimings
      : Array.isArray(scene.captionTimings)
        ? scene.captionTimings
        : null;

    if (supplied && supplied.length) {
      return window.QuietTypeCaptions
        .normalizeWordTimings(supplied);
    }

    return window.QuietTypeCaptions
      .estimateWordTimings(
        scene.caption || "",
        Number(scene.duration) || 3
      );
  }

  function drawCaption(ctx, scene, elapsed, width, height, timings) {
    const words = String(scene.caption || "").match(/\S+/g) || [];
    if (!words.length) return;

    const settings = {
      fontSize: 42,
      fontFamily: "'Poppins', sans-serif",
      color: "#ffffff",
      highlightColor: "#ffd43b",
      position: "bottom",
      alignment: "center",
      wordSpacing: 12,
      ...(scene.captionSettings || {})
    };

    const fontSize = Math.max(
      12,
      Math.min(120, Number(settings.fontSize) || 42)
    );

    const fontFamily = settings.fontFamily || "Arial";
    const wordSpacing = Number(settings.wordSpacing) || 0;
    const maxWidth = width * 0.88;
    const lineHeight = fontSize * 1.4;

    ctx.font = `700 ${fontSize}px ${fontFamily}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    const measured = words.map((word, index) => {
      const active = window.QuietTypeCaptions.getActiveWord(
        timings,
        elapsed
      );

      const highlighted = active && active.index === index;

      return {
        word,
        width: ctx.measureText(word).width,
        color: highlighted
          ? settings.highlightColor
          : settings.color
      };
    });

    const lines = [];
    let line = [];
    let lineWidth = 0;

    measured.forEach(item => {
      const nextWidth = line.length
        ? lineWidth + wordSpacing + item.width
        : item.width;

      if (nextWidth > maxWidth && line.length) {
        lines.push(line);
        line = [];
        lineWidth = 0;
      }

      line.push(item);
      lineWidth += item.width + (line.length > 1 ? wordSpacing : 0);
    });

    if (line.length) lines.push(line);

    const totalHeight = lines.length * lineHeight;

    let y;

    if (settings.position === "top") {
      y = height * 0.12;
    } else if (settings.position === "center") {
      y = (height - totalHeight) / 2 + lineHeight / 2;
    } else {
      y = height * 0.88 - totalHeight + lineHeight / 2;
    }

    lines.forEach((currentLine, lineIndex) => {
      const currentWidth = currentLine.reduce(
        (sum, item) => sum + item.width,
        0
      ) + wordSpacing * (currentLine.length - 1);

      let x;

      if (settings.alignment === "left") {
        x = width * 0.06;
      } else if (settings.alignment === "right") {
        x = width * 0.94 - currentWidth;
      } else {
        x = (width - currentWidth) / 2;
      }

      const baseline = y + lineIndex * lineHeight;

      currentLine.forEach(item => {
        ctx.shadowColor = "rgba(0,0,0,0.95)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 2;

        ctx.fillStyle = item.color;
        ctx.fillText(item.word, x, baseline);

        x += item.width + wordSpacing;
      });
    });

    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }

  function drawScene(ctx, scene, elapsed, image, width, height, timings) {
    ctx.clearRect(0, 0, width, height);

    const duration = Math.max(0.1, Number(scene.duration) || 3);
    const progress = Math.max(0, Math.min(1, elapsed / duration));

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
    drawCaption(ctx, scene, elapsed, width, height, timings);
  }

  async function exportVideo(options = {}) {
    const scenes = options.scenes;

    if (!Array.isArray(scenes) || !scenes.length) {
      throw new Error("Add at least one scene before exporting.");
    }

    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
      throw new Error("Video recording is not supported in this browser.");
    }

    const width = options.format === "16:9" ? 1920 : 1080;
    const height = options.format === "16:9" ? 1080 : 1920;
    const fps = 30;
    const duration = getDuration(scenes);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d", {
      alpha: false
    });

    if (!ctx) {
      throw new Error("Could not create the video canvas.");
    }

    const images = await Promise.all(
      scenes.map(scene => loadImage(scene.imageData))
    );

    const timings = scenes.map(getWordTimings);

    const stream = canvas.captureStream(fps);

    let audioContext = null;
    let voiceElement = null;
    let musicElement = null;
    let voiceURL = null;
    let musicURL = null;
    let recorder = null;

    try {
      if (options.voiceFile || options.musicFile) {
        const AudioContextClass =
          window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) {
          throw new Error("Audio export is not supported in this browser.");
        }

        audioContext = new AudioContextClass();

        const destination = audioContext.createMediaStreamDestination();

        if (options.voiceFile) {
          voiceURL = URL.createObjectURL(options.voiceFile);
          voiceElement = new Audio(voiceURL);
          voiceElement.preload = "auto";

          const voiceSource =
            audioContext.createMediaElementSource(voiceElement);

          const voiceGain = audioContext.createGain();
          voiceGain.gain.value = 1;

          voiceSource.connect(voiceGain);
          voiceGain.connect(destination);
        }

        if (options.musicFile) {
          musicURL = URL.createObjectURL(options.musicFile);
          musicElement = new Audio(musicURL);
          musicElement.preload = "auto";
          musicElement.loop = true;

          const musicSource =
            audioContext.createMediaElementSource(musicElement);

          const musicGain = audioContext.createGain();
          musicGain.gain.value = 0.25;

          musicSource.connect(musicGain);
          musicGain.connect(destination);
        }

        destination.stream.getAudioTracks().forEach(track => {
          stream.addTrack(track);
        });

        await audioContext.resume();
      }

      const mimeTypes = [
        "video/mp4;codecs=avc1.42E01E",
        "video/mp4",
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm"
      ];

      const mimeType = mimeTypes.find(type =>
        MediaRecorder.isTypeSupported(type)
      );

      if (!mimeType) {
        throw new Error("This browser does not support a compatible video format.");
      }

      const chunks = [];

      recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 8000000
      });

      const completed = new Promise((resolve, reject) => {
        recorder.ondataavailable = event => {
          if (event.data && event.data.size) {
            chunks.push(event.data);
          }
        };

        recorder.onerror = event => {
          reject(event.error || new Error("Video recording failed."));
        };

        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: mimeType });

          if (!blob.size) {
            reject(new Error("The exported video is empty."));
            return;
          }

          resolve(blob);
        };
      });

      if (voiceElement) {
        voiceElement.currentTime = 0;
      }

      if (musicElement) {
        musicElement.currentTime = 0;
      }

      const audioPromises = [];

      if (voiceElement) audioPromises.push(voiceElement.play());
      if (musicElement) audioPromises.push(musicElement.play());

      await Promise.all(audioPromises);

      let startTime = null;
      let animationFrame = null;

      function renderFrame(timestamp) {
        if (startTime === null) startTime = timestamp;

        const elapsed = Math.min(
          duration,
          (timestamp - startTime) / 1000
        );

        const current = getSceneAtTime(scenes, elapsed);

        drawScene(
          ctx,
          current.scene,
          current.elapsed,
          images[scenes.indexOf(current.scene)],
          width,
          height,
          timings[scenes.indexOf(current.scene)]
        );

        if (elapsed >= duration) {
          if (recorder.state !== "inactive") {
            recorder.stop();
          }
          return;
        }

        animationFrame = requestAnimationFrame(renderFrame);
      }

      // Draw the first frame before recording starts.
      drawScene(
        ctx,
        scenes[0],
        0,
        images[0],
        width,
        height,
        timings[0]
      );

      recorder.start(1000);
      animationFrame = requestAnimationFrame(renderFrame);

      const blob = await completed;

      if (animationFrame) {
        cancelAnimationFrame(animationFrame);
      }

      const isMP4 = mimeType.startsWith("video/mp4");
      const extension = isMP4 ? "mp4" : "webm";

      downloadBlob(blob, `quiet-type-export.${extension}`);

      return {
        filename: `quiet-type-export.${extension}`,
        mimeType,
        size: blob.size,
        duration
      };
    } catch (error) {
      if (recorder && recorder.state !== "inactive") {
        recorder.stop();
      }

      throw error;
    } finally {
      if (voiceElement) {
        voiceElement.pause();
        voiceElement.src = "";
      }

      if (musicElement) {
        musicElement.pause();
        musicElement.src = "";
      }

      if (voiceURL) URL.revokeObjectURL(voiceURL);
      if (musicURL) URL.revokeObjectURL(musicURL);

      if (audioContext && audioContext.state !== "closed") {
        await audioContext.close();
      }

      stream.getTracks().forEach(track => track.stop());
    }
  }

  window.QuietTypeExport = {
    formatSRTTime,
    createSRT,
    exportSRT,
    exportProject,
    importProject,
    exportVideo
  };
})();
