import { describe, expect, test } from 'bun:test';
import { createMediaAnalyzer } from './audio.js';

type FakeAudioContext = {
	context: AudioContext;
	calls: {
		createMediaElementSource: number;
		createChannelSplitter: number;
		createAnalyser: number;
		resume: number;
		close: number;
	};
};

function createFakeAudioContext(
	behaviour: {
		throwOnSource?: boolean;
		throwOnSplitter?: boolean;
		throwOnAnalyser?: boolean;
	} = {}
): FakeAudioContext {
	const node = () => ({ connect() {}, disconnect() {} });
	const calls = {
		createMediaElementSource: 0,
		createChannelSplitter: 0,
		createAnalyser: 0,
		resume: 0,
		close: 0
	};
	const context = {
		state: 'running' as AudioContextState,
		sampleRate: 48000,
		destination: node(),
		createMediaElementSource() {
			calls.createMediaElementSource += 1;
			if (behaviour.throwOnSource) throw new Error('source exists');
			return node();
		},
		createChannelSplitter() {
			calls.createChannelSplitter += 1;
			if (behaviour.throwOnSplitter) throw new Error('splitter failed');
			return node();
		},
		createAnalyser() {
			calls.createAnalyser += 1;
			if (behaviour.throwOnAnalyser) throw new Error('analyser failed');
			return {
				fftSize: 2048,
				smoothingTimeConstant: 0.8,
				minDecibels: -100,
				maxDecibels: -30,
				connect() {},
				disconnect() {},
				getFloatFrequencyData() {},
				getFloatTimeDomainData() {}
			};
		},
		resume() {
			calls.resume += 1;
			return Promise.resolve();
		},
		close() {
			calls.close += 1;
			context.state = 'closed';
			return Promise.resolve();
		}
	};
	return { context: context as unknown as AudioContext, calls };
}

function createFakeMedia() {
	const listeners = new Map<string, Set<() => void>>();
	const media = {
		currentTime: 0,
		paused: true,
		ended: false,
		seeking: false,
		playbackRate: 1,
		addEventListener(type: string, listener: () => void) {
			let set = listeners.get(type);
			if (!set) {
				set = new Set();
				listeners.set(type, set);
			}
			set.add(listener);
		},
		removeEventListener(type: string, listener: () => void) {
			listeners.get(type)?.delete(listener);
		}
	};
	return {
		media: media as unknown as HTMLMediaElement,
		listenerCount: (type: string) => listeners.get(type)?.size ?? 0
	};
}

function withStubAudioContext<T>(factory: () => FakeAudioContext, run: () => T): T {
	const globalRecord = globalThis as { AudioContext?: unknown };
	const hadAudioContext = 'AudioContext' in globalThis;
	const original = globalRecord.AudioContext;
	const FakeAudioContext = function () {
		return factory().context;
	};
	Object.defineProperty(globalThis, 'AudioContext', {
		value: FakeAudioContext,
		configurable: true,
		writable: true
	});
	try {
		return run();
	} finally {
		if (hadAudioContext) {
			Object.defineProperty(globalThis, 'AudioContext', {
				value: original,
				configurable: true,
				writable: true
			});
		} else {
			delete globalRecord.AudioContext;
		}
	}
}

describe('createMediaAnalyzer failure cleanup', () => {
	test('closes its own context when createMediaElementSource throws', () => {
		const created: FakeAudioContext[] = [];
		withStubAudioContext(
			() => {
				const fake = createFakeAudioContext({ throwOnSource: true });
				created.push(fake);
				return fake;
			},
			() => {
				const { media } = createFakeMedia();
				expect(() => createMediaAnalyzer(media)).toThrow('source exists');
				expect(created).toHaveLength(1);
				expect(created[0]?.calls.createMediaElementSource).toBe(1);
				expect(created[0]?.calls.close).toBe(1);
			}
		);
	});

	test('closes its own context when tap setup throws', () => {
		const created: FakeAudioContext[] = [];
		withStubAudioContext(
			() => {
				const fake = createFakeAudioContext({ throwOnAnalyser: true });
				created.push(fake);
				return fake;
			},
			() => {
				const { media } = createFakeMedia();
				expect(() => createMediaAnalyzer(media)).toThrow('analyser failed');
				expect(created).toHaveLength(1);
				expect(created[0]?.calls.close).toBe(1);
			}
		);
	});

	test('never closes a caller-supplied context or creates one when it throws', () => {
		const supplied = createFakeAudioContext({ throwOnSource: true });
		let constructions = 0;
		withStubAudioContext(
			() => {
				constructions += 1;
				return createFakeAudioContext();
			},
			() => {
				const { media } = createFakeMedia();
				expect(() =>
					createMediaAnalyzer(media, {
						context: supplied.context
					})
				).toThrow('source exists');
			}
		);
		expect(constructions).toBe(0);
		expect(supplied.calls.close).toBe(0);
	});

	test('closes only its own context on normal disposal', () => {
		const created: FakeAudioContext[] = [];
		withStubAudioContext(
			() => {
				const fake = createFakeAudioContext();
				created.push(fake);
				return fake;
			},
			() => {
				const { media, listenerCount } = createFakeMedia();
				const analyzer = createMediaAnalyzer(media);
				expect(listenerCount('play')).toBe(1);
				analyzer.dispose();
				expect(created[0]?.calls.close).toBe(1);
				expect(listenerCount('play')).toBe(0);
			}
		);

		const supplied = createFakeAudioContext();
		const { media, listenerCount } = createFakeMedia();
		withStubAudioContext(
			() => {
				throw new Error('should not construct its own AudioContext');
			},
			() => {
				const analyzer = createMediaAnalyzer(media, { context: supplied.context });
				analyzer.dispose();
			}
		);
		expect(supplied.calls.close).toBe(0);
		expect(listenerCount('play')).toBe(0);
	});
});
