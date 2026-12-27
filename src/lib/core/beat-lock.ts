// Beat-locked sweep geometry: cycle alignment, phase, subdivision grid and persistent-overwrite
// planning shared by Psyscope and its tests. Pure TypeScript with no DOM, three.js or audio nodes.

/** Input to `resolveBeatLock` describing the beat-locked cycle grid. */
export type BeatLockSpec = {
	/** Tempo in BPM. Must be positive and finite or the lock resolves to `null`; missing/non-finite values are treated as `0`. */
	bpm: number;
	/** Cycle-grid anchor in seconds (usually `PreAnalysis.beat.offset`); default `0`, non-finite falls back to `0`. */
	offset?: number;
	/** Number of beats in one cycle; default `1`, must be positive and finite or the lock resolves to `null`. */
	beats?: number;
};

/** Resolved beat-locked cycle geometry at one playhead position. */
export type BeatLock = {
	/** BPM used to build the cycle (positive finite). */
	bpm: number;
	/** Beat interval P = 60 / bpm in seconds. */
	interval: number;
	/** Anchor time in seconds from which cycle boundaries are counted. */
	offset: number;
	/** Number of beats per cycle. */
	beats: number;
	/** Cycle duration C = beats * P in seconds. */
	cycleSeconds: number;
	/** Floor-aligned cycle index k around the beat grid anchor. */
	cycleIndex: number;
	/** Absolute start time of the current cycle in seconds (`offset + cycleIndex * cycleSeconds`); may be negative before the anchor. */
	cycleStart: number;
	/** Absolute end time of the current cycle in seconds (`cycleStart + cycleSeconds`). */
	cycleEnd: number;
	/** Seconds elapsed inside the current cycle (playhead - cycleStart), clamped to `0..cycleSeconds`. */
	elapsed: number;
	/** Normalized sweep progress in `[0, 1)`. */
	phase: number;
};

