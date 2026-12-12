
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
      const words = String(scene.caption || "").trim();

      if (words) {
        output +=
          `${index++}\n` +
          `${formatSRTTime(cursor)} --> ${formatSRTTime(cursor + duration)}\n` +
          `${words}\n\n`;
      }

      cursor += duration;
    });

    return output.trim();
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = filename;

    document.body.append(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportSRT(scenes, filename = "captions.srt") {
    const content = createSRT(scenes);

    if (!content) {
      throw new Error("There are no captions to export.");
    }

    downloadFile(content, filename, "text/plain;charset=utf-8");
  }

  function exportProject(project, filename = "quiet-type-project.json") {
    const content = JSON.stringify(project, null, 2);

    downloadFile(
      content,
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

  window.QuietTypeExport = {
    formatSRTTime,
    createSRT,
    exportSRT,
    exportProject,
    importProject
  };
})();
