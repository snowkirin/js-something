/**
 * Entry point. Runs last, after the other scripts, and wires them to the page: the transport
 * buttons and keys, the seek bar, tempo and volume, the instrument picker, MIDI loading by file
 * button or drop, and the frame loop that draws the sky. Every control shows the player's state;
 * render() writes it after each change, and the frame loop writes the song position.
 */
(() => {
  'use strict';

  const SEEK_STEP = 5;

  /** @template {HTMLElement} T @param {string} id @returns {T} */
  const $ = (id) => /** @type {T} */ (document.getElementById(id));
  const el = {
    app: $('app'),
    canvas: /** @type {HTMLCanvasElement} */ ($('sky')),
    section: $('section'),
    title: $('title'),
    subtitle: $('subtitle'),
    time: $('time'),
    duration: $('duration'),
    ticks: $('ticks'),
    seek: /** @type {HTMLInputElement} */ ($('seek')),
    play: /** @type {HTMLButtonElement} */ ($('play')),
    playIcon: /** @type {SVGUseElement} */ (document.querySelector('#playIcon')),
    playProgress: $('playProgress'),
    sounds: $('sounds'),
    restart: /** @type {HTMLButtonElement} */ ($('restart')),
    tempo: /** @type {HTMLInputElement} */ ($('tempo')),
    tempoOut: $('tempoOut'),
    volume: /** @type {HTMLInputElement} */ ($('volume')),
    openMidi: /** @type {HTMLButtonElement} */ ($('openMidi')),
    builtin: /** @type {HTMLButtonElement} */ ($('builtin')),
    midiFile: /** @type {HTMLInputElement} */ ($('midiFile')),
    status: $('status'),
    drop: $('drop'),
  };

  /** @param {number} s */
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  /** What the page last wrote, so a frame touches the DOM only when the text changes. @type {{ second: number, section: string | null }} */
  let shown = { second: -1, section: null };

  const builtin = GooseHarmony.arrange(GooseChart.song);
  let perf = builtin;
  const player = GooseAudio.create(builtin, render);
  const visual = GooseVisual.create(el.canvas);

  /** One radio per instrument, in registry order; key n chooses the nth. */
  const choices = GooseInstruments.list.map((instrument, i) => {
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'sound', value: instrument.id });
    input.setAttribute('aria-keyshortcuts', String(i + 1));
    input.addEventListener('change', () => choose(instrument.id));
    const progress = Object.assign(document.createElement('span'), { className: 'progress' });
    const key = Object.assign(document.createElement('kbd'), { textContent: String(i + 1) });
    key.setAttribute('aria-hidden', 'true');
    const label = Object.assign(document.createElement('label'), { className: 'choice' });
    label.append(input, instrument.label, progress, key);
    el.sounds.append(label);
    return { instrument, input, progress };
  });

  /** Writes the transport and the chosen instrument into the page. */
  function render() {
    const transport = player.transport();
    const sound = player.sound();
    el.app.dataset.transport = transport;
    el.app.dataset.sound = sound.kind;
    el.app.dataset.instrument = sound.id;
    visual.setInstrument(sound.id);
    const percent = sound.kind === 'loading' ? `${Math.round(sound.progress * 100)}%` : '';
    for (const c of choices) {
      c.input.checked = c.instrument.id === sound.id;
      c.progress.textContent = c.instrument.id === sound.id ? percent : '';
    }
    const action =
      transport === 'waiting' ? `${GooseInstruments.byId[sound.id].label} 불러오는 중 ${percent}, 누르면 멈춤` : transport === 'playing' ? '일시정지' : '재생';
    el.play.setAttribute('aria-label', action);
    el.play.title = `${action} (Space)`;
    el.playIcon.setAttribute('href', transport === 'playing' ? '#i-pause' : '#i-play');
    el.playProgress.textContent = transport === 'waiting' ? percent : '';
    el.play.style.setProperty('--progress', String(sound.kind === 'loading' ? sound.progress : 1));
  }

  /** @param {string} message @param {boolean} [error] */
  function say(message, error = false) {
    el.status.textContent = message;
    el.status.classList.toggle('error', error);
  }

  /** @param {HTMLInputElement} range */
  function fill(range) {
    const min = Number(range.min);
    const p = ((Number(range.value) - min) / (Number(range.max) - min)) * 100;
    range.style.setProperty('--p', `${p}%`);
  }

  /** Puts a performance on the page and in the player, playing on if it was playing. @param {PerformanceData} p */
  function show(p) {
    perf = p;
    player.load(p);
    visual.setPerformance(p);
    el.title.textContent = p.title;
    el.subtitle.textContent = p.subtitle;
    el.duration.textContent = clock(p.duration);
    el.seek.max = String(p.duration);
    el.ticks.replaceChildren(
      ...p.sections.map((s) => {
        const tick = document.createElement('span');
        tick.style.left = `${(s.t / p.duration) * 100}%`;
        tick.title = s.label;
        return tick;
      }),
    );
    el.builtin.hidden = p === builtin;
    shown = { second: -1, section: null };
  }

  /** @param {InstrumentId} id */
  function choose(id) {
    if (el.status.classList.contains('error')) say('');
    player.select(id).catch(() => {
      const now = GooseInstruments.byId[player.sound().id].label;
      say(
        `${GooseInstruments.byId[id].label} 소리를 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 고르면 다시 시도합니다. 지금은 ${now}로 재생합니다.`,
        true,
      );
    });
  }

  /** @param {File} file */
  async function loadFile(file) {
    /** @type {PerformanceData} */
    let next;
    try {
      next = GooseMidi.parse(await file.arrayBuffer(), file.name);
    } catch (err) {
      if (!(err instanceof GooseMidi.MidiError)) console.error(err);
      const reason = err instanceof GooseMidi.MidiError ? ` ${err.message}` : '';
      say(`${file.name}을(를) 불러오지 못했습니다.${reason} 지금 곡을 계속 재생합니다.`, true);
      return;
    }
    show(next);
    say(`${file.name}을(를) 불러왔습니다. 음표 ${next.notes.length}개, ${clock(next.duration)}.`);
  }

  function toggle() {
    const transport = player.transport();
    if (transport === 'playing' || transport === 'waiting') player.pause();
    else player.play();
  }

  /** @param {number} delta seconds */
  const nudge = (delta) => player.seek(player.position() + delta);

  el.play.addEventListener('click', toggle);
  el.restart.addEventListener('click', () => {
    player.seek(0);
    player.play();
  });

  // Dragging pauses and resumes on release, so scrubbing does not restrike notes at every step.
  let resumeAfterScrub = false;
  el.seek.addEventListener('pointerdown', () => {
    if (player.transport() !== 'playing') return;
    resumeAfterScrub = true;
    player.pause();
  });
  el.seek.addEventListener('input', () => player.seek(Number(el.seek.value)));
  const endScrub = () => {
    if (!resumeAfterScrub) return;
    resumeAfterScrub = false;
    player.play();
  };
  el.seek.addEventListener('change', endScrub);
  addEventListener('pointerup', endScrub);
  addEventListener('pointercancel', endScrub);

  el.tempo.addEventListener('input', () => {
    const rate = Number(el.tempo.value);
    player.setRate(rate);
    el.tempoOut.textContent = `${rate.toFixed(2)}×`;
    el.tempo.setAttribute('aria-valuetext', `${rate.toFixed(2)}배`);
    fill(el.tempo);
  });
  el.volume.addEventListener('input', () => {
    const v = Number(el.volume.value);
    player.setVolume(v);
    el.volume.setAttribute('aria-valuetext', `${Math.round(v * 100)}%`);
    fill(el.volume);
  });

  el.openMidi.addEventListener('click', () => el.midiFile.click());
  el.midiFile.addEventListener('change', () => {
    const file = el.midiFile.files?.[0];
    el.midiFile.value = ''; // so choosing the same file again fires change
    if (file) loadFile(file);
  });
  el.builtin.addEventListener('click', () => {
    show(builtin);
    say('기본 반주로 돌아왔습니다.');
  });

  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const target = /** @type {Element} */ (e.target);
    const onSeek = target === el.seek;
    const typing = target.matches('input:not([type=range]):not([type=radio]), textarea, select, [contenteditable]');
    const choice = /^[1-9]$/.test(e.key) ? choices[Number(e.key) - 1] : undefined;
    if (e.code === 'Space' && !typing && !target.closest('button')) {
      e.preventDefault();
      toggle();
    } else if (choice && !typing) {
      e.preventDefault();
      choose(choice.instrument.id);
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && (onSeek || !target.matches('input, textarea, select'))) {
      e.preventDefault();
      nudge(e.key === 'ArrowRight' ? SEEK_STEP : -SEEK_STEP);
    }
  });

  // Drop a MIDI file anywhere on the page.
  let dragDepth = 0;
  /** @param {DragEvent} e */
  const carriesFiles = (e) => !!e.dataTransfer?.types.includes('Files');
  addEventListener('dragenter', (e) => {
    if (!carriesFiles(e)) return;
    dragDepth++;
    el.drop.hidden = false;
  });
  addEventListener('dragleave', (e) => {
    if (!carriesFiles(e) || --dragDepth > 0) return;
    dragDepth = 0;
    el.drop.hidden = true;
  });
  addEventListener('dragover', (e) => {
    if (!carriesFiles(e) || !e.dataTransfer) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });
  addEventListener('drop', (e) => {
    if (!carriesFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    el.drop.hidden = true;
    const file = e.dataTransfer?.files[0];
    if (file) loadFile(file);
  });

  function frame() {
    const pos = player.position();
    visual.draw(pos, player.transport());
    el.seek.value = String(pos);
    fill(el.seek);
    const second = Math.floor(pos);
    const section = GooseVisual.markerAt(perf.sections, pos)?.label ?? '';
    if (second !== shown.second) {
      el.time.textContent = clock(pos);
      el.seek.setAttribute('aria-valuetext', `${clock(pos)} / ${clock(perf.duration)}${section ? `, ${section}` : ''}`);
    }
    if (section !== shown.section) el.section.textContent = section;
    shown = { second, section };
    requestAnimationFrame(frame);
  }

  show(builtin);
  fill(el.tempo);
  fill(el.volume);
  render();
  // The piano is the default; its samples start loading now, before the first play.
  choose('piano');
  requestAnimationFrame(frame);
})();
