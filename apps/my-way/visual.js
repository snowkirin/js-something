const WayVisual = (() => {
  const TAU = Math.PI * 2;
  const PLAYHEAD = 0.3;
  /**
   * Colours written as 'r, g, b' go through rgba(); the rest are CSS colours.
   * @typedef {object} Theme
   * @property {Record<Part, string>} colors
   * @property {string} beam
   * @property {string} call footlights at the curtain call
   * @property {string[]} washes coloured lights on the back wall, from the left then the right
   * @property {string[]} wall
   * @property {string[]} floor
   * @property {string} seam
   * @property {boolean} grid
   * @property {[string, string, string]} velvet fold shadow, cloth, fold highlight
   * @property {string} trim
   * @property {string[]} apron
   * @property {string} lamp
   * @property {boolean} pixel
   */
  /** @type {Record<InstrumentId, Theme>} */
  const THEMES = {
    piano: {
      colors: { lead: '255, 206, 120', harmony: '255, 124, 142', bass: '134, 168, 255' },
      beam: '255, 224, 164',
      call: '255, 176, 90',
      washes: [],
      wall: ['#040103', '#0d0407', '#1a080c'],
      floor: ['#140804', '#2a150b', '#432310'],
      seam: 'rgba(0, 0, 0, 0.5)',
      grid: false,
      velvet: ['#2a0209', '#6c0a1b', '#ae2a3d'],
      trim: '#d6a044',
      apron: ['#20100a', '#060201'],
      lamp: '#3c2512',
      pixel: false,
    },
    synth: {
      colors: { lead: '255, 96, 216', harmony: '64, 236, 255', bass: '150, 132, 255' },
      beam: '178, 238, 255',
      call: '110, 226, 255',
      washes: ['255, 64, 204', '40, 224, 255'],
      wall: ['#010107', '#04051a', '#0a0e32'],
      floor: ['#03041a', '#070a24', '#0b0e30'],
      seam: 'rgba(255, 84, 216, 0.5)',
      grid: true,
      velvet: ['#060318', '#170a3c', '#3a2086'],
      trim: '#4df0ff',
      apron: ['#0b0d2a', '#020207'],
      lamp: '#1c1e48',
      pixel: false,
    },
    chip: {
      colors: { lead: '252, 216, 60', harmony: '60, 188, 252', bass: '184, 120, 248' },
      beam: '252, 236, 164',
      call: '248, 184, 0',
      washes: [],
      wall: ['#000000', '#080418', '#100828', '#180c38'],
      floor: ['#3c1c00', '#583000', '#7c4400'],
      seam: '#1c0c00',
      grid: false,
      velvet: ['#580000', '#a81000', '#e43c1c'],
      trim: '#f8b800',
      apron: ['#281400', '#000000'],
      lamp: '#503000',
      pixel: true,
    },
  };
  const PIXEL = 5;
  /** A footlight two parts share shows the later one here. */
  const PARTS = /** @type {Part[]} */ (['harmony', 'bass', 'lead']);
  const ONSET_GLOW = 0.45;
  const MAX_SPARKS = 240;
  const MOTES = 110;
  const TRAIL_SECONDS = 2.4;
  const TRAIL_CAP = 512;
  const CLOSE_SECONDS = 2.8;
  const OPEN_SECONDS = 1.2;
  const LAMP_FADE = 4;
  const FOLDS = 9;
  const BEAM_MOUTH = 4;
  const FONT = "'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif";

  /** @param {number} v @param {number} lo @param {number} hi */
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  /** @param {number} x */
  const smooth = (x) => x * x * (3 - 2 * x);
  /** @param {string} rgb @param {number} a */
  const rgba = (rgb, a) => `rgba(${rgb}, ${a})`;

  /** @param {{ t: number }[]} items @param {number} t */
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

  /** @param {Marker[]} markers @param {number} t @returns {Marker | undefined} */
  const markerAt = (markers, t) => markers[firstAfter(markers, t) - 1];

  /** @param {number} seed */
  function seeded(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }

  function canvas2d() {
    const el = document.createElement('canvas');
    const c = el.getContext('2d');
    if (!c) throw new Error('2D canvas is not available');
    return { el, c };
  }

  /**
   * Spreads colours evenly over [from, from + span], as soft blends or as hard bands.
   * @param {CanvasGradient} grad @param {number} from @param {number} span @param {string[]} colors @param {boolean} hard
   */
  function bands(grad, from, span, colors, hard) {
    const step = span / colors.length;
    colors.forEach((color, i) => {
      if (hard) {
        grad.addColorStop(from + i * step, color);
        grad.addColorStop(Math.min(1, from + (i + 1) * step), color);
      } else grad.addColorStop(from + (i + 0.5) * step, color);
    });
  }

  /** Footlight glow on the stage, anchored at the bottom centre. @param {string} rgb */
  function glowSprite(rgb) {
    const { el, c } = canvas2d();
    Object.assign(el, { width: 64, height: 128 });
    const grad = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, rgba(rgb, 0.9));
    grad.addColorStop(0.12, rgba(rgb, 0.45));
    grad.addColorStop(0.45, rgba(rgb, 0.12));
    grad.addColorStop(1, rgba(rgb, 0));
    c.setTransform(32, 0, 0, 128, 32, 128);
    c.fillStyle = grad;
    c.fillRect(-1, -1, 2, 1);
    return el;
  }

  /**
   * The paints a theme reuses every frame. Gradients are in unit space and get stretched into place.
   * @param {Theme} t @param {CanvasRenderingContext2D} c
   */
  function dress(t, c) {
    const [shadow, cloth, light] = t.velvet;
    const folds = c.createLinearGradient(0, 0, 1, 0);
    for (let k = 0; k < FOLDS; k++) bands(folds, k / FOLDS, 1 / FOLDS, [shadow, cloth, light, cloth], t.pixel);
    const shade = c.createLinearGradient(0, 0, 0, 1);
    const edge = c.createLinearGradient(0, 0, 1, 0);
    /** @type {CanvasGradient | CanvasPattern} */
    let beam;
    if (t.pixel) {
      bands(shade, 0, 0.3, ['rgba(0, 0, 0, 0.55)', 'rgba(0, 0, 0, 0.3)', 'rgba(0, 0, 0, 0)'], true);
      bands(edge, 0, 1, ['rgba(0, 0, 0, 0.5)', 'rgba(0, 0, 0, 0.25)'], true);
      const tile = canvas2d();
      Object.assign(tile.el, { width: 2, height: 2 });
      tile.c.fillStyle = rgba(t.beam, 0.5);
      tile.c.fillRect(0, 0, 1, 1);
      tile.c.fillRect(1, 1, 1, 1);
      const dither = c.createPattern(tile.el, 'repeat');
      if (!dither) throw new Error('2D canvas pattern is not available');
      beam = dither;
    } else {
      shade.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
      shade.addColorStop(0.3, 'rgba(0, 0, 0, 0.14)');
      shade.addColorStop(0.75, 'rgba(0, 0, 0, 0)');
      shade.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
      edge.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
      edge.addColorStop(1, 'rgba(0, 0, 0, 0)');
      const cone = c.createLinearGradient(0, 0, 0, 1);
      cone.addColorStop(0, rgba(t.beam, 0));
      cone.addColorStop(0.3, rgba(t.beam, 0.05));
      cone.addColorStop(1, rgba(t.beam, 0.2));
      beam = cone;
    }
    const pool = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    pool.addColorStop(0, rgba(t.beam, 0.55));
    pool.addColorStop(0.5, rgba(t.beam, 0.3));
    pool.addColorStop(0.8, rgba(t.beam, 0.1));
    pool.addColorStop(1, rgba(t.beam, 0));
    return {
      fill: { lead: `rgb(${t.colors.lead})`, harmony: `rgb(${t.colors.harmony})`, bass: `rgb(${t.colors.bass})` },
      light: `rgb(${t.beam})`,
      pale: rgba(t.beam, 0.3),
      call: `rgb(${t.call})`,
      folds,
      shade,
      edge,
      beam,
      pool,
      glow: {
        lead: glowSprite(t.colors.lead),
        harmony: glowSprite(t.colors.harmony),
        bass: glowSprite(t.colors.bass),
        call: glowSprite(t.call),
      },
    };
  }

  /** @param {HTMLCanvasElement} canvas */
  function create(canvas) {
    const low = document.createElement('canvas');
    const mainContext = canvas.getContext('2d');
    const lowContext = low.getContext('2d');
    if (!mainContext || !lowContext) throw new Error('2D canvas is not available');
    const main = mainContext;
    const small = lowContext;
    /** @param {Theme} t */
    const dressed = (t) => dress(t, t.pixel ? small : main);
    const looks = { piano: dressed(THEMES.piano), synth: dressed(THEMES.synth), chip: dressed(THEMES.chip) };
    let g = main;
    let theme = THEMES.piano;
    let look = looks.piano;
    let scale = 1;
    let ux = 1;
    let uy = 1;
    /** @param {number} v */
    const snap = (v) => (scale > 1 ? Math.round(v / scale) * scale : v);
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

    const rand = seeded(7);
    const motes = {
      u: new Float32Array(MOTES),
      v: new Float32Array(MOTES),
      drift: new Float32Array(MOTES),
      speed: new Float32Array(MOTES),
      phase: new Float32Array(MOTES),
      size: new Float32Array(MOTES),
    };
    for (let i = 0; i < MOTES; i++) {
      motes.u[i] = rand();
      motes.v[i] = rand() * 1.7 - 0.85;
      motes.drift[i] = (rand() - 0.35) * 0.05;
      motes.speed[i] = 0.4 + rand() * 1.4;
      motes.phase[i] = rand() * TAU;
      motes.size[i] = 0.8 + rand() ** 2 * 1.8;
    }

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

    const spot = { x: 0, y: 0, r: 0, glow: 0, placed: false };
    const sparks = {
      x: new Float32Array(MAX_SPARKS),
      y: new Float32Array(MAX_SPARKS),
      vx: new Float32Array(MAX_SPARKS),
      vy: new Float32Array(MAX_SPARKS),
      life: new Float32Array(MAX_SPARKS),
      max: new Float32Array(MAX_SPARKS),
      part: new Uint8Array(MAX_SPARKS),
      count: 0,
    };
    const trail = { pos: new Float64Array(TRAIL_CAP), y: new Float32Array(TRAIL_CAP), head: 0, count: 0 };
    const lit = new Uint8Array(128);
    const lamp = new Float32Array(128);
    const tint = new Uint8Array(128);
    let curtain = 0;
    let at = 0;
    let lastPos = 0;
    let lastNow = 0;
    let font = '';
    let fontFor = 0;

    const box = {
      top: 0, bottom: 0, valance: 0, foot: 0, lip: 0, floorTop: 0, hem: 0, leg: 0,
      px: 0, pps: 0, sp: 0, hoodW: 0, hoodH: 0, hoodY: 0, glassH: 0,
    };
    const back = document.createElement('canvas');
    const front = document.createElement('canvas');
    const built = { theme: /** @type {Theme | null} */ (null), w: 0, h: 0, cw: 0, ch: 0, lo: 0, hi: 0 };

    /** @param {number} t */
    const X = (t) => box.px + (t - at) * box.pps;
    /** @param {number} m */
    const Y = (m) => box.bottom - ((m - pitchLo) / (pitchHi - pitchLo)) * (box.bottom - box.top);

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
      sparks.count = 0;
      trail.count = 0;
      lamp.fill(0);
    }

    function layout() {
      box.valance = snap(clamp(h * 0.085, 40, 84));
      box.foot = snap(clamp(h * 0.065, 22, 46));
      box.lip = snap(h - box.foot);
      box.floorTop = snap(box.lip - clamp(h * 0.15, 56, 130));
      box.hem = snap(box.lip - (box.lip - box.floorTop) * 0.3);
      box.top = Math.max(150, h * 0.2);
      box.bottom = box.floorTop - 18;
      box.leg = snap(clamp(w * 0.07, 24, 110));
      box.px = w * PLAYHEAD;
      box.pps = clamp(w / 7, 60, 190);
      box.sp = w / (keyHi - keyLo + 1);
      box.hoodW = Math.max(scale, snap(box.sp * 0.62));
      box.hoodH = snap(clamp(box.foot * 0.45, 8, 18));
      box.hoodY = snap(box.lip - box.hoodH * 0.55);
      box.glassH = Math.max(scale, snap(box.hoodH * 0.3));
    }

    /** @param {string[]} colors @param {number} y0 @param {number} y1 */
    function fillRows(colors, y0, y1) {
      if (theme.pixel) {
        const band = (y1 - y0) / colors.length;
        colors.forEach((color, i) => {
          g.fillStyle = color;
          g.fillRect(0, snap(y0 + i * band), w, snap(y0 + (i + 1) * band) - snap(y0 + i * band));
        });
        return;
      }
      const grad = g.createLinearGradient(0, y0, 0, y1);
      colors.forEach((color, i) => grad.addColorStop(i / (colors.length - 1), color));
      g.fillStyle = grad;
      g.fillRect(0, y0, w, y1 - y0);
    }

    function paintBack() {
      const { floorTop, lip } = box;
      fillRows(theme.wall, 0, floorTop);
      g.globalCompositeOperation = 'lighter';
      theme.washes.forEach((rgb, i) => {
        const side = i === 0 ? -1 : 1;
        const from = w / 2 + side * w * 0.46;
        const to = w / 2 + side * w * 0.14;
        const grad = g.createLinearGradient(from, 0, to, floorTop);
        grad.addColorStop(0, rgba(rgb, 0));
        grad.addColorStop(0.45, rgba(rgb, 0.06));
        grad.addColorStop(1, rgba(rgb, 0.15));
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(from - w * 0.02, 0);
        g.lineTo(from + w * 0.02, 0);
        g.lineTo(to + w * 0.2, floorTop);
        g.lineTo(to - w * 0.2, floorTop);
        g.fill();
      });
      if (!theme.pixel) {
        const haze = h * 0.2;
        const horizon = g.createLinearGradient(0, floorTop - haze, 0, floorTop);
        horizon.addColorStop(0, rgba(theme.beam, 0));
        horizon.addColorStop(1, rgba(theme.beam, 0.07));
        g.fillStyle = horizon;
        g.fillRect(0, floorTop - haze, w, haze);
      }
      g.globalCompositeOperation = 'source-over';

      fillRows(theme.floor, floorTop, lip);
      const depth = lip - floorTop;
      const vx = w / 2;
      const vy = floorTop - depth * 2.4;
      const spread = w * 1.7;
      const planks = 24;
      g.save();
      g.beginPath();
      g.rect(0, floorTop, w, depth);
      g.clip();
      g.strokeStyle = theme.seam;
      g.lineWidth = theme.pixel ? scale : 1;
      if (theme.grid) {
        g.shadowColor = theme.seam;
        g.shadowBlur = 8;
      }
      g.beginPath();
      for (let i = 0; i <= planks; i++) {
        g.moveTo(vx, vy);
        g.lineTo(vx - spread / 2 + (spread * i) / planks, lip);
      }
      if (theme.grid) {
        for (let j = 1; j <= 6; j++) {
          const y = floorTop + depth * (j / 6) ** 1.7;
          g.moveTo(0, y);
          g.lineTo(w, y);
        }
      }
      g.stroke();
      g.restore();
      g.fillStyle = 'rgba(0, 0, 0, 0.5)';
      g.fillRect(0, floorTop, w, theme.pixel ? scale : 2);
    }

    function paintFront() {
      const { valance, lip, foot } = box;
      const [shadow, cloth, light] = theme.velvet;
      const line = theme.pixel ? scale : Math.max(2, valance * 0.045);
      const swags = Math.max(3, Math.round(w / 220));
      const sw = w / swags;
      const sag = valance * 0.42;
      /** @param {number} x */
      const hang = (x) => {
        const k = (x % sw) / sw;
        return valance + 4 * sag * k * (1 - k);
      };
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(w, 0);
      if (theme.pixel) {
        for (let x = Math.ceil(w / scale) * scale; x > 0; x -= scale) {
          const y = snap(hang(x - scale / 2));
          g.lineTo(x, y);
          g.lineTo(x - scale, y);
        }
      } else {
        g.lineTo(w, valance);
        for (let i = swags - 1; i >= 0; i--) g.quadraticCurveTo((i + 0.5) * sw, valance + 2 * sag, i * sw, valance);
      }
      g.closePath();
      const drape = g.createLinearGradient(0, 0, w, 0);
      for (let k = 0; k < swags * 3; k++) bands(drape, k / (swags * 3), 1 / (swags * 3), [shadow, cloth, light, cloth], theme.pixel);
      g.fillStyle = drape;
      g.fill();
      const dim = g.createLinearGradient(0, 0, 0, valance + sag);
      dim.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
      dim.addColorStop(0.55, 'rgba(0, 0, 0, 0.05)');
      dim.addColorStop(1, 'rgba(0, 0, 0, 0.3)');
      g.fillStyle = dim;
      g.fill();
      g.fillStyle = theme.trim;
      g.fillRect(0, snap(valance * 0.3), w, line);

      const fringe = valance * 0.14;
      if (theme.pixel) {
        for (let x = 0; x < w; x += scale) {
          const y = snap(hang(x + scale / 2));
          g.fillRect(x, y - scale, scale, scale);
          if (Math.round(x / scale) % 2 === 0) g.fillRect(x, y, scale, snap(fringe));
        }
      } else {
        g.strokeStyle = theme.trim;
        g.lineWidth = line;
        g.beginPath();
        for (let i = 0; i < swags; i++) {
          g.moveTo(i * sw, valance);
          g.quadraticCurveTo((i + 0.5) * sw, valance + 2 * sag, (i + 1) * sw, valance);
        }
        g.stroke();
        g.lineWidth = 1;
        g.globalAlpha = 0.8;
        g.beginPath();
        for (let x = 0; x < w; x += 3) {
          g.moveTo(x, hang(x));
          g.lineTo(x, hang(x) + fringe);
        }
        g.stroke();
        g.globalAlpha = 1;
      }
      const knot = Math.max(scale, snap(valance * 0.08));
      for (let i = 0; i <= swags; i++) {
        const x = snap(i * sw);
        g.fillRect(x - knot / 2, valance, knot, snap(sag * 0.8));
        g.fillRect(x - knot, valance + snap(sag * 0.8), knot * 2, knot * 2.5);
      }

      fillRows(theme.apron, lip, h);
      g.fillStyle = 'rgba(255, 255, 255, 0.12)';
      g.fillRect(0, lip, w, theme.pixel ? scale : 1.5);
      const { sp, hoodW, hoodH, hoodY, glassH } = box;
      for (let m = keyLo; m <= keyHi; m++) {
        const x = snap((m - keyLo + 0.5) * sp - hoodW / 2);
        g.fillStyle = 'rgba(0, 0, 0, 0.7)';
        g.beginPath();
        g.roundRect(x - scale, hoodY, hoodW + 2 * scale, hoodH, theme.pixel ? 0 : [hoodH / 2, hoodH / 2, 2, 2]);
        g.fill();
        g.fillStyle = theme.lamp;
        g.fillRect(x, hoodY, hoodW, glassH);
      }
      g.fillStyle = 'rgba(0, 0, 0, 0.35)';
      g.fillRect(0, lip + foot * 0.6, w, foot * 0.4);
    }

    /** @param {HTMLCanvasElement} layer @param {() => void} paint */
    function bake(layer, paint) {
      const target = theme.pixel ? low : canvas;
      Object.assign(layer, { width: target.width, height: target.height });
      const c = layer.getContext('2d');
      if (!c) throw new Error('2D canvas is not available');
      c.setTransform(ux, 0, 0, uy, 0, 0);
      const surface = g;
      g = c;
      paint();
      g = surface;
    }

    function stage() {
      const target = theme.pixel ? low : canvas;
      if (
        built.theme === theme && built.w === w && built.h === h && built.cw === target.width &&
        built.ch === target.height && built.lo === keyLo && built.hi === keyHi
      ) return;
      Object.assign(built, { theme, w, h, cw: target.width, ch: target.height, lo: keyLo, hi: keyHi });
      bake(back, paintBack);
      bake(front, paintFront);
      if (look.beam instanceof CanvasPattern) look.beam.setTransform(new DOMMatrix().scaleSelf(scale));
    }

    /** @param {HTMLCanvasElement} layer */
    function blit(layer) {
      g.drawImage(layer, 0, 0, layer.width / ux, layer.height / uy);
    }

    /** @param {number} x @param {number} width negative hangs leftward from x */
    function drape(x, width) {
      g.save();
      g.translate(x, 0);
      g.scale(width, box.hem);
      g.fillStyle = look.folds;
      g.fillRect(0, 0, 1, 1);
      g.fillStyle = look.shade;
      g.fillRect(0, 0, 1, 1);
      g.restore();
      g.save();
      g.translate(x + width, 0);
      g.scale(Math.sign(width) * Math.max(10, w * 0.012), box.hem);
      g.fillStyle = look.edge;
      g.fillRect(0, 0, 1, 1);
      g.restore();
    }

    /** @param {number} close */
    function curtains(close) {
      const width = snap(box.leg + (w / 2 + scale - box.leg) * close);
      drape(0, width);
      drape(w, -width);
    }

    /** @param {number} x @param {number} y @param {number} r */
    function disc(x, y, r) {
      g.beginPath();
      g.ellipse(x, y, r, r, 0, 0, TAU);
      g.fill();
    }

    /**
     * Traces a beam from (sx, sy) to (tx, ty) along the unit normal (nx, ny), widening from mouth to end.
     * @param {number} sx @param {number} sy @param {number} tx @param {number} ty
     * @param {number} nx @param {number} ny @param {number} mouth @param {number} end
     */
    function cone(sx, sy, tx, ty, nx, ny, mouth, end) {
      const side = Math.atan2(ny, nx);
      g.beginPath();
      g.moveTo(sx + nx * mouth, sy + ny * mouth);
      g.lineTo(tx + nx * end, ty + ny * end);
      g.arc(tx, ty, end, side, side - Math.PI, true);
      g.lineTo(sx - nx * mouth, sy - ny * mouth);
      g.closePath();
    }

    /** @param {number} now @param {number} dt @param {boolean} still @param {number} bright */
    function spotlight(now, dt, still, bright) {
      const sx = w * 0.62;
      const sy = box.valance * 0.5;
      const { x: tx, y: ty, r } = spot;
      const dx = tx - sx;
      const dy = ty - sy;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      g.fillStyle = look.beam;
      if (theme.pixel) {
        g.globalAlpha = Math.min(1, bright);
        cone(sx, sy, tx, ty, nx, ny, BEAM_MOUTH, r);
        g.fill();
        g.fillStyle = look.pale;
        disc(tx, ty, r * 0.8);
        disc(tx, ty, r * 0.45);
      } else {
        g.globalCompositeOperation = 'lighter';
        cone(sx, sy, tx, ty, nx, ny, BEAM_MOUTH, r);
        g.save();
        g.translate(sx, sy);
        g.rotate(Math.atan2(dy, dx) - Math.PI / 2);
        g.scale(1, len);
        g.globalAlpha = bright;
        g.fill();
        g.restore();
        g.fillStyle = look.pool;
        for (let core = 0; core < 2; core++) {
          const size = core ? 1 : 2.6;
          g.save();
          g.translate(tx, ty);
          g.scale(r * size, r * size);
          g.globalAlpha = Math.min(1, bright * (core ? 1 : 0.3));
          g.beginPath();
          g.arc(0, 0, 1, 0, TAU);
          g.fill();
          g.restore();
        }
      }

      g.fillStyle = theme.pixel ? '#fcfcfc' : look.light;
      for (let i = 0; i < MOTES; i++) {
        if (!still) motes.u[i] = (motes.u[i] + motes.drift[i] * dt + 1) % 1;
        const u = motes.u[i];
        const sway = still ? 0 : 0.1 * Math.sin(now * motes.speed[i] + motes.phase[i]);
        const half = BEAM_MOUTH + (r - BEAM_MOUTH) * u;
        const v = clamp(motes.v[i] + sway, -0.95, 0.95) * half;
        const x = sx + dx * u + nx * v;
        const y = sy + dy * u + ny * v;
        const twinkle = still ? 0.7 : 0.5 + 0.5 * Math.sin(now * motes.speed[i] * 2.3 + motes.phase[i]);
        if (theme.pixel) {
          if (twinkle < 0.6 || u < 0.2) continue;
          g.globalAlpha = 1;
          g.fillRect(snap(x), snap(y), scale, scale);
          continue;
        }
        const s = motes.size[i];
        g.globalAlpha = Math.min(1, bright) * (0.15 + 0.85 * u) * twinkle * 0.9;
        g.fillRect(x - s / 2, y - s / 2, s, s);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }

    /**
     * Lights one footlight's glass and throws its light up the stage; 8-bit throws stepped bands.
     * @param {number} cx @param {number} x @param {string} fill @param {HTMLCanvasElement} sprite
     * @param {number} alpha @param {number} gw @param {number} gh
     */
    function lampLight(cx, x, fill, sprite, alpha, gw, gh) {
      const { hoodY, hoodW, glassH } = box;
      g.globalAlpha = alpha;
      g.fillStyle = fill;
      g.fillRect(x, hoodY, hoodW, glassH);
      if (!theme.pixel) {
        g.drawImage(sprite, cx - gw / 2, hoodY - gh, gw, gh);
        return;
      }
      const s = scale;
      g.globalAlpha = alpha * 0.45;
      g.fillRect(x - s, hoodY - 2 * s, hoodW + 2 * s, 2 * s);
      g.globalAlpha = alpha * 0.25;
      g.fillRect(x - 3 * s, hoodY - 5 * s, hoodW + 6 * s, 3 * s);
      g.globalAlpha = alpha * 0.12;
      g.fillRect(x - 5 * s, hoodY - 9 * s, hoodW + 10 * s, 4 * s);
    }

    /** @param {number} dt @param {boolean} still @param {number} close */
    function footlights(dt, still, close) {
      const { sp, hoodW, lip, floorTop } = box;
      const gw = Math.max(16, sp * 2.6);
      const gh = (lip - floorTop) * 1.25;
      if (!theme.pixel) g.globalCompositeOperation = 'lighter';
      for (let m = keyLo; m <= keyHi; m++) {
        if (lit[m]) {
          lamp[m] = 1;
          tint[m] = lit[m];
        } else lamp[m] = still ? 0 : Math.max(0, lamp[m] - dt * LAMP_FADE);
        const call = close * 0.55;
        if (!lamp[m] && !call) continue;
        const cx = (m - keyLo + 0.5) * sp;
        const x = snap(cx - hoodW / 2);
        if (call) lampLight(cx, x, look.call, look.glow.call, call, gw, gh);
        if (lamp[m]) {
          const part = PARTS[tint[m] - 1];
          lampLight(cx, x, look.fill[part], look.glow[part], lamp[m], gw, gh);
        }
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }

    /**
     * @param {number} pos
     * @param {TransportKind} phase
     */
    function draw(pos, phase) {
      if (!perf || !w || !h) return;
      const now = performance.now() / 1000;
      const dt = lastNow ? Math.min(0.1, now - lastNow) : 0;
      lastNow = now;
      at = pos;
      const still = reducedMotion.matches;
      const playing = phase === 'playing';
      const ended = phase === 'ended';
      curtain = still ? Number(ended) : clamp(curtain + dt / (ended ? CLOSE_SECONDS : -OPEN_SECONDS), 0, 1);
      const close = smooth(curtain);

      if (theme.pixel) {
        scale = clamp(Math.round(w / 288), 3, PIXEL);
        const lw = Math.ceil(w / scale);
        const lh = Math.ceil(h / scale);
        if (low.width !== lw || low.height !== lh) Object.assign(low, { width: lw, height: lh });
        g = small;
        ux = uy = 1 / scale;
        g.imageSmoothingEnabled = false;
      } else {
        scale = 1;
        g = main;
        ux = canvas.width / w;
        uy = canvas.height / h;
      }
      g.setTransform(ux, 0, 0, uy, 0, 0);
      layout();
      stage();
      blit(back);
      const { top, bottom, px, pps } = box;

      const chord = markerAt(perf.chords, pos);
      if (chord && close < 1) {
        if (fontFor !== h) {
          font = `700 ${Math.round(h * 0.3)}px ${FONT}`;
          fontFor = h;
        }
        g.font = font;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = 'rgba(255, 240, 230, 0.05)';
        g.fillText(chord.label, w * 0.6, (top + bottom) / 2);
      }

      const lead = leads[firstAfter(leads, pos) - 1] ?? leads[0];
      const singing = !!lead && lead.t <= pos && pos < lead.t + lead.d;
      const leadY = lead ? Y(lead.midi) : (top + bottom) / 2;
      const radius = clamp(h * 0.075, 26, 62);
      const tx = px + (w / 2 - px) * close;
      const ty = leadY + ((top + bottom) / 2 + (bottom - top) * 0.1 - leadY) * close;
      const tr = radius * (1 + 0.7 * close);
      const tglow = Math.max(singing ? 1 : 0.6, close);
      if (!spot.placed) Object.assign(spot, { x: tx, y: ty, r: tr, glow: tglow, placed: true });
      const follow = still ? 1 : 1 - Math.exp(-6 * dt);
      spot.x += (tx - spot.x) * follow;
      spot.y += (ty - spot.y) * follow;
      spot.r += (tr - spot.r) * follow;
      spot.glow += (tglow - spot.glow) * follow;
      const flash = singing && lead && pos - lead.t < ONSET_GLOW ? 1 - (pos - lead.t) / ONSET_GLOW : 0;

      if (pos < lastPos || pos - lastPos > 1 || ended) trail.count = 0;
      const newest = trail.pos[trail.head];
      if (playing && (!trail.count || pos > newest + 1 / 120)) {
        trail.head = (trail.head + 1) % TRAIL_CAP;
        trail.pos[trail.head] = pos;
        trail.y[trail.head] = spot.y;
        trail.count = Math.min(trail.count + 1, TRAIL_CAP);
      }
      while (trail.count && pos - trail.pos[(trail.head - trail.count + 1 + TRAIL_CAP) % TRAIL_CAP] >= TRAIL_SECONDS) trail.count--;
      if (trail.count > 1 && close < 1) {
        g.strokeStyle = look.light;
        g.fillStyle = look.light;
        g.lineCap = 'round';
        let i0 = (trail.head - trail.count + 1 + TRAIL_CAP) % TRAIL_CAP;
        for (let k = 1; k < trail.count; k++) {
          const i1 = (i0 + 1) % TRAIL_CAP;
          const a = k / trail.count;
          g.globalAlpha = a * (theme.pixel ? 0.7 : 0.3) * (1 - close);
          if (theme.pixel) {
            g.fillRect(snap(X(trail.pos[i1])), snap(trail.y[i1]), scale, scale);
          } else {
            g.lineWidth = 1 + a * 2.5;
            g.beginPath();
            g.moveTo(X(trail.pos[i0]), trail.y[i0]);
            g.lineTo(X(trail.pos[i1]), trail.y[i1]);
            g.stroke();
          }
          i0 = i1;
        }
        g.globalAlpha = 1;
      }

      const notes = perf.notes;
      const row = (bottom - top) / (pitchHi - pitchLo);
      const thick = clamp(row * 0.75, 3, 12);
      const end = pos + (w - px) / pps;
      lit.fill(0);
      if (!theme.pixel) g.globalCompositeOperation = 'lighter';
      for (let i = firstAfter(notes, pos - px / pps - longest); i < notes.length && notes[i].t < end; i++) {
        const n = notes[i];
        const x0 = X(n.t);
        const x1 = Math.max(X(n.t + n.d), x0 + thick);
        if (x1 < 0) continue;
        const y = Y(n.midi);
        const sounding = n.t <= pos && pos < n.t + n.d;
        if (sounding) lit[n.midi] = Math.max(lit[n.midi], PARTS.indexOf(n.part) + 1);
        const onset = sounding && pos - n.t < ONSET_GLOW ? 1 - (pos - n.t) / ONSET_GLOW : 0;
        g.fillStyle = look.fill[n.part];
        if (theme.pixel) {
          g.globalAlpha = sounding ? 1 : n.t > pos ? 0.7 : 0.35;
          const y0 = snap(y - thick / 2);
          g.fillRect(snap(x0), y0, Math.max(scale, snap(x1) - snap(x0)), Math.max(2 * scale, snap(y + thick / 2) - y0));
          if (onset) {
            g.globalAlpha = 1;
            g.fillStyle = '#fcfcfc';
            g.fillRect(snap(x0), y0, Math.max(scale, snap(Math.min(x1 - x0, pps * 0.4))), scale);
          }
          continue;
        }
        const alpha = (sounding ? 0.8 + 0.2 * onset : n.t > pos ? 0.5 : 0.2) * (0.6 + 0.4 * n.vel);
        g.globalAlpha = alpha * 0.2;
        g.beginPath();
        g.roundRect(x0 - 3, y - thick, x1 - x0 + 6, thick * 2, thick);
        g.fill();
        g.globalAlpha = alpha;
        g.beginPath();
        g.roundRect(x0, y - thick / 2, x1 - x0, thick, thick / 2);
        g.fill();
        if (onset) {
          g.globalAlpha = onset * 0.55;
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.roundRect(x0, y - thick / 6, Math.min(x1 - x0, pps * 0.6), thick / 3, thick / 6);
          g.fill();
        }
      }

      if (playing && !still && pos > lastPos && pos - lastPos < 0.5) {
        for (let i = firstAfter(notes, lastPos); i < notes.length && notes[i].t <= pos; i++) {
          const n = notes[i];
          for (let k = Math.round(2 + n.vel * 5); k > 0 && sparks.count < MAX_SPARKS; k--) {
            const s = sparks.count++;
            const angle = Math.random() * TAU;
            const speed = 20 + Math.random() * 70;
            const life = 0.5 + Math.random() * 0.6;
            sparks.x[s] = px;
            sparks.y[s] = Y(n.midi);
            sparks.vx[s] = Math.cos(angle) * speed - pps * 0.35;
            sparks.vy[s] = Math.sin(angle) * speed - 12;
            sparks.life[s] = life;
            sparks.max[s] = life;
            sparks.part[s] = PARTS.indexOf(n.part);
          }
        }
      }
      for (let s = 0; s < sparks.count; ) {
        sparks.life[s] -= dt;
        if (sparks.life[s] <= 0) {
          const last = --sparks.count;
          sparks.x[s] = sparks.x[last];
          sparks.y[s] = sparks.y[last];
          sparks.vx[s] = sparks.vx[last];
          sparks.vy[s] = sparks.vy[last];
          sparks.life[s] = sparks.life[last];
          sparks.max[s] = sparks.max[last];
          sparks.part[s] = sparks.part[last];
          continue;
        }
        sparks.x[s] += sparks.vx[s] * dt;
        sparks.y[s] += sparks.vy[s] * dt;
        const a = sparks.life[s] / sparks.max[s];
        g.globalAlpha = a;
        g.fillStyle = look.fill[PARTS[sparks.part[s]]];
        if (theme.pixel) g.fillRect(snap(sparks.x[s]), snap(sparks.y[s]), scale, scale);
        else {
          const size = 1.2 + a * 3.2;
          g.fillRect(sparks.x[s] - size / 2, sparks.y[s] - size / 2, size, size);
        }
        s++;
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';

      curtains(close);
      spotlight(now, dt, still, spot.glow * (1 + 0.45 * flash));
      blit(front);
      footlights(dt, still, close);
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
      look = looks[id];
    }

    return { setPerformance, setInstrument, draw };
  }

  return { create, markerAt };
})();
