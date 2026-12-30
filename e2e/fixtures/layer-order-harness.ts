import { mount } from 'svelte';
import LayerOrderHarness from './LayerOrderHarness.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('The layer order harness target element is missing.');

mount(LayerOrderHarness, { target });
