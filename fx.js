// Low-res Pixel Art FX Engine (270x180 canvas scaled 4x with pixelated rendering -> exact chunky pixel art)
class PixelFX {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;
    this.w = canvas.width; // 270
    this.h = canvas.height; // 180
    this.christmasMode = localStorage.getItem("occ_christmas") === "on";
    this.snowflakes = [];
    this.particles = [];
    this.time = 0;

    this.initSnow();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  initSnow() {
    this.snowflakes = [];
    for (let i = 0; i < 65; i++) {
      this.snowflakes.push(this.makeFlake(true));
    }
  }

  makeFlake(randomY) {
    const depth = Math.random();
    return {
      x: Math.random() * this.w,
      y: randomY ? Math.random() * this.h : -4 - Math.random() * 14,
      vy: 0.16 + depth * 0.34,
      vx: -0.06 + Math.random() * 0.12,
      swayPhase: Math.random() * Math.PI * 2,
      size: depth > 0.85 ? 3 : depth > 0.45 ? 2 : 1,
      color: depth > 0.65 ? "#f5f8ff" : depth > 0.3 ? "#cadbf5" : "#97b2d9",
    };
  }

  setChristmasMode(enabled) {
    this.christmasMode = enabled;
    localStorage.setItem("occ_christmas", enabled ? "on" : "off");
    if (enabled) {
      this.burstConfetti("christmas");
    }
  }

  // Convert 1080x720 stage coords into 270x180 pixel-FX coords
  spawnBurst(stageX, stageY, count, palette, speed = 1.6, gravity = 0.05) {
    const px = stageX / 4;
    const py = stageY / 4;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.9) * speed;
      this.particles.push({
        x: px + (Math.random() - 0.5) * 6,
        y: py + (Math.random() - 0.5) * 6,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 0.5,
        gravity,
        life: 24 + Math.floor(Math.random() * 24),
        maxLife: 48,
        size: Math.random() > 0.5 ? 2 : 1,
        color: palette[Math.floor(Math.random() * palette.length)],
      });
    }
  }

  burstMove(stageX, stageY) {
    const palette = this.christmasMode
      ? ["#fff4c2", "#f6c967", "#e8f2ff", "#ffffff"]
      : ["#d7b48b", "#a97d54", "#f0dec0"];
    this.spawnBurst(stageX, stageY, this.christmasMode ? 12 : 7, palette, 1.0, 0.03);
  }

  burstCapture(stageX, stageY) {
    this.spawnBurst(stageX, stageY, 22, ["#ffdf80", "#f49742", "#c85a32", "#f3e3c6", "#5a3620"], 2.1, 0.07);
  }

  burstPowerUp(stageX, stageY) {
    this.spawnBurst(stageX, stageY, 24, ["#ffe770", "#ffb347", "#b983ff", "#ffffff"], 1.9, 0.02);
  }

  burstShield(stageX, stageY) {
    this.spawnBurst(stageX, stageY, 26, ["#8be9fd", "#50c4ff", "#e8fbff", "#ffffff"], 2.2, 0.04);
  }

  burstPromotion(stageX, stageY) {
    this.spawnBurst(stageX, stageY, 30, ["#fff29c", "#ffd15c", "#f39c38", "#ffffff"], 2.3, 0.03);
  }

  burstConfetti(kind) {
    const palettes = {
      win: ["#ffe57f", "#f6b93b", "#fff5d6", "#e58e26", "#ffffff"],
      lose: ["#a5c0d8", "#6d89a6", "#d8e6f2", "#475c73", "#8ea7c2"],
      draw: ["#ffe599", "#cbd9ea", "#f5f8ff", "#d4b475", "#9fb4cc"],
      christmas: ["#ff6b6b", "#ffe066", "#69db7c", "#ffffff", "#a5d8ff"],
    };
    const pal = palettes[kind] || palettes.win;
    for (let i = 0; i < 65; i++) {
      this.particles.push({
        x: Math.random() * this.w,
        y: -4 - Math.random() * 40,
        vx: (Math.random() - 0.5) * 1.1,
        vy: 0.55 + Math.random() * 1.3,
        gravity: 0.015,
        life: 90 + Math.floor(Math.random() * 60),
        maxLife: 150,
        size: Math.random() > 0.45 ? 2 : 1,
        color: pal[Math.floor(Math.random() * pal.length)],
      });
    }
  }

  drawFairyLights() {
    const ctx = this.ctx;
    const colors = ["#ffcf56", "#ff6b57", "#6ce08b", "#8cd8ff", "#ffaa44"];
    // Pixel wire garland across top edge
    ctx.fillStyle = "#223026";
    for (let x = 0; x < this.w; x += 2) {
      const sag = Math.round(Math.abs(Math.sin((x / 36) * Math.PI)) * 4);
      ctx.fillRect(x, 1 + sag, 2, 1);
    }
    // Twinkling pixel bulbs
    for (let i = 0; i < 15; i++) {
      const bx = 9 + i * 18;
      const sag = Math.round(Math.abs(Math.sin((bx / 36) * Math.PI)) * 4);
      const by = 2 + sag;
      const pulse = Math.sin(this.time * 0.055 + i * 1.3);
      const col = colors[i % colors.length];

      if (pulse > -0.25) {
        // Soft pixel glow
        ctx.globalAlpha = pulse > 0.35 ? 0.35 : 0.16;
        ctx.fillStyle = col;
        ctx.fillRect(bx - 1, by - 1, 4, 4);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = col;
      ctx.fillRect(bx, by, 2, 2);
      if (pulse > 0.45) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(bx, by, 1, 1);
      }
    }
  }

  loop() {
    this.time++;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    if (this.christmasMode) {
      this.drawFairyLights();

      // Update & draw pixel snow
      for (const f of this.snowflakes) {
        f.y += f.vy;
        f.x += f.vx + Math.sin(this.time * 0.02 + f.swayPhase) * 0.12;
        if (f.y > this.h + 4) {
          Object.assign(f, this.makeFlake(false));
        }
        if (f.x < -3) f.x = this.w + 2;
        if (f.x > this.w + 3) f.x = -2;

        const rx = Math.round(f.x);
        const ry = Math.round(f.y);
        ctx.fillStyle = f.color;
        if (f.size === 3) {
          // Cute 3x3 pixel '+' snowflake
          ctx.fillRect(rx, ry - 1, 1, 3);
          ctx.fillRect(rx - 1, ry, 3, 1);
        } else {
          ctx.fillRect(rx, ry, f.size, f.size);
        }
      }
    }

    // Update & draw pixel particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.life--;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.min(1, p.life / 14);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    requestAnimationFrame(this.loop);
  }
}

window.PixelFX = PixelFX;
