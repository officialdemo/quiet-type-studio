(() => {
  "use strict";

  function formatTime(seconds) {
    const value = Math.max(0, Number(seconds) || 0);
    const minutes = Math.floor(value / 60);
    const remaining = Math.floor(value % 60);

    return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
  }

  function getTimelineData(scenes) {
    let cursor = 0;

    return scenes.map((scene, index) => {
      const duration = Math.max(0.1, Number(scene.duration) || 3);

      const item = {
        id: scene.id,
        name: scene.name || `Scene ${index + 1}`,
        index,
        start: cursor,
        end: cursor + duration,
        duration
      };

      cursor += duration;
      return item;
    });
  }

  function renderTrack(container, scenes, selectedId, onSelect) {
    if (!container) return;

    container.replaceChildren();

    const data = getTimelineData(scenes);

    if (!data.length) {
      const empty = document.createElement("div");
      empty.className = "empty-track";
      empty.textContent = "No scenes yet";
      container.append(empty);
      return;
    }

    data.forEach(item => {
      const clip = document.createElement("button");

      clip.type = "button";
      clip.className = "scene-clip";
      clip.dataset.sceneId = item.id;
      clip.classList.toggle("is-selected", item.id === selectedId);

      const title = document.createElement("span");
      title.textContent = item.name;

      const timing = document.createElement("small");
      timing.textContent =
        `${formatTime(item.start)} – ${formatTime(item.end)}`;

      clip.append(title, timing);

      clip.addEventListener("click", () => {
        if (typeof onSelect === "function") onSelect(item.id);
      });

      container.append(clip);
    });
  }

  function findSceneAtTime(scenes, time) {
    const data = getTimelineData(scenes);
    const position = Math.max(0, Number(time) || 0);

    return data.find(item =>
      position >= item.start && position < item.end
    ) || data[data.length - 1] || null;
  }

  window.QuietTypeTimeline = {
    formatTime,
    getTimelineData,
    renderTrack,
    findSceneAtTime
  };
})();
