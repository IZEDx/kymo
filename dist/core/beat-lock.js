// Beat-locked sweep geometry: cycle alignment, phase, subdivision grid and persistent-overwrite
// planning shared by Psyscope and its tests. Pure TypeScript with no DOM, three.js or audio nodes.
/** Return `value` when it is a finite number, otherwise `fallback` (default `0`). */
export function finiteNumber(value, fallback = 0) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function nearlyEqual(a, b, epsilon = 1e-6) {
    return Math.abs(a - b) <= epsilon * Math.max(1, Math.abs(a), Math.abs(b));
}
/**
 * Resolve the beat-locked cycle at `playhead`.
 *
 * The cycle grid is anchored to `offset`: k = floor((playhead - offset) / C), cycleStart = offset + k * C.
 * Returns null when no positive BPM/beat count is available so callers can fall back to a free-running window.
 */
export function resolveBeatLock(playhead, spec) {
    const bpm = finiteNumber(spec?.bpm, 0);
    const beats = finiteNumber(spec?.beats, 1);
    if (!(bpm > 0) || !(beats > 0))
        return null;
    const offset = finiteNumber(spec?.offset, 0);
    const interval = 60 / bpm;
    const cycleSeconds = beats * interval;
    if (!(cycleSeconds > 0) || !Number.isFinite(cycleSeconds))
        return null;
    const time = finiteNumber(playhead, 0);
    let cycleIndex = Math.floor((time - offset) / cycleSeconds);
    let cycleStart = offset + cycleIndex * cycleSeconds;
    let elapsed = time - cycleStart;
    // Floating-point boundaries can land a hair before the next grid line; normalize onto it.
    if (elapsed >= cycleSeconds - 1e-12) {
        cycleIndex += 1;
        cycleStart = offset + cycleIndex * cycleSeconds;
        elapsed = time - cycleStart;
    }
    elapsed = Math.min(cycleSeconds, Math.max(0, elapsed));
    const phase = elapsed >= cycleSeconds ? 0 : elapsed / cycleSeconds;
    return {
        bpm,
        interval,
        offset,
        beats,
        cycleSeconds,
        cycleIndex,
        cycleStart,
        cycleEnd: cycleStart + cycleSeconds,
        elapsed: phase === 0 && elapsed >= cycleSeconds ? 0 : elapsed,
        phase
    };
}
/**
 * Absolute playback time in seconds at normalized cycle position `x` (clamped `0..1`; `0` = cycle start, `1` = cycle
 * end; non-finite `x` uses `0`).
 */
export function beatLockTimeAt(lock, x) {
    const position = Math.max(0, Math.min(1, finiteNumber(x, 0)));
    return lock.cycleStart + position * lock.cycleSeconds;
}
/**
 * Age in seconds before the current playhead for cycle position `x` (clamped `0..1`; non-finite uses `0`).
 * Positive ages are already-swept past audio; negative ages are future times beyond the current sweep and should not
 * be drawn until reached.
 */
export function beatLockAgeAt(lock, x) {
    return lock.elapsed - Math.max(0, Math.min(1, finiteNumber(x, 0))) * lock.cycleSeconds;
}
/**
 * Number of waveform-texture points in `[0, phase]` that the current sweep has reached. `points` is floored and
 * clamped to at least `2` (non-finite defaults to `1024`); phase is clamped `0..1` (non-finite uses `0`). Returns `1`
 * at phase `0` (the current point is always included), `points` at phase `>= 1`, otherwise
 * `floor(phase * (points - 1)) + 1`.
 */
export function sweepPointCount(phase, points) {
    const count = Math.max(2, Math.floor(finiteNumber(points, 1024)));
    const p = Math.min(1, Math.max(0, finiteNumber(phase, 0)));
    if (p <= 0)
        return 1;
    if (p >= 1)
        return count;
    return Math.min(count, Math.floor(p * (count - 1)) + 1);
}
/** Subdivision grid modes for the beat-locked sweep: `off` (beat lines only), `16ths` (4 per beat) and `triplets` (3 per beat). */
export const SUBDIVISION_MODES = ['off', '16ths', 'triplets'];
/** Subdivision lines per beat: `off` is beat-only (0), `16ths` is 4, `triplets` is 3. */
export function subdivisionsPerBeat(mode) {
    if (mode === '16ths')
        return 4;
    if (mode === 'triplets')
        return 3;
    return 0;
}
/** Beat-boundary positions across one cycle, normalized to [0, 1]. */
export function beatLinePositions(beats) {
    const b = finiteNumber(beats, 0);
    if (!(b > 0))
        return [];
    const last = Math.floor(b + 1e-9);
    const positions = [];
    for (let i = 0; i <= last; i += 1) {
        const position = i / b;
        if (position >= -1e-9 && position <= 1 + 1e-9) {
            positions.push(Math.min(1, Math.max(0, position)));
        }
    }
    return positions;
}
/**
 * Subdivision-grid positions across one cycle, normalized to `[0, 1]`, excluding beat and edge lines. Produces
 * `subdivisionsPerBeat(mode) - 1` inner lines per beat (`3` for `16ths`, `2` for `triplets`); returns an empty array
 * for `off`, unknown modes or non-positive/absent `beats`.
 */