/** Return `value` when it is a finite number, otherwise `fallback` (default `0`). */
export function finiteNumber(value: unknown, fallback = 0): number {
	return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function nearlyEqual(a: number, b: number, epsilon = 1e-6): boolean {
	return Math.abs(a - b) <= epsilon * Math.max(1, Math.abs(a), Math.abs(b));
}

/**
 * Resolve the beat-locked cycle at `playhead`.
 *
 * The cycle grid is anchored to `offset`: k = floor((playhead - offset) / C), cycleStart = offset + k * C.
 * Returns null when no positive BPM/beat count is available so callers can fall back to a free-running window.
 */
export function resolveBeatLock(playhead: number, spec: BeatLockSpec): BeatLock | null {
	const bpm = finiteNumber(spec?.bpm, 0);
	const beats = finiteNumber(spec?.beats, 1);
	if (!(bpm > 0) || !(beats > 0)) return null;
	const offset = finiteNumber(spec?.offset, 0);
	const interval = 60 / bpm;
	const cycleSeconds = beats * interval;
	if (!(cycleSeconds > 0) || !Number.isFinite(cycleSeconds)) return null;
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
export function beatLockTimeAt(lock: BeatLock, x: number): number {
	const position = Math.max(0, Math.min(1, finiteNumber(x, 0)));
	return lock.cycleStart + position * lock.cycleSeconds;
}

/**
 * Age in seconds before the current playhead for cycle position `x` (clamped `0..1`; non-finite uses `0`).
 * Positive ages are already-swept past audio; negative ages are future times beyond the current sweep and should not
 * be drawn until reached.
 */
export function beatLockAgeAt(lock: BeatLock, x: number): number {
	return lock.elapsed - Math.max(0, Math.min(1, finiteNumber(x, 0))) * lock.cycleSeconds;
}

/**
 * Number of waveform-texture points in `[0, phase]` that the current sweep has reached. `points` is floored and
 * clamped to at least `2` (non-finite defaults to `1024`); phase is clamped `0..1` (non-finite uses `0`). Returns `1`
 * at phase `0` (the current point is always included), `points` at phase `>= 1`, otherwise
 * `floor(phase * (points - 1)) + 1`.
 */
export function sweepPointCount(phase: number, points: number): number {
	const count = Math.max(2, Math.floor(finiteNumber(points, 1024)));
	const p = Math.min(1, Math.max(0, finiteNumber(phase, 0)));
	if (p <= 0) return 1;
	if (p >= 1) return count;
	return Math.min(count, Math.floor(p * (count - 1)) + 1);
}

/** Subdivision grid modes for the beat-locked sweep: `off` (beat lines only), `16ths` (4 per beat) and `triplets` (3 per beat). */
export const SUBDIVISION_MODES = ['off', '16ths', 'triplets'] as const;
/** A subdivision mode name from `SUBDIVISION_MODES`. */
export type SubdivisionMode = (typeof SUBDIVISION_MODES)[number];
/** Kind of vertical grid line in a beat-locked cycle: `beat` boundary or inner `subdivision`. */
export type GridLineKind = 'beat' | 'subdivision';
/** One normalized grid line in a beat-locked cycle. */
export type GridLine = {
	/** Position across the cycle normalized to `0..1` (`0` = cycle start, `1` = cycle end). */
	position: number;
	/** Line hierarchy used for styling (`beat` boundaries are drawn above `subdivision` lines at shared positions). */
	kind: GridLineKind;
};

/** Subdivision lines per beat: `off` is beat-only (0), `16ths` is 4, `triplets` is 3. */
export function subdivisionsPerBeat(mode: string): number {
	if (mode === '16ths') return 4;
	if (mode === 'triplets') return 3;
	return 0;
}

/** Beat-boundary positions across one cycle, normalized to [0, 1]. */
export function beatLinePositions(beats: number): number[] {
	const b = finiteNumber(beats, 0);
	if (!(b > 0)) return [];
	const last = Math.floor(b + 1e-9);
	const positions: number[] = [];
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
export function subdivisionLinePositions(beats: number, mode: string): number[] {
	const perBeat = subdivisionsPerBeat(mode);
	const b = finiteNumber(beats, 0);
	if (perBeat <= 0 || !(b > 0)) return [];
	const beatStarts = Math.ceil(b - 1e-9);
	const positions: number[] = [];
	for (let beat = 0; beat < beatStarts; beat += 1) {
		for (let index = 1; index < perBeat; index += 1) {
			const position = (beat + index / perBeat) / b;
			if (position > 1e-9 && position < 1 - 1e-9) positions.push(position);
		}
	}
	positions.sort((a, bValue) => a - bValue);
	return positions;
}

/** Fixed grid lines for a cycle, ordered left to right with beat lines sorted before subdivisions when positions coincide. */
export function gridLinePositions(beats: number, mode: string): GridLine[] {
	const lines: GridLine[] = [];
	for (const position of beatLinePositions(beats)) lines.push({ position, kind: 'beat' });
	for (const position of subdivisionLinePositions(beats, mode)) {
		lines.push({ position, kind: 'subdivision' });
	}
	lines.sort((a, b) => {
		if (Math.abs(a.position - b.position) > 1e-9) return a.position - b.position;
		return a.kind === 'beat' ? -1 : b.kind === 'beat' ? 1 : 0;
	});
	return lines;
}

/** Active sweep mode: `beat` locks to the beat grid; `seconds` is the free-running fallback window. */
export type BeatLockMode = 'beat' | 'seconds';

/**
 * Snapshot of the previous update's inputs, passed back as `previous` to `planBeatLockUpdate` so it can detect
 * continuity, config changes and mode switches without owning renderer state.
 */
export type BeatLockCursor = {
	/** Playhead position in seconds at the previous update. */
	playhead: number;
	/** Mode used by the previous update. */
	mode: BeatLockMode;
	/** Raw BPM input from the previous update (compared to detect tempo changes). */
	bpm: number;
	/** Raw offset input in seconds from the previous update (compared to detect phase changes). */
	offset: number;
	/** Raw beat count from the previous update (compared to detect cycle-length changes). */
	beats: number;
	/** Raw `durationSeconds` track signature from the previous update (compared to detect track changes). */
	durationSeconds: number;
};

/**
 * Inputs for `planBeatLockUpdate`, combining the current playhead/transport, beat-lock spec, texture resolution
 * and optional previous cursor/history capacity.
 */
export type BeatLockPlanOptions = {
	/** Current playhead in seconds; non-finite falls back to `0`. */
	playhead: number;
	/** Whether transport is playing; `false` freezes the sweep without writing or resetting. */
	playing: boolean;
	/** Tempo in BPM; non-positive/non-finite falls back to `seconds` mode with `fallback: 'no-bpm'`. */
	bpm: number;
	/** Beat-grid anchor time in seconds; default `0`, non-finite falls back to `0`. */
	offset?: number;
	/** Beats per cycle; default `1`, non-finite falls back to `1`, non-positive triggers the `no-bpm` fallback. */
	beats?: number;
	/** Pre-analysis duration/track signature; a change resets the persisted trace (default `0`). */
	durationSeconds?: number;
	/** Number of waveform-texture points; floored and clamped to at least `2` (default `1024`). */
	points: number;
	/** Previous plan's `cursor` for continuity/reset checks; omit or `null` on first frame. */
	previous?: BeatLockCursor | null;
	/** Ring-buffer history capacity in seconds; a cycle longer than `historySeconds + 1e-6` falls back to `seconds` with `fallback: 'history'`. */
	historySeconds?: number;
	/** Forward jump tolerance before a discontinuity reset; defaults to one cycle (`cycleSeconds`) and clamps to `>= 0`. */
	toleranceSeconds?: number;
	/** Keep the previous cycle's trace in the not-yet-overwritten region (default `true`). When `false`, stale points ahead of the sweep are cleared. */
	persist?: boolean;
};

/** Output of `planBeatLockUpdate` describing how the beat-locked layer should update its persisted waveform trace. */
export type BeatLockPlan = {
	/** Resolved active mode (`beat` when a valid lock fits ring history and BPM exists, otherwise `seconds`). */
	mode: BeatLockMode;
	/** Resolved cycle lock geometry in `beat` mode, or `null` in `seconds` fallback mode. */
	lock: BeatLock | null;
	/** Why `seconds` fallback was chosen: `'no-bpm'` when the BPM/beats are unusable, `'history'` when the cycle exceeds ring history, otherwise `null` in beat mode. */
	fallback: 'no-bpm' | 'history' | null;
	/** Clear the persisted trace before writing (first frame, seek, discontinuity or mode/config switch). */
	reset: boolean;
	/** True while paused: keep the persisted trace untouched. */
	frozen: boolean;
	/** Texture points overwritten by current-cycle audio this frame (0 when frozen/fallback). */
	writeCount: number;
	/** First texture point in the not-yet-overwritten region to clear (points = preserve persistence). */
	clearFrom: number;
	/** Cursor snapshot of this update's raw inputs; pass as `previous` on the next call. */
	cursor: BeatLockCursor;
};

/**
 * Plan one Psyscope beat-lock update, separating pure state transitions from waveform reads and GPU uploads.
 * Critical sections:
 * - continuity within a cycle advances `writeCount` and leaves the rest of the texture persisted;
 * - at a natural cycle boundary `reset` stays false so the previous trace remains ahead of the new sweep;
 * - seeks/restarts, backwards jumps, jumps longer than `toleranceSeconds` (one cycle by default), config
 *   changes and beat/seconds mode switches set `reset` so stale traces are cleared;
 * - pause freezes without writing; missing BPM or a cycle longer than ring history falls back to `seconds`.
 */
export function planBeatLockUpdate(options: BeatLockPlanOptions): BeatLockPlan {
	const playhead = finiteNumber(options.playhead, 0);
	const rawBpm = finiteNumber(options.bpm, 0);
	const offset = finiteNumber(options.offset, 0);
	const rawBeats = finiteNumber(options.beats, 1);
	const rawDuration = finiteNumber(options.durationSeconds, 0);
	const points = Math.max(2, Math.floor(finiteNumber(options.points, 1024)));
	const playing = Boolean(options.playing);
	const persist = options.persist ?? true;
	const previous = options.previous ?? null;
	const historySeconds =
		options.historySeconds !== undefined && Number.isFinite(options.historySeconds)
			? Math.max(0, options.historySeconds)
			: undefined;

	const candidate = resolveBeatLock(playhead, { bpm: rawBpm, offset, beats: rawBeats });
	let fallback: BeatLockPlan['fallback'] = null;
	let lock: BeatLock | null = candidate;
	let mode: BeatLockMode = 'beat';
	if (!candidate) {
		fallback = 'no-bpm';
	} else if (historySeconds !== undefined && candidate.cycleSeconds > historySeconds + 1e-6) {
		fallback = 'history';
	}
	if (fallback) {
		mode = 'seconds';
		lock = null;
	}

	let reset: boolean;
	if (mode === 'seconds') {
		reset = !previous || previous.mode !== 'seconds';
	} else if (!previous || previous.mode !== 'beat') {
		reset = true;
	} else {
		const tolerance =
			options.toleranceSeconds !== undefined && Number.isFinite(options.toleranceSeconds)
				? Math.max(0, options.toleranceSeconds)
				: (lock as BeatLock).cycleSeconds;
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
