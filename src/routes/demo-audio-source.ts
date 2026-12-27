// The shared demo audio element is analyzed by a new page-owned analyzer on every demo route.
// Browsers allow only one MediaElementAudioSourceNode per media element, so the demo shell shares
// one AudioContext and caches that source node; the analyzer taps reconnect their own nodes while
// the element stays routed to the speakers across client-side navigation.

const sources = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();
let sharedContext: AudioContext | null = null;

function createContext(): AudioContext {
	const audioContext = new AudioContext({ latencyHint: 'interactive' });
	const createSource = audioContext.createMediaElementSource.bind(audioContext);

	audioContext.createMediaElementSource = (media: HTMLMediaElement) => {
		let source = sources.get(media);
		if (!source) {
			source = createSource(media);
			const boundDisconnect = source.disconnect.bind(source);
			source.connect(audioContext.destination);
			source.disconnect = (...args: unknown[]) => {
				// Analyzer teardown disconnects its own analyser nodes; keep the media element
				// connected to the speakers while no demo page owns an analyzer.
				if (args[0] === audioContext.destination) return;
				Reflect.apply(boundDisconnect, source, args);
			};
			sources.set(media, source);
		}
		return source;
	};

	return audioContext;
}

/** Shared browser AudioContext for the demo layout's single media element. */
export function getDemoAudioContext(): AudioContext {
	sharedContext ??= createContext();
	return sharedContext;
}
