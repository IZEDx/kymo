<script lang="ts">
	import { gradient } from '../../src/lib/core/paint.js';
	import type { ColorInput } from '../../src/lib/core/paint.js';
	import type { WaveformBufferedMode, WaveformSeekerPaint } from '../../src/lib/svelte/types.js';
	import WaveformSeeker from '../../src/lib/svelte/WaveformSeeker.svelte';

	let position = $state(30);
	let duration = $state(120);
	let buffered = $state(60);
	let peaks = $state<readonly number[] | null>([0.1, 0.8, 0.4, 0.9, 0.2, 0.6]);
	let disabled = $state(false);
	let bufferedMode = $state<WaveformBufferedMode | undefined>(undefined);
	let playedGradient = $state<ColorInput | undefined>(undefined);
	let paint = $state<WaveformSeekerPaint | undefined>(undefined);

	const playedGradientPaint = gradient(['#fb923c', '#f43f5e']);
	const otherRegionPaint: WaveformSeekerPaint = {
		wave: gradient(['#22d3ee', '#a78bfa']),
		buffered: gradient(['#111111', '#333333']),
		track: gradient(['#050505', '#101010'])
	};

	const seeks: number[] = [];
	const registry = globalThis as {
		__kymoWaveformHarness?: {
			seeks(): number[];
			setPosition(value: number): void;
			setDuration(value: number): void;
			setBuffered(value: number): void;
			setPeaks(value: readonly number[] | null): void;
			setDisabled(value: boolean): void;
			setBufferedMode(value: WaveformBufferedMode | undefined): void;
			setGradientPaint(value: boolean): void;
		};
	};
	registry.__kymoWaveformHarness = {
		seeks: () => [...seeks],
		setPosition(value) {
			position = value;
		},
		setDuration(value) {
			duration = value;
		},
		setBuffered(value) {
			buffered = value;
		},
		setPeaks(value) {
			peaks = value;
		},
		setDisabled(value) {
			disabled = value;
		},
		setBufferedMode(value) {
			bufferedMode = value;
		},
		setGradientPaint(value) {
			playedGradient = value ? playedGradientPaint : undefined;
			paint = value ? otherRegionPaint : undefined;
		}
	};

	function handleSeek(seconds: number) {
		seeks.push(seconds);
		position = seconds;
	}
</script>

<WaveformSeeker
	{peaks}
	{duration}
	{position}
	{buffered}
	{bufferedMode}
	{disabled}
	{playedGradient}
	{paint}
	label="Test waveform"
	onseek={handleSeek}
/>
