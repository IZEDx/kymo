import { mount } from 'svelte';
import CurvePreviewHarness from './CurvePreviewHarness.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('Curve preview harness target element is missing.');
mount(CurvePreviewHarness, { target });
