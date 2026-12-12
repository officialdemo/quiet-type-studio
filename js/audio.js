
(() => {
  "use strict";

  let voiceAudio = null;
  let musicAudio = null;

  let voiceFileURL = null;
  let musicFileURL = null;

  const state = {
    voiceVolume: 1,
    musicVolume: 0.25,
    voiceDuration: 0,
    musicDuration: 0
  };

  function createAudio(volume) {
    const audio = new Audio();
    audio.preload = "metadata";
    audio.volume = volume;
    return audio;
  }

  voiceAudio = createAudio(state.voiceVolume);
  musicAudio = createAudio(state.musicVolume);

  function loadTrack(file, type) {
    if (!file || !file.type.startsWith("audio/")) {
      throw new Error("Please select a valid audio file.");
    }

    const isVoice = type === "voice";

    if (!isVoice && type !== "music") {
      throw new Error("Invalid audio track type.");
    }

    const audio = isVoice ? voiceAudio : musicAudio;
    const oldURL = isVoice ? voiceFileURL : musicFileURL;

    audio.pause();
    audio.currentTime = 0;

    if (oldURL) URL.revokeObjectURL(oldURL);

    const url = URL.createObjectURL(file);

    audio.src = url;
    audio.load();

    if (isVoice) {
      voiceFileURL = url;
      state.voiceDuration = 0;
    } else {
      musicFileURL = url;
      state.musicDuration = 0;
    }

    return new Promise((resolve, reject) => {
      audio.onloadedmetadata = () => {
        const duration = Number(audio.duration) || 0;

        if (isVoice) state.voiceDuration = duration;
        else state.musicDuration = duration;

        resolve({
          name: file.name,
          duration,
          size: file.size,
          type: file.type
        });
      };

      audio.onerror = () => {
        reject(new Error("Could not load this audio file."));
      };
    });
  }

  function setVoiceVolume(value) {
    state.voiceVolume = Math.min(1, Math.max(0, Number(value) || 0));
    voiceAudio.volume = state.voiceVolume;
  }

  function setMusicVolume(value) {
    state.musicVolume = Math.min(1, Math.max(0, Number(value) || 0));
    musicAudio.volume = state.musicVolume;
  }

  function playVoice() {
    return voiceAudio.play();
  }

  function pauseVoice() {
    voiceAudio.pause();
  }

  function playMusic() {
    return musicAudio.play();
  }

  function pauseMusic() {
    musicAudio.pause();
  }

  function seekVoice(time) {
    voiceAudio.currentTime = Math.max(
      0,
      Math.min(Number(time) || 0, state.voiceDuration)
    );
  }

  function seekMusic(time) {
    musicAudio.currentTime = Math.max(
      0,
      Math.min(Number(time) || 0, state.musicDuration)
    );
  }

  function stopAll() {
    voiceAudio.pause();
    musicAudio.pause();

    voiceAudio.currentTime = 0;
    musicAudio.currentTime = 0;
  }

  function getState() {
    return {
      ...state,
      voiceCurrentTime: voiceAudio.currentTime,
      musicCurrentTime: musicAudio.currentTime,
      voicePaused: voiceAudio.paused,
      musicPaused: musicAudio.paused
    };
  }

  function destroy() {
    stopAll();

    if (voiceFileURL) URL.revokeObjectURL(voiceFileURL);
    if (musicFileURL) URL.revokeObjectURL(musicFileURL);

    voiceFileURL = null;
    musicFileURL = null;

    voiceAudio.removeAttribute("src");
    musicAudio.removeAttribute("src");

    voiceAudio.load();
    musicAudio.load();

    state.voiceDuration = 0;
    state.musicDuration = 0;
  }

  window.QuietTypeAudio = {
    loadTrack,
    setVoiceVolume,
    setMusicVolume,
    playVoice,
    pauseVoice,
    playMusic,
    pauseMusic,
    seekVoice,
    seekMusic,
    stopAll,
    getState,
    destroy
  };
})();
