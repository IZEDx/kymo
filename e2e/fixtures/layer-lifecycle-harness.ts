import { mount } from 'svelte';
import LayerLifecycleHarness from './LayerLifecycleHarness.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('The layer lifecycle harness target element is missing.');

mount(LayerLifecycleHarness, { target });
