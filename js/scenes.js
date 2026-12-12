
(() => {
  "use strict";

  let nextId = 1;

  function createScene() {
    return {
      id: `scene-${Date.now()}-${nextId++}`,
      name: "New Scene",
      caption: "",
      duration: 3,
      animation: "word-rise",
      motion: "none",
      imageData: ""
    };
  }

  function duplicateScene(scene) {
    return {
      ...scene,
      id: `scene-${Date.now()}-${nextId++}`,
      name: `${scene.name} Copy`
    };
  }

  function renameScene(scene, name) {
    scene.name = String(name).trim() || "Untitled Scene";
    return scene;
  }

  function removeScene(scenes, id) {
    if (scenes.length <= 1) return scenes;

    return scenes.filter(scene => scene.id !== id);
  }

  function moveScene(scenes, id, direction) {
    const index = scenes.findIndex(scene => scene.id === id);
    const target = index + direction;

    if (index < 0 || target < 0 || target >= scenes.length) {
      return scenes;
    }

    const updated = [...scenes];
    [updated[index], updated[target]] =
      [updated[target], updated[index]];

    return updated;
  }

  function getTotalDuration(scenes) {
    return scenes.reduce(
      (total, scene) => total + Math.max(0, Number(scene.duration) || 0),
      0
    );
  }

  function getSceneStartTime(scenes, id) {
    let time = 0;

    for (const scene of scenes) {
      if (scene.id === id) return time;
      time += Math.max(0, Number(scene.duration) || 0);
    }

    return -1;
  }

  window.QuietTypeScenes = {
    createScene,
    duplicateScene,
    renameScene,
    removeScene,
    moveScene,
    getTotalDuration,
    getSceneStartTime
  };
})();
