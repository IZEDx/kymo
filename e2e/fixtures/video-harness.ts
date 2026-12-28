import { mount } from 'svelte';
import VideoHarness from './VideoHarness.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('The video harness target element is missing.');

mount(VideoHarness, { target });
