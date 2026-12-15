/**
 * Canvas visualizer for PerformanceData: a night sky where notes flow right to left past a playhead
 * at 30% of the width, a goose flying at the playhead on the lead line, the current chord behind
 * the scene and a piano strip that lights the sounding keys. Its look follows the instrument through
 * THEMES; the 8-bit theme draws the same scene into a small canvas and scales it up unsmoothed. It
 * reads only the performance, the instrument and the song position the page hands to draw().
 */
const GooseVisual = (() => {
  const TAU = Math.PI * 2;
  const PLAYHEAD = 0.3;
  /**
   * @typedef {object} Theme
   * @property {string[]} sky gradient stops top to bottom; flat bands in pixel art
   * @property {Record<Part, string>} colors rgb triples, used inside rgba()
   * @property {string} accent rgb triple of the playhead, the trail and the goose's glow
   * @property {[string, string]} moon lit centre and rim
   * @property {boolean} pixel pixel art: a low-resolution scene with hard edges and no glow
   */
  /** @type {Record<InstrumentId, Theme>} */
  const THEMES = {
    piano: {
      sky: ['#060519', '#141048', '#2b1f5f'],
      colors: { lead: '255, 204, 110', harmony: '125, 222, 255', bass: '182, 146, 255' },
      accent: '255, 214, 140',
      moon: ['#fffcef', '#f1dfae'],
      pixel: false,
    },
    synth: {
      sky: ['#01030f', '#061c3f', '#0b3d63'],
      colors: { lead: '255, 112, 220', harmony: '70, 255, 236', bass: '128, 140, 255' },
      accent: '110, 236, 255',
      moon: ['#f2feff', '#9fd8f2'],
      pixel: false,
    },
    chip: {
      sky: ['#000008', '#060624', '#0c0a3c', '#140e50', '#1c1262', '#261672', '#321a80'],
      colors: { lead: '252, 216, 60', harmony: '60, 216, 252', bass: '200, 112, 252' },
      accent: '252, 252, 252',
      moon: ['#fcfcfc', '#d8d8c0'],
      pixel: true,
    },
  };
  /** Pixel art draws at 1/PIXEL scale, or less coarsely on narrow screens. */
  const PIXEL = 5;
  /** When parts sound on the same key, the strip shows the first of these. */
  const KEY_PRIORITY = /** @type {Part[]} */ (['lead', 'bass', 'harmony']);
  const BLACK_KEYS = new Set([1, 3, 6, 8, 10]);
  const ONSET_GLOW = 0.45; // seconds a note stays extra bright after it starts
  const MAX_PARTICLES = 360;
  const TRAIL_SECONDS = 2.4;
  const CLIMB_SECONDS = 5;
  const FONT = "'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif";

  /** @param {number} v @param {number} lo @param {number} hi */
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /** Index of the first item that starts after t. @param {{ t: number }[]} items @param {number} t */
  function firstAfter(items, t) {
    let lo = 0;
    let hi = items.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (items[mid].t > t) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  }

  /** The last marker at or before t. @param {Marker[]} markers @param {number} t @returns {Marker | undefined} */
  const markerAt = (markers, t) => markers[firstAfter(markers, t) - 1];

  /** Seeded generator, so the stars keep their places. @param {number} seed */
  function seeded(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }

  /** @param {HTMLCanvasElement} canvas */
  function create(canvas) {
    const low = document.createElement('canvas');
    const mainContext = canvas.getContext('2d');
    const lowContext = low.getContext('2d');
    if (!mainContext || !lowContext) throw new Error('2D canvas is not available');
    const main = mainContext;
    const small = lowContext;
    /** The context this frame draws into: the page's canvas, or the small one for pixel art. */
    let g = main;
    let theme = THEMES.piano;
    /** Pixel art's scale: CSS pixels per drawn pixel; 1 otherwise. */
    let scale = 1;
    /** Rounds a CSS coordinate to the pixel-art grid. @param {number} v */
    const snap = (v) => (scale > 1 ? Math.round(v / scale) * scale : v);
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const rand = seeded(7);
    const stars = Array.from({ length: 190 }, () => ({
      x: rand(),
      y: rand() ** 1.5,
      r: 0.4 + rand() ** 3 * 1.5,
      phase: rand() * TAU,
      speed: 0.5 + rand() * 1.8,
    }));

    // CSS size in w, h; the backing store follows the device pixels exactly.
    let w = 0;
    let h = 0;
    const resize = new ResizeObserver(([entry]) => {
      w = entry.contentRect.width;
      h = entry.contentRect.height;
      const box = entry.devicePixelContentBoxSize?.[0];
      canvas.width = box ? box.inlineSize : Math.round(w * devicePixelRatio);
      canvas.height = box ? box.blockSize : Math.round(h * devicePixelRatio);
    });
    try {
      resize.observe(canvas, { box: 'device-pixel-content-box' });
    } catch {
      resize.observe(canvas); // browsers without device-pixel-content-box
    }

    /** @type {PerformanceData | null} */
    let perf = null;
    /** @type {NoteEvent[]} */
    let leads = [];
    let longest = 0;
    let pitchLo = 36;
    let pitchHi = 84;
    let keyLo = 36;
    let keyHi = 83;

    const goose = { x: 0, y: 0, size: 0, tilt: 0, flap: 0, placed: false };
    /** @type {{ x: number, y: number, vx: number, vy: number, life: number, max: number, color: string }[]} */
    let particles = [];
    /** Song time and height of the goose on recent frames. @type {{ pos: number, y: number }[]} */
    let trail = [];
    let lastPos = 0;
    let lastNow = 0;
    let endedAt = -1;

    /** @param {PerformanceData} p */
    function setPerformance(p) {
      perf = p;
      leads = p.notes.filter((n) => n.part === 'lead');
      longest = p.notes.reduce((max, n) => Math.max(max, n.d), 0);
      const lo = p.notes.reduce((min, n) => Math.min(min, n.midi), 127);
      const hi = p.notes.reduce((max, n) => Math.max(max, n.midi), 0);
      const pad = Math.max(2, (24 - (hi - lo)) / 2);
      pitchLo = lo - pad;
      pitchHi = hi + pad;
      keyLo = Math.floor(lo / 12) * 12;
      keyHi = Math.max(Math.ceil((hi + 1) / 12) * 12, keyLo + 36) - 1;
      particles = [];
      trail = [];
    }

    /** @param {number} now @param {number} drift @param {boolean} still @param {number} bottom */
    function sky(now, drift, still, bottom) {
      if (theme.pixel) {
        const band = h / theme.sky.length;
        theme.sky.forEach((color, i) => {
          g.fillStyle = color;
          g.fillRect(0, snap(i * band), w, snap((i + 1) * band) - snap(i * band));
        });
      } else {
        const bg = g.createLinearGradient(0, 0, 0, h);
        theme.sky.forEach((color, i) => bg.addColorStop(i / (theme.sky.length - 1), color));
        g.fillStyle = bg;
        g.fillRect(0, 0, w, h);
      }
      for (const s of stars) {
        const x = (((s.x * w - drift * s.r) % w) + w) % w;
        const twinkle = still ? 0.75 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * s.speed + s.phase));
        if (theme.pixel) {
          if (s.r < 1 || twinkle < 0.5) continue; // the brighter stars, on or off
          g.fillStyle = '#fcfcfc';
          g.fillRect(snap(x), snap(s.y * bottom), scale, scale);
          continue;
        }
        g.fillStyle = `rgba(255, 250, 235, ${twinkle * (0.35 + s.r / 2.4)})`;
        g.beginPath();
        g.arc(x, s.y * bottom, s.r, 0, TAU);
        g.fill();
      }
    }

    /** @param {number} mx @param {number} my @param {number} r */
    function moon(mx, my, r) {
      const [lit, rim] = theme.moon;
      if (theme.pixel) {
        g.fillStyle = lit;
      } else {
        const halo = g.createRadialGradient(mx, my, r * 0.8, mx, my, r * 5);
        halo.addColorStop(0, `rgba(${theme.accent}, 0.22)`);
        halo.addColorStop(1, `rgba(${theme.accent}, 0)`);
        g.fillStyle = halo;
        g.beginPath();
        g.arc(mx, my, r * 5, 0, TAU);
        g.fill();
        const disc = g.createRadialGradient(mx - r * 0.35, my - r * 0.35, r * 0.1, mx, my, r);
        disc.addColorStop(0, lit);
        disc.addColorStop(1, rim);
        g.fillStyle = disc;
      }
      g.beginPath();
      g.arc(mx, my, r, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(190, 165, 120, 0.22)';
      for (const [dx, dy, cr] of [[0.3, -0.2, 0.18], [-0.25, 0.25, 0.13], [0.1, 0.45, 0.09], [-0.4, -0.3, 0.08]]) {
        g.beginPath();
        g.arc(mx + dx * r, my + dy * r, cr * r, 0, TAU);
        g.fill();
      }
    }

    /** One wing in the goose's unit space; f in -1..1 lifts it (up) or drops it (down). @param {number} f @param {boolean} far */
    function wing(f, far) {
      const y = (/** @type {number} */ k) => -0.06 - k * f;
      g.save();
      if (far) {
        g.translate(-0.05, -0.04);
        g.fillStyle = '#8f98c2';
      } else {
        const fill = g.createLinearGradient(0, 0, 0, y(0.75));
        fill.addColorStop(0, '#ffffff');
        fill.addColorStop(1, '#d3d9f0');
        g.fillStyle = fill;
      }
      g.beginPath();
      g.moveTo(0.18, -0.06);
      g.bezierCurveTo(0.15, y(0.36), 0.03, y(0.64), -0.15, y(0.76));
      g.quadraticCurveTo(-0.17, y(0.6), -0.21, y(0.55));
      g.quadraticCurveTo(-0.22, y(0.38), -0.27, y(0.32));
      g.quadraticCurveTo(-0.26, y(0.14), -0.3, -0.04);
      g.closePath();
      g.fill();
      if (!far) {
        g.strokeStyle = 'rgba(120, 132, 178, 0.55)';
        g.lineWidth = 0.012;
        g.beginPath();
        for (const k of [0.62, 0.46, 0.3]) {
          g.moveTo(-0.08, y(k - 0.06));
          g.lineTo(-0.2, y(k));
        }
        g.stroke();
      }
      g.restore();
    }

    /** A white domestic goose facing right, body length about 1 unit. */
    function drawGoose() {
      const f = Math.sin(goose.flap) * (reducedMotion.matches ? 0.6 : 1);
      g.save();
      g.translate(goose.x, goose.y + Math.sin(goose.flap + 1) * goose.size * 0.03);
      g.rotate(goose.tilt);
      g.scale(goose.size, goose.size);
      if (!theme.pixel) {
        const glow = g.createRadialGradient(0, 0, 0.1, 0, 0, 1.3);
        glow.addColorStop(0, `rgba(${theme.accent}, 0.22)`);
        glow.addColorStop(1, `rgba(${theme.accent}, 0)`);
        g.fillStyle = glow;
        g.beginPath();
        g.arc(0, 0, 1.3, 0, TAU);
        g.fill();
      }

      wing(f, true);
      g.fillStyle = '#d6daea';
      g.beginPath();
      g.moveTo(-0.36, -0.05);
      g.lineTo(-0.62, -0.13);
      g.quadraticCurveTo(-0.55, -0.02, -0.6, 0.07);
      g.lineTo(-0.34, 0.07);
      g.closePath();
      g.fill();
      g.fillStyle = '#f08a3c';
      g.beginPath();
      g.ellipse(-0.3, 0.16, 0.08, 0.026, 0.25, 0, TAU);
      g.fill();
      const body = g.createLinearGradient(0, -0.18, 0, 0.18);
      body.addColorStop(0, '#ffffff');
      body.addColorStop(1, '#c4cbe6');
      g.fillStyle = body;
      g.beginPath();
      g.ellipse(0, 0, 0.44, 0.17, -0.05, 0, TAU);
      g.fill();
      g.strokeStyle = '#f6f6fb';
      g.lineWidth = 0.1;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(0.28, -0.05);
      g.quadraticCurveTo(0.55, -0.17, 0.8, -0.16);
      g.stroke();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(0.83, -0.165, 0.085, 0.066, -0.1, 0, TAU);
      g.fill();
      g.fillStyle = '#ff9f43';
      g.beginPath();
      g.moveTo(0.89, -0.195);
      g.quadraticCurveTo(1.03, -0.17, 1.06, -0.145);
      g.lineTo(0.9, -0.128);
      g.closePath();
      g.fill();
      g.beginPath();
      g.arc(0.9, -0.205, 0.028, 0, TAU); // the knob above a domestic goose's beak
      g.fill();
      g.fillStyle = '#1b1838';
      g.beginPath();
      g.arc(0.85, -0.185, 0.016, 0, TAU);
      g.fill();
      wing(f, false);
      g.restore();
    }

    /** @param {number} top @param {Map<number, Part>} lit */
    function piano(top, lit) {
      const height = h - top;
      const whites = [];
      for (let m = keyLo; m <= keyHi; m++) if (!BLACK_KEYS.has(m % 12)) whites.push(m);
      const ww = w / whites.length;
      g.fillStyle = 'rgba(6, 5, 22, 0.6)';
      g.fillRect(0, top - 4, w, height + 4);
      whites.forEach((m, i) => {
        const part = lit.get(m);
        g.fillStyle = part ? `rgba(${theme.colors[part]}, 0.92)` : 'rgba(226, 222, 255, 0.16)';
        g.fillRect(snap(i * ww) + 0.5, top, snap((i + 1) * ww) - snap(i * ww) - 1, height);
      });
      const bw = ww * 0.62;
      let white = 0;
      for (let m = keyLo; m <= keyHi; m++) {
        if (!BLACK_KEYS.has(m % 12)) {
          white++;
          continue;
        }
        const part = lit.get(m);
        g.fillStyle = part ? `rgba(${theme.colors[part]}, 0.95)` : '#0b0a24';
        g.fillRect(snap(white * ww - bw / 2), top, Math.max(scale, snap(bw)), snap(height * 0.62));
      }
      g.fillStyle = `rgba(${theme.accent}, 0.35)`;
      g.fillRect(0, top - 4, w, 1);
    }

    /**
     * Draws one frame.
     * @param {number} pos song seconds
     * @param {TransportKind} phase
     */
    function draw(pos, phase) {
      if (!perf || !w || !h) return;
      const now = performance.now() / 1000;
      const dt = lastNow ? Math.min(0.1, now - lastNow) : 0;
      lastNow = now;
      const still = reducedMotion.matches;
      const playing = phase === 'playing';
      if (phase === 'ended' && endedAt < 0) endedAt = now;
      if (phase !== 'ended') endedAt = -1;

      if (theme.pixel) {
        scale = clamp(Math.round(w / 288), 3, PIXEL);
        const lw = Math.ceil(w / scale);
        const lh = Math.ceil(h / scale);
        if (low.width !== lw || low.height !== lh) Object.assign(low, { width: lw, height: lh });
        g = small;
        g.setTransform(1 / scale, 0, 0, 1 / scale, 0, 0);
      } else {
        scale = 1;
        g = main;
        g.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      }
      const pianoTop = snap(h - clamp(h * 0.1, 38, 76));
      const top = Math.max(100, h * 0.17);
      const bottom = pianoTop - 20;
      const px = w * PLAYHEAD;
      const pps = clamp(w / 7, 60, 190); // pixels per song second
      /** @param {number} t */
      const X = (t) => px + (t - pos) * pps;
      /** @param {number} m */
      const Y = (m) => bottom - ((m - pitchLo) / (pitchHi - pitchLo)) * (bottom - top);
      const moonR = clamp(Math.min(w, h) * 0.055, 16, 52);
      const moonX = w * 0.84;
      const moonY = Math.max(moonR * 2, h * 0.17);

      sky(now, still ? 0 : pos * 6, still, bottom);
      moon(moonX, moonY, moonR);

      const chord = markerAt(perf.chords, pos);
      if (chord) {
        g.font = `700 ${Math.round(h * 0.3)}px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = 'rgba(235, 230, 255, 0.06)';
        g.fillText(chord.label, w * 0.6, (top + bottom) / 2);
      }

      // Goose: height follows the lead note sounding now, smoothed; at the end it climbs to the moon.
      const lead = leads[firstAfter(leads, pos) - 1] ?? leads[0];
      // Pixel art draws the goose larger, so its neck and beak survive the coarse grid.
      const size = clamp(h * 0.1, 40, 96) * (theme.pixel ? 1.5 : 1);
      const climb = endedAt < 0 ? 0 : clamp((now - endedAt) / (still ? CLIMB_SECONDS * 1.6 : CLIMB_SECONDS), 0, 1);
      const ease = climb * climb * (3 - 2 * climb);
      const leadY = lead ? Y(lead.midi) : (top + bottom) / 2;
      const target = {
        x: px + (moonX - moonR * 0.2 - px) * ease,
        y: leadY + (moonY + moonR * 0.15 - leadY) * ease,
        size: size * (1 - 0.62 * ease),
      };
      if (!goose.placed) Object.assign(goose, target, { placed: true });
      const follow = 1 - Math.exp(-(still ? 2.5 : 6) * dt);
      const prevY = goose.y;
      goose.x += (target.x - goose.x) * follow;
      goose.y += (target.y - goose.y) * follow;
      goose.size += (target.size - goose.size) * follow;
      const vy = dt ? (goose.y - prevY) / dt : 0;
      goose.tilt += (clamp(vy * 0.0025, -0.45, 0.45) - goose.tilt) * follow;
      goose.flap += dt * (phase === 'ended' ? 8 : playing ? 6.5 : 4) * (still ? 0.5 : 1);

      if (pos < lastPos || pos - lastPos > 1) trail = [];
      if (playing && (!trail.length || pos > trail[trail.length - 1].pos)) trail.push({ pos, y: goose.y });
      trail = trail.filter((p) => pos - p.pos < TRAIL_SECONDS);
      if (trail.length > 1 && endedAt < 0) {
        const tail = goose.size * 0.55;
        g.lineCap = 'round';
        for (let i = 1; i < trail.length; i++) {
          const a = i / trail.length;
          g.strokeStyle = `rgba(${theme.accent}, ${a * 0.3})`;
          g.lineWidth = 1 + a * goose.size * 0.06;
          g.beginPath();
          g.moveTo(X(trail[i - 1].pos) - tail, trail[i - 1].y);
          g.lineTo(X(trail[i].pos) - tail, trail[i].y);
          g.stroke();
        }
      }

      // Notes as glowing ribbons; brighter while sounding, brightest just after their onset.
      const notes = perf.notes;
      const row = (bottom - top) / (pitchHi - pitchLo);
      const thick = clamp(row * 0.75, 3, 12);
      const end = pos + (w - px) / pps;
      /** @type {Map<number, Part>} */
      const lit = new Map();
      if (!theme.pixel) g.globalCompositeOperation = 'lighter';
      for (let i = firstAfter(notes, pos - px / pps - longest); i < notes.length && notes[i].t < end; i++) {
        const n = notes[i];
        const x0 = X(n.t);
        const x1 = Math.max(X(n.t + n.d), x0 + thick);
        if (x1 < 0) continue;
        const y = Y(n.midi);
        const sounding = n.t <= pos && pos < n.t + n.d;
        if (sounding && n.midi >= keyLo && n.midi <= keyHi) {
          const shown = lit.get(n.midi);
          if (!shown || KEY_PRIORITY.indexOf(n.part) < KEY_PRIORITY.indexOf(shown)) lit.set(n.midi, n.part);
        }
        const flash = sounding && pos - n.t < ONSET_GLOW ? 1 - (pos - n.t) / ONSET_GLOW : 0;
        const alpha = (sounding ? 0.8 + 0.2 * flash : n.t > pos ? 0.5 : 0.2) * (0.6 + 0.4 * n.vel);
        const rgb = theme.colors[n.part];
        if (theme.pixel) {
          // Hard rectangles: full colour while sounding, dimmer before and after.
          g.fillStyle = `rgba(${rgb}, ${sounding ? 1 : n.t > pos ? 0.7 : 0.35})`;
          const y0 = snap(y - thick / 2);
          g.fillRect(snap(x0), y0, Math.max(scale, snap(x1) - snap(x0)), Math.max(2 * scale, snap(y + thick / 2) - y0));
          if (flash) {
            g.fillStyle = '#fcfcfc';
            g.fillRect(snap(x0), y0, Math.max(scale, snap(Math.min(x1 - x0, pps * 0.4))), scale);
          }
          continue;
        }
        g.fillStyle = `rgba(${rgb}, ${alpha * 0.2})`;
        g.beginPath();
        g.roundRect(x0 - 3, y - thick, x1 - x0 + 6, thick * 2, thick);
        g.fill();
        g.fillStyle = `rgba(${rgb}, ${alpha})`;
        g.beginPath();
        g.roundRect(x0, y - thick / 2, x1 - x0, thick, thick / 2);
        g.fill();
        if (flash) {
          g.fillStyle = `rgba(255, 255, 255, ${flash * 0.55})`;
          g.beginPath();
          g.roundRect(x0, y - thick / 6, Math.min(x1 - x0, pps * 0.6), thick / 3, thick / 6);
          g.fill();
        }
      }

      // Sparks where a note starts at the playhead.
      if (playing && !still && pos > lastPos && pos - lastPos < 0.5) {
        for (let i = firstAfter(notes, lastPos); i < notes.length && notes[i].t <= pos; i++) {
          const n = notes[i];
          for (let k = Math.round(2 + n.vel * 6); k > 0 && particles.length < MAX_PARTICLES; k--) {
            const angle = Math.random() * TAU;
            const speed = 20 + Math.random() * 70;
            const life = 0.5 + Math.random() * 0.6;
            particles.push({
              x: px,
              y: Y(n.midi),
              vx: Math.cos(angle) * speed - pps * 0.35,
              vy: Math.sin(angle) * speed - 12,
              life,
              max: life,
              color: theme.colors[n.part],
            });
          }
        }
      }
      for (const p of particles) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const a = Math.max(0, p.life / p.max);
        g.fillStyle = `rgba(${p.color}, ${a})`;
        if (theme.pixel) {
          g.fillRect(snap(p.x), snap(p.y), scale, scale);
          continue;
        }
        g.beginPath();
        g.arc(p.x, p.y, 0.6 + a * 1.6, 0, TAU);
        g.fill();
      }
      particles = particles.filter((p) => p.life > 0);

      if (theme.pixel) {
        g.fillStyle = `rgba(${theme.accent}, 0.3)`;
        g.fillRect(snap(px), snap(top - 30), scale, snap(bottom - top + 40));
      } else {
        const line = g.createLinearGradient(0, top - 30, 0, bottom + 10);
        line.addColorStop(0, `rgba(${theme.accent}, 0)`);
        line.addColorStop(0.5, `rgba(${theme.accent}, 0.22)`);
        line.addColorStop(1, `rgba(${theme.accent}, 0)`);
        g.fillStyle = line;
        g.fillRect(px - 0.75, top - 30, 1.5, bottom - top + 40);
        g.globalCompositeOperation = 'source-over';
      }

      drawGoose();
      piano(pianoTop, lit);
      lastPos = pos;

      if (theme.pixel) {
        main.setTransform(1, 0, 0, 1, 0, 0);
        main.imageSmoothingEnabled = false;
        main.drawImage(low, 0, 0, low.width * scale * (canvas.width / w), low.height * scale * (canvas.height / h));
      }
    }

    /** @param {InstrumentId} id */
    function setInstrument(id) {
      theme = THEMES[id];
    }

    return { setPerformance, setInstrument, draw };
  }

  return { create, markerAt };
})();
