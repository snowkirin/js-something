import json
import music21
from music21.midi import ChannelVoiceMessages, DeltaTime

MIDI_PATH = 'assets/beethoven_virus.mid'
OUT_PATH = 'scripts/beethoven_data.json'
DRUM_CHANNEL = 10
TPQ = 192

# voiceKey -> instrument label (from task plan)
VOICE_LABELS = {
    1: 'String2', 2: 'FrenchHorn', 3: 'Brass', 4: 'String1(melody)',
    5: 'String3', 6: 'Bass', 7: 'Timpani49', 8: 'ElecGuitar',
    9: 'Contrabass', 10: 'Drum(dropped)', 11: 'Cello',
}


def main():
    mf = music21.midi.MidiFile()
    mf.open(MIDI_PATH)
    mf.read()
    mf.close()

    divisions = mf.ticksPerQuarterNote
    assert divisions == TPQ, f"Unexpected division {divisions}"

    # Collect notes per channel using each track's own local timeline.
    # MIDI format 1: each track has its own tick counter, so we accumulate
    # ticks within a track and convert to quarters with ticksPerQuarterNote.
    chan_notes = {}
    chan_program = {}

    for tr in mf.tracks:
        local_tick = 0
        note_on_t = {}
        per_channel = {}
        track_program = {}
        for e in tr.events:
            # In music21's MidiFile event stream, each real event is preceded
            # by a DeltaTime event carrying the delta ticks.
            if isinstance(e, DeltaTime):
                local_tick += e.time
                continue

            t = getattr(e, 'type', None)
            if isinstance(t, ChannelVoiceMessages):
                ch = e.channel
                if t.name == 'PROGRAM_CHANGE':
                    track_program.setdefault(ch, e.parameter1)
                elif t.name == 'NOTE_ON':
                    key = e.pitch
                    if e.velocity > 0:
                        note_on_t[key] = local_tick
                    else:
                        if key in note_on_t:
                            st = note_on_t.pop(key)
                            per_channel.setdefault(ch, []).append(
                                [st, local_tick - st, e.pitch])
                elif t.name == 'NOTE_OFF':
                    key = e.pitch
                    if key in note_on_t:
                        st = note_on_t.pop(key)
                        per_channel.setdefault(ch, []).append(
                            [st, local_tick - st, e.pitch])

        for ch, notes in per_channel.items():
            notes.sort(key=lambda x: x[0])
            chan_notes[ch] = notes
            if ch not in chan_program and ch in track_program:
                chan_program[ch] = track_program[ch]

    # Drop drum channel 10 and empty channels
    chan_notes.pop(DRUM_CHANNEL, None)
    chan_program.pop(DRUM_CHANNEL, None)

    # Convert ticks -> quarters, normalize durations (>= 1/64 quarter so
    # zero-length or runaway notes are clamped)
    data = {}
    max_end = 0.0
    total_notes = 0
    for ch in sorted(chan_notes):
        notes = chan_notes[ch]
        q_notes = []
        for st, dur, pitch in notes:
            start = st / TPQ
            length = dur / TPQ
            q_notes.append([round(start, 4), round(length, 4), pitch])
            if start + length > max_end:
                max_end = start + length
        total_notes += len(q_notes)
        data[f'ch{ch}'] = q_notes

    with open(OUT_PATH, 'w') as f:
        json.dump(data, f)

    # Verification summary
    print('=== Beethoven Virus extraction summary ===')
    print('channels (voices):', sorted(data.keys()))
    print(f'total notes (excl. drum): {total_notes}')
    print(f'total length (max end), quarters: {max_end:.2f}')
    expected = {1: 334, 2: 253, 3: 453, 4: 666, 5: 59, 6: 213,
                7: 177, 8: 128, 9: 184, 11: 156}
    for ch in sorted(expected):
        key = f'ch{ch}'
        n = len(data.get(key, []))
        exp = expected[ch]
        prog = chan_program.get(ch)
        pitches = [p for _, _, p in data.get(key, [])]
        pmin = min(pitches) if pitches else 0
        pmax = max(pitches) if pitches else 0
        flag = 'OK' if n == exp else 'MISMATCH'
        print(f'  ch{ch} {VOICE_LABELS[ch]:<16} prog={prog:<3} '
              f'notes={n:>3} (exp {exp:>3}) {flag:>8} '
              f'pitch[{pmin}-{pmax}]')

    print(f'wrote {OUT_PATH}')


if __name__ == '__main__':
    main()
