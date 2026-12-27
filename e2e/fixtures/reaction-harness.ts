import { mount } from 'svelte';
import ReactionHarness from './ReactionHarness.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('Reaction harness target element is missing.');

mount(ReactionHarness, { target });
