// Simple real-WAV Chess SFX player (more SFX & music planned later)
class SoundEffects {
  constructor() {
    this.sfxEnabled = localStorage.getItem("occ_sfx") !== "off";
    this.sounds = {};
    const names = [
      "game_start",
      "move",
      "move_opponent",
      "castling",
      "capture",
      "check",
      "game_over",
      "stalemate",
      "checkmate",
    ];
    for (const name of names) {
      const audio = new Audio(`assets/sfx/${name}.wav`);
      audio.preload = "auto";
      this.sounds[name] = audio;
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = enabled;
    localStorage.setItem("occ_sfx", enabled ? "on" : "off");
  }

  play(name) {
    if (!this.sfxEnabled) return;
    const base = this.sounds[name];
    if (!base) return;
    const clip = base.cloneNode();
    clip.volume = 0.85;
    clip.play().catch(() => {});
  }
}

window.soundEffects = new SoundEffects();
