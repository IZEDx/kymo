import { mount } from 'svelte';
import View3DModesHarness from './View3DModesHarness.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('The view3d modes harness target element is missing.');

const params = new URLSearchParams(location.search);
const mode = params.get('mode') ?? 'manual';
mount(View3DModesHarness, { target, props: { mode } });
