<script lang="ts">
	import WaveformSeeker from '../../src/lib/svelte/WaveformSeeker.svelte';

	let position = $state(30);
	let duration = $state(120);
	let buffered = $state(60);
	let peaks = $state<readonly number[] | null>([0.1, 0.8, 0.4, 0.9, 0.2, 0.6]);
	let disabled = $state(false);

	const seeks: number[] = [];
	const registry = globalThis as {
		__kymoWaveformHarness?: {
			seeks(): number[];
			setPosition(value: number): void;
			setDuration(value: number): void;
			setBuffered(value: number): void;
			setPeaks(value: readonly number[] | null): void;
			setDisabled(value: boolean): void;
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
	{disabled}
	label="Test waveform"
	onseek={handleSeek}
/>
