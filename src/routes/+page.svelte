<svelte:head>
	<title>Kymo</title>
</svelte:head>

<section class="page">
	<h1>Kymo</h1>
	<p class="lede">
		Audio analysis and visualization toolkit. Pick a demo from the sidebar to explore the
		library.
	</p>
	<p class="hint">
		The player at the bottom of the sidebar keeps one audio element playing across every demo.
		Target visuals respond to spectrum, waveform and stereo data from the same analyzer, driven
		by in-house pre-analysis.
	</p>
</section>

<style>
	.page {
		width: 100%;
		max-width: 760px;
		margin: 0 auto;
		padding: 64px 24px;
	}
	h1 {
		font-size: clamp(2.4rem, 6vw, 4rem);
		letter-spacing: -0.04em;
		margin: 0 0 8px;
	}
	.lede {
		color: #9da3bf;
		margin: 0 0 20px;
		font-size: 1.05rem;
	}
	.hint {
		color: #8b93b5;
		margin: 0;
		font-size: 0.92rem;
		line-height: 1.55;
	}
</style>