export function subdivisionLinePositions(beats, mode) {
    const perBeat = subdivisionsPerBeat(mode);
    const b = finiteNumber(beats, 0);
    if (perBeat <= 0 || !(b > 0))
        return [];
    const beatStarts = Math.ceil(b - 1e-9);
    const positions = [];
    for (let beat = 0; beat < beatStarts; beat += 1) {
        for (let index = 1; index < perBeat; index += 1) {
            const position = (beat + index / perBeat) / b;
            if (position > 1e-9 && position < 1 - 1e-9)
                positions.push(position);
        }
    }
    positions.sort((a, bValue) => a - bValue);
    return positions;
}
/** Fixed grid lines for a cycle, ordered left to right with beat lines sorted before subdivisions when positions coincide. */
export function gridLinePositions(beats, mode) {
    const lines = [];
    for (const position of beatLinePositions(beats))
        lines.push({ position, kind: 'beat' });
    for (const position of subdivisionLinePositions(beats, mode)) {
        lines.push({ position, kind: 'subdivision' });
    }
    lines.sort((a, b) => {
        if (Math.abs(a.position - b.position) > 1e-9)
            return a.position - b.position;
        return a.kind === 'beat' ? -1 : b.kind === 'beat' ? 1 : 0;
    });
    return lines;
}
/**
 * Plan one Psyscope beat-lock update, separating pure state transitions from waveform reads and GPU uploads.
 * Critical sections:
 * - continuity within a cycle advances `writeCount` and leaves the rest of the texture persisted;
 * - at a natural cycle boundary `reset` stays false so the previous trace remains ahead of the new sweep;
 * - seeks/restarts, backwards jumps, jumps longer than `toleranceSeconds` (one cycle by default), config
 *   changes and beat/seconds mode switches set `reset` so stale traces are cleared;
 * - pause freezes without writing; missing BPM or a cycle longer than ring history falls back to `seconds`.
 */
export function planBeatLockUpdate(options) {
    const playhead = finiteNumber(options.playhead, 0);
    const rawBpm = finiteNumber(options.bpm, 0);
    const offset = finiteNumber(options.offset, 0);
    const rawBeats = finiteNumber(options.beats, 1);
    const rawDuration = finiteNumber(options.durationSeconds, 0);
    const points = Math.max(2, Math.floor(finiteNumber(options.points, 1024)));
    const playing = Boolean(options.playing);
    const persist = options.persist ?? true;
    const previous = options.previous ?? null;
    const historySeconds = options.historySeconds !== undefined && Number.isFinite(options.historySeconds)
        ? Math.max(0, options.historySeconds)
        : undefined;
    const candidate = resolveBeatLock(playhead, { bpm: rawBpm, offset, beats: rawBeats });
    let fallback = null;
    let lock = candidate;
    let mode = 'beat';
    if (!candidate) {
        fallback = 'no-bpm';
    }
    else if (historySeconds !== undefined && candidate.cycleSeconds > historySeconds + 1e-6) {
        fallback = 'history';
    }
    if (fallback) {
        mode = 'seconds';
        lock = null;
    }
    let reset;
    if (mode === 'seconds') {
        reset = !previous || previous.mode !== 'seconds';
    }
    else if (!previous || previous.mode !== 'beat') {
        reset = true;
    }
    else {
        const tolerance = options.toleranceSeconds !== undefined && Number.isFinite(options.toleranceSeconds)
            ? Math.max(0, options.toleranceSeconds)
            : lock.cycleSeconds;
        reset =
            !nearlyEqual(previous.bpm, rawBpm) ||
                !nearlyEqual(previous.offset, offset) ||
                !nearlyEqual(previous.beats, rawBeats) ||
                !nearlyEqual(previous.durationSeconds, rawDuration) ||
                playhead < previous.playhead - 1e-4 ||
                playhead - previous.playhead > tolerance + 1e-4;
    }
    const frozen = !playing;
    const writeCount = mode === 'beat' && lock && !frozen ? sweepPointCount(lock.phase, points) : 0;
    const clearFrom = !persist && !frozen && mode === 'beat' ? writeCount : points;
    return {
        mode,
        lock,
        fallback,
        reset,
        frozen,
        writeCount,
        clearFrom,
        cursor: {
            playhead,
            mode,
            bpm: rawBpm,
            offset,
            beats: rawBeats,
            durationSeconds: rawDuration
        }
    };
}
