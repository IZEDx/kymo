import { mount } from 'svelte';
import WaveformHarness from './WaveformHarness.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('The waveform harness target element is missing.');

mount(WaveformHarness, { target });
