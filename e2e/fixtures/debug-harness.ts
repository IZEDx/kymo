import { mount } from 'svelte';
import DebugHarness from './DebugHarness.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('The debug harness target element is missing.');

mount(DebugHarness, { target });
