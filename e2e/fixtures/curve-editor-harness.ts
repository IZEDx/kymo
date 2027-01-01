import { mount } from 'svelte';
import CurveEditorHarness from './CurveEditorHarness.svelte';

const target = document.getElementById('app');
if (!target) throw new Error('Curve editor harness target element is missing.');
mount(CurveEditorHarness, { target });
