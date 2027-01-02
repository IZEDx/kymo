<script lang="ts">
	import { tick } from 'svelte';
	import {
		DEFAULT_SIGNAL_CURVE_BOUNDS,
		normalizeSignalCurve,
		type SignalCurve,
		type SignalCurveBounds
	} from '../core/signal-curve.js';
	import type { CurveEditorProps } from './types.js';
	import {
		applyCurveEditorClick,
		boundKeyLabel,
		buildCurveEditorPath,
		commitCurveEditorBoundText,
		curveBendPoint,
		curveEditorHitKey,
		curveHitCursor,
		curvePointAriaLabel,
		curvePointerNormalized,
		curveSegmentAriaLabel,
		deleteCurvePoint,
		dragCurveEditorBound,
		dragSegmentCurvature,
		formatCurveCurvatureText,
		formatCurveNumber,
		hitTestCurveEditor,
		insertCurvePoint,
		isCurveEditorClick,
		moveCurveEditorCrosshair,
		moveCurvePoint,
		moveCurvePointByKey,
		normalizeCurveEditorAspectRatio,
		normalizeCurveEditorBounds,
		signalCurveBoundsEqual,
		stepCurveEditorBound,
		stepCurveSegmentByKey,
		updateCurveEditorClickState,
		type CurveEditorBoundsKey,
		type CurveEditorClickRecord,
		type CurveEditorHit,
		type CurveEditorSelection
	} from './curve-editor.js';

	let {
		curve,
		bounds = DEFAULT_SIGNAL_CURVE_BOUNDS,
		editableBounds = false,
		editableEndpoints = true,
		aspectRatio = undefined,
		disabled = false,
		showGrid = true,
		label = 'Signal curve',
		description = undefined,
		class: className = '',
		style = '',
		onchange,
		onboundschange = undefined
	}: CurveEditorProps = $props();

	const uid = $props.id();
	const instructionsId = `${uid}-instructions`;
	const gridSteps = [0, 25, 50, 75, 100];

	let plotEl = $state<HTMLElement | null>(null);
	let surfaceEl = $state<HTMLElement | null>(null);
	let draftCurve = $state<SignalCurve | null>(null);
	let draftBounds = $state<SignalCurveBounds | null>(null);
	let selection = $state<CurveEditorSelection>(null);
	let crosshair = $state({ x: 0.5, y: 0.5 });
	let liveMessage = $state('');
	let hoverCursor = $state<'move' | 'ns-resize' | 'default'>('default');
	let editingBound = $state<CurveEditorBoundsKey | null>(null);
	let boundDraftText = $state('');

	const normalizedCurve = $derived(normalizeSignalCurve(curve));
	const normalizedBounds = $derived(normalizeCurveEditorBounds(bounds));
	const endpointsEditable = $derived(editableEndpoints !== false);
	const effectiveEditableBounds = $derived(
		editableBounds && typeof onboundschange === 'function'
	);
	const canEditBounds = $derived(effectiveEditableBounds && !disabled);
	const displayCurve = $derived(draftCurve ?? normalizedCurve);
	const displayBounds = $derived(draftBounds ?? normalizedBounds);
	const curvePath = $derived(buildCurveEditorPath(displayCurve));
	const rootStyle = $derived(
		(() => {
			const base = style.trim().replace(/;+\s*$/, '');
			if (aspectRatio === undefined) return base;
			const aspect = `--kymo-curve-aspect-ratio: ${normalizeCurveEditorAspectRatio(aspectRatio)}`;
			return base ? `${base}; ${aspect}` : aspect;
		})()
	);
	const activePointIndex = $derived(selection?.kind === 'point' ? selection.index : null);
	const activeSegmentIndex = $derived(selection?.kind === 'segment' ? selection.index : null);
	const liveText = $derived(liveMessage);
	const instructionsText = $derived(
		description ??
			'Arrow keys move the crosshair or focused point, Enter adds a point, Delete removes it.'
	);

	const pointRefs = $state.raw<Record<number, HTMLElement | null>>({});
	const segmentRefs = $state.raw<Record<number, HTMLElement | null>>({});
	const boundInputRefs = $state.raw<
		Partial<Record<CurveEditorBoundsKey, HTMLInputElement | null>>
	>({});
	const bendPoints = $derived(
		displayCurve.segments.map((_, index) => curveBendPoint(displayCurve, index))
	);
	const pointViews = $derived(
		displayCurve.points.map((point, index) => ({
			point,
			index,
			fixed: index === 0 || index === displayCurve.points.length - 1,
			active: activePointIndex === index,
			label: curvePointAriaLabel(displayCurve, index, displayBounds)
		}))
	);
	const segmentViews = $derived(
		displayCurve.segments.map((segment, index) => ({
			segment,
			index,
			active: activeSegmentIndex === index,
			bend: bendPoints[index] ?? null,
			label: curveSegmentAriaLabel(index),
			valueText: formatCurveCurvatureText(segment.curvature)
		}))
	);

	type PlotGesture = {
		kind: 'point' | 'bend' | 'plot';
		pointerId: number;
		startClientX: number;
		startClientY: number;
		startCurve: SignalCurve;
		hit: CurveEditorHit;
		startCurvature: number;
		moved: boolean;
		changed: boolean;
		lastCurvature?: number;
	};

	type BoundGesture = {
		key: CurveEditorBoundsKey;
		pointerId: number;
		startClientX: number;
		startClientY: number;
		startBounds: SignalCurveBounds;
		lastBounds: SignalCurveBounds;
		plotAxisPx: number;
		moved: boolean;
		lastValue: number;
		lastClamped: boolean;
	};

	let plotGesture: PlotGesture | null = null;
	let boundGesture: BoundGesture | null = null;
	let lastClick: CurveEditorClickRecord | null = null;

	function getSurfaceRect(): DOMRect | null {
		return surfaceEl?.getBoundingClientRect() ?? null;
	}

	function capturePointer(element: Element | null, pointerId: number): void {
		try {
			(
				element as Element & { setPointerCapture?: (id: number) => void }
			)?.setPointerCapture?.(pointerId);
		} catch {
			// Synthetic pointers and detached elements cannot be captured; interaction still works.
		}
	}

	function releasePointerCapture(element: Element | null, pointerId: number): void {
		try {
			const target = element as Element & {
				hasPointerCapture?: (id: number) => boolean;
				releasePointerCapture?: (id: number) => void;
			};
			if (target?.hasPointerCapture?.(pointerId)) target.releasePointerCapture?.(pointerId);
		} catch {
			// Ignore synthetic pointers without capture.
		}
	}

	function getBoundValue(boundsValue: SignalCurveBounds, key: CurveEditorBoundsKey): number {
		const pair = key.startsWith('input') ? boundsValue.input : boundsValue.output;
		return key.endsWith('low') ? pair[0] : pair[1];
	}

	function emitCurve(next: SignalCurve): void {
		onchange(normalizeSignalCurve(next));
	}

	function emitBounds(next: SignalCurveBounds): void {
		if (!onboundschange) return;
		const normalized = normalizeCurveEditorBounds(next);
		onboundschange({
			input: [normalized.input[0], normalized.input[1]],
			output: [normalized.output[0], normalized.output[1]]
		});
	}

	function focusPoint(index: number): void {
		const element = pointRefs[index];
		if (element) element.focus({ preventScroll: true });
	}

	function focusSegment(index: number): void {
		const element = segmentRefs[index];
		if (element) element.focus({ preventScroll: true });
	}

	function scheduleFocusPoint(index: number | null | undefined): void {
		void tick().then(() => {
			if (index !== null && index !== undefined) {
				const element = pointRefs[index];
				if (element) {
					element.focus({ preventScroll: true });
					return;
				}
			}
			plotEl?.focus({ preventScroll: true });
		});
	}

	function focusPlot(): void {
		void tick().then(() => plotEl?.focus({ preventScroll: true }));
	}

	function announce(message: string): void {
		liveMessage = message;
	}

	function handleCurveClickResult(result: ReturnType<typeof applyCurveEditorClick>) {
		if (result.changed) emitCurve(result.curve);
		if (result.announcement) announce(result.announcement);
		selection = result.selection;
		if (result.action === 'insert' || result.action === 'delete') {
			scheduleFocusPoint(result.focusPointIndex ?? null);
		} else if (result.action === 'clear' || result.action === 'ignored') {
			if (result.action === 'clear') focusPlot();
		} else if (result.action === 'select-point' && result.selection?.kind === 'point') {
			focusPoint(result.selection.index);
		} else if (result.action === 'select-segment' && result.selection?.kind === 'segment') {
			focusSegment(result.selection.index);
		}
	}

	function handleSurfacePointerDown(event: PointerEvent): void {
		if (disabled) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (event.isPrimary === false) return;
		if (plotGesture || boundGesture) return;
		const rect = getSurfaceRect();
		if (!rect) return;
		const pointer = curvePointerNormalized(event.clientX, event.clientY, rect);
		const hit = hitTestCurveEditor({
			curve: displayCurve,
			pointer,
			plotWidth: rect.width,
			plotHeight: rect.height
		});
		if (hit.kind === 'point' && (!hit.fixed || endpointsEditable)) {
			selection = { kind: 'point', index: hit.index };
			focusPoint(hit.index);
		} else if (hit.kind === 'bend') {
			selection = { kind: 'segment', index: hit.segmentIndex };
			focusSegment(hit.segmentIndex);
		}
		hoverCursor = curveHitCursor(hit, false, endpointsEditable);
		plotGesture = {
			kind: hit.kind === 'point' ? 'point' : hit.kind === 'bend' ? 'bend' : 'plot',
			pointerId: event.pointerId,
			startClientX: event.clientX,
			startClientY: event.clientY,
			startCurve: normalizeSignalCurve(displayCurve),
			hit,
			startCurvature:
				hit.kind === 'bend' ? (displayCurve.segments[hit.segmentIndex]?.curvature ?? 0) : 0,
			moved: false,
			changed: false
		};
		capturePointer(surfaceEl, event.pointerId);
		event.preventDefault();
	}

	function applyPlotDragAt(
		clientX: number,
		clientY: number,
		gesture: PlotGesture,
		snap: boolean
	): void {
		const rect = getSurfaceRect();
		if (!rect) return;
		const pointer = curvePointerNormalized(clientX, clientY, rect);
		if (gesture.kind === 'point' && gesture.hit.kind === 'point') {
			if (gesture.hit.fixed && !endpointsEditable) return;
			const result = moveCurvePoint(
				gesture.startCurve,
				gesture.hit.index,
				pointer.x,
				pointer.y,
				{ editableEndpoints: gesture.hit.fixed, snap }
			);
			if (result.changed) {
				gesture.changed = true;
				draftCurve = result.curve;
				emitCurve(result.curve);
			}
		} else if (gesture.kind === 'bend' && gesture.hit.kind === 'bend') {
			const result = dragSegmentCurvature(
				gesture.startCurve,
				gesture.hit.segmentIndex,
				pointer,
				{ snap }
			);
			if (result.changed) {
				gesture.changed = true;
				gesture.lastCurvature = result.curvature;
				draftCurve = result.curve;
				emitCurve(result.curve);
			}
		}
	}

	function handleSurfacePointerMove(event: PointerEvent): void {
		if (disabled) {
			hoverCursor = 'default';
			return;
		}
		if (plotGesture) {
			if (event.pointerId !== plotGesture.pointerId) return;
			const gesture = plotGesture;
			if (
				!gesture.moved &&
				!isCurveEditorClick(
					gesture.startClientX,
					gesture.startClientY,
					event.clientX,
					event.clientY
				)
			) {
				gesture.moved = true;
			}
			if (!gesture.moved) return;
			if (gesture.kind === 'plot') return;
			applyPlotDragAt(event.clientX, event.clientY, gesture, event.shiftKey);
			hoverCursor =
				gesture.kind === 'point' && !(gesture.hit.kind === 'point' && gesture.hit.fixed)
					? 'move'
					: 'ns-resize';
			return;
		}
		const rect = getSurfaceRect();
		if (!rect) return;
		const pointer = curvePointerNormalized(event.clientX, event.clientY, rect);
		const hit = hitTestCurveEditor({
			curve: displayCurve,
			pointer,
			plotWidth: rect.width,
			plotHeight: rect.height
		});
		hoverCursor = curveHitCursor(hit, false, endpointsEditable);
	}

	function handlePlotClickAt(clientX: number, clientY: number): void {
		const rect = getSurfaceRect();
		if (!rect) return;
		const pointer = curvePointerNormalized(clientX, clientY, rect);
		const hit = hitTestCurveEditor({
			curve: displayCurve,
			pointer,
			plotWidth: rect.width,
			plotHeight: rect.height
		});
		const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
		const clickUpdate = updateCurveEditorClickState(lastClick, {
			time: now,
			x: clientX,
			y: clientY,
			hitKey: curveEditorHitKey(hit)
		});
		lastClick = clickUpdate.state;
		const result = applyCurveEditorClick(displayCurve, hit, clickUpdate.count, pointer, {
			editableEndpoints: endpointsEditable
		});
		handleCurveClickResult(result);
	}

	function finishPlotGesture(event: PointerEvent): void {
		if (!plotGesture || event.pointerId !== plotGesture.pointerId) return;
		const gesture = plotGesture;
		plotGesture = null;
		releasePointerCapture(surfaceEl, event.pointerId);
		if (gesture.moved && gesture.kind !== 'plot') {
			applyPlotDragAt(event.clientX, event.clientY, gesture, event.shiftKey);
		}
		if (gesture.moved) {
			if (gesture.changed) {
				if (gesture.kind === 'point') {
					announce('Point moved');
				} else if (gesture.kind === 'bend' && gesture.hit.kind === 'bend') {
					announce(
						`Segment ${gesture.hit.segmentIndex + 1} ${formatCurveCurvatureText(gesture.lastCurvature ?? gesture.startCurvature)}`
					);
				}
			}
			draftCurve = null;
			lastClick = null;
			return;
		}
		draftCurve = null;
		if (
			isCurveEditorClick(
				gesture.startClientX,
				gesture.startClientY,
				event.clientX,
				event.clientY
			)
		) {
			handlePlotClickAt(event.clientX, event.clientY);
		}
	}

	function cancelPlotGesture(): void {
		if (!plotGesture) return;
		const gesture = plotGesture;
		plotGesture = null;
		releasePointerCapture(surfaceEl, gesture.pointerId);
		draftCurve = null;
		lastClick = null;
		if (gesture.changed) {
			emitCurve(gesture.startCurve);
			announce('Drag cancelled');
		}
	}

	function handleSurfacePointerCancel(event: PointerEvent): void {
		if (!plotGesture || event.pointerId !== plotGesture.pointerId) return;
		cancelPlotGesture();
	}

	function handleSurfacePointerLeave(): void {
		if (!plotGesture) hoverCursor = 'default';
	}

	function insertAtCrosshair(): void {
		const result = insertCurvePoint(displayCurve, crosshair.x, crosshair.y);
		if (!result.changed) {
			if (result.reason === 'max-points') announce('Maximum points reached');
			else if (result.reason === 'no-room') announce('Cannot insert point here');
			return;
		}
		emitCurve(result.curve);
		selection = { kind: 'point', index: result.index };
		announce('Point added');
		scheduleFocusPoint(result.index);
	}

	function handlePlotKeyDown(event: KeyboardEvent): void {
		if (disabled) return;
		if (event.target !== event.currentTarget) return;
		const moved = moveCurveEditorCrosshair(crosshair, event.key, event.shiftKey);
		if (moved.handled) {
			event.preventDefault();
			crosshair = { x: moved.x, y: moved.y };
			return;
		}
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			insertAtCrosshair();
		}
	}

	function deletePointAt(index: number): void {
		const result = deleteCurvePoint(displayCurve, index);
		if (!result.changed) {
			if (result.reason === 'fixed') announce('Fixed endpoints cannot be deleted');
			return;
		}
		emitCurve(result.curve);
		selection = result.focusIndex !== null ? { kind: 'point', index: result.focusIndex } : null;
		announce('Point deleted');
		scheduleFocusPoint(result.focusIndex);
	}

	function handlePointKeyDown(event: KeyboardEvent, index: number): void {
		if (disabled) return;
		if (event.key === 'Delete' || event.key === 'Backspace') {
			event.preventDefault();
			event.stopPropagation();
			deletePointAt(index);
			return;
		}
		if (event.key === 'Escape') return;
		const moved = moveCurvePointByKey(displayCurve, index, event.key, event.shiftKey, {
			editableEndpoints: endpointsEditable
		});
		if (moved.handled) {
			event.preventDefault();
			event.stopPropagation();
			if (moved.changed) {
				emitCurve(moved.curve);
				announce('Point moved');
			}
		}
	}

	function handleSegmentKeyDown(event: KeyboardEvent, index: number): void {
		if (disabled) return;
		const result = stepCurveSegmentByKey(displayCurve, index, event.key, event.shiftKey);
		if (!result.handled) return;
		event.preventDefault();
		event.stopPropagation();
		if (result.changed) {
			emitCurve(result.curve);
			announce(`Segment ${index + 1} ${formatCurveCurvatureText(result.curvature)}`);
		}
	}

	function startBoundEdit(key: CurveEditorBoundsKey): void {
		if (!canEditBounds) return;
		editingBound = key;
		boundDraftText = formatCurveNumber(getBoundValue(displayBounds, key));
		const input = boundInputRefs[key];
		if (input) {
			input.focus({ preventScroll: true });
			input.select();
		}
	}

	function handleBoundFocus(key: CurveEditorBoundsKey, event: FocusEvent): void {
		if (!canEditBounds) return;
		if (editingBound !== key) {
			editingBound = key;
			boundDraftText = formatCurveNumber(getBoundValue(displayBounds, key));
			const input = event.currentTarget as HTMLInputElement;
			queueMicrotask(() => {
				if (editingBound === key) {
					try {
						input.select();
					} catch {
						// Selection is unavailable for disconnected inputs.
					}
				}
			});
		}
	}

	function handleBoundInput(event: Event): void {
		boundDraftText = (event.currentTarget as HTMLInputElement).value;
	}

	function handleBoundKeyDown(key: CurveEditorBoundsKey, event: KeyboardEvent): void {
		if (!canEditBounds) return;
		const input = event.currentTarget as HTMLInputElement;
		if (event.key === 'Escape') {
			event.preventDefault();
			editingBound = null;
			boundDraftText = '';
			input.value = formatCurveNumber(getBoundValue(displayBounds, key));
			try {
				input.select();
			} catch {
				// Ignore selection failures.
			}
			return;
		}
		if (event.key === 'Enter') {
			event.preventDefault();
			event.stopPropagation();
			commitBoundText(key);
			input.blur();
			return;
		}
		if (event.key === ' ') {
			event.preventDefault();
			editingBound = key;
			boundDraftText = formatCurveNumber(getBoundValue(displayBounds, key));
			try {
				input.select();
			} catch {
				// Ignore selection failures.
			}
			return;
		}
		if (
			event.key === 'ArrowUp' ||
			event.key === 'ArrowRight' ||
			event.key === 'ArrowDown' ||
			event.key === 'ArrowLeft'
		) {
			event.preventDefault();
			const direction = event.key === 'ArrowUp' || event.key === 'ArrowRight' ? 1 : -1;
			const result = stepCurveEditorBound(displayBounds, key, direction, event.shiftKey);
			if (result.changed) {
				emitBounds(result.bounds);
				announce(
					result.clamped
						? `${boundKeyLabel(key)} clamped to ${formatCurveNumber(result.value)}`
						: `${boundKeyLabel(key)} set to ${formatCurveNumber(result.value)}`
				);
			}
			editingBound = key;
			boundDraftText = formatCurveNumber(result.value);
			input.value = formatCurveNumber(result.value);
			try {
				input.select();
			} catch {
				// Ignore selection failures.
			}
		}
	}

	function commitBoundText(key: CurveEditorBoundsKey): void {
		if (editingBound !== key) return;
		const result = commitCurveEditorBoundText(displayBounds, key, boundDraftText);
		editingBound = null;
		boundDraftText = '';
		if (result.valid && result.changed) emitBounds(result.bounds);
		if (result.announcement) announce(result.announcement);
	}

	function handleBoundBlur(key: CurveEditorBoundsKey): void {
		if (editingBound !== key) return;
		commitBoundText(key);
	}

	function handleBoundPointerDown(key: CurveEditorBoundsKey, event: PointerEvent): void {
		if (!canEditBounds) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (event.isPrimary === false) return;
		if (plotGesture || boundGesture) return;
		const rect = getSurfaceRect();
		if (!rect) return;
		editingBound = null;
		boundDraftText = '';
		const startBounds = normalizeCurveEditorBounds(displayBounds);
		boundGesture = {
			key,
			pointerId: event.pointerId,
			startClientX: event.clientX,
			startClientY: event.clientY,
			startBounds,
			lastBounds: startBounds,
			plotAxisPx: rect.height,
			moved: false,
			lastValue: getBoundValue(startBounds, key),
			lastClamped: false
		};
		capturePointer(event.currentTarget as Element, event.pointerId);
		event.preventDefault();
	}

	function applyBoundDrag(
		gesture: BoundGesture,
		clientX: number,
		clientY: number,
		snap: boolean
	): void {
		const deltaY = clientY - gesture.startClientY;
		const result = dragCurveEditorBound(
			gesture.startBounds,
			gesture.key,
			-deltaY,
			gesture.plotAxisPx,
			{ snap }
		);
		if (!signalCurveBoundsEqual(result.bounds, gesture.lastBounds)) {
			gesture.lastBounds = result.bounds;
			gesture.lastValue = result.value;
			gesture.lastClamped = result.clamped;
			draftBounds = result.bounds;
			emitBounds(result.bounds);
		}
	}

	function handleBoundPointerMove(key: CurveEditorBoundsKey, event: PointerEvent): void {
		if (
			!boundGesture ||
			boundGesture.key !== key ||
			event.pointerId !== boundGesture.pointerId
		) {
			return;
		}
		const gesture = boundGesture;
		if (
			!gesture.moved &&
			!isCurveEditorClick(
				gesture.startClientX,
				gesture.startClientY,
				event.clientX,
				event.clientY
			)
		) {
			gesture.moved = true;
		}
		if (!gesture.moved) return;
		applyBoundDrag(gesture, event.clientX, event.clientY, event.shiftKey);
	}

	function handleBoundPointerUp(key: CurveEditorBoundsKey, event: PointerEvent): void {
		if (
			!boundGesture ||
			boundGesture.key !== key ||
			event.pointerId !== boundGesture.pointerId
		) {
			return;
		}
		const gesture = boundGesture;
		boundGesture = null;
		releasePointerCapture(event.currentTarget as Element, event.pointerId);
		if (!gesture.moved) {
			if (
				isCurveEditorClick(
					gesture.startClientX,
					gesture.startClientY,
					event.clientX,
					event.clientY
				)
			) {
				startBoundEdit(key);
			}
			return;
		}
		applyBoundDrag(gesture, event.clientX, event.clientY, event.shiftKey);
		draftBounds = null;
		if (!signalCurveBoundsEqual(gesture.lastBounds, gesture.startBounds)) {
			announce(
				`${boundKeyLabel(key)} ${gesture.lastClamped ? 'clamped to' : 'set to'} ${formatCurveNumber(gesture.lastValue)}`
			);
		}
	}

	function cancelBoundGesture(): void {
		if (!boundGesture) return;
		const gesture = boundGesture;
		boundGesture = null;
		releasePointerCapture(boundInputRefs[gesture.key] ?? null, gesture.pointerId);
		draftBounds = null;
		if (!signalCurveBoundsEqual(gesture.lastBounds, gesture.startBounds)) {
			emitBounds(gesture.startBounds);
			announce('Bound drag cancelled');
		}
	}

	function handleBoundPointerCancel(key: CurveEditorBoundsKey, event: PointerEvent): void {
		if (
			!boundGesture ||
			boundGesture.key !== key ||
			event.pointerId !== boundGesture.pointerId
		) {
			return;
		}
		cancelBoundGesture();
	}

	function handleWindowKeyDown(event: KeyboardEvent): void {
		if (event.key !== 'Escape') return;
		if (plotGesture) {
			event.preventDefault();
			cancelPlotGesture();
			return;
		}
		if (boundGesture) {
			event.preventDefault();
			cancelBoundGesture();
		}
	}
</script>

<svelte:window onkeydown={handleWindowKeyDown} />

<div
	class={`kymo-curve-editor${className ? ` ${className}` : ''}`}
	style={rootStyle}
	data-disabled={disabled ? 'true' : 'false'}
	data-editable-bounds={effectiveEditableBounds ? 'true' : 'false'}
	data-editable-endpoints={endpointsEditable ? 'true' : 'false'}
	aria-disabled={disabled ? 'true' : undefined}
>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<div
		class="kymo-curve-plot"
		bind:this={plotEl}
		role="group"
		tabindex={disabled ? -1 : 0}
		aria-label={label}
		aria-roledescription="curve editor"
		aria-describedby={instructionsId}
		onkeydown={handlePlotKeyDown}
	>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="kymo-curve-surface"
			bind:this={surfaceEl}
			style={disabled ? undefined : `cursor: ${hoverCursor}`}
			onpointerdown={handleSurfacePointerDown}
			onpointermove={handleSurfacePointerMove}
			onpointerup={finishPlotGesture}
			onpointercancel={handleSurfacePointerCancel}
			onpointerleave={handleSurfacePointerLeave}
		>
			<svg
				class="kymo-curve-svg"
				viewBox="0 0 100 100"
				preserveAspectRatio="none"
				aria-hidden="true"
				focusable="false"
			>
				{#if showGrid}
					<g class="kymo-curve-grid">
						{#each gridSteps as step (step)}
							<line x1={step} y1="0" x2={step} y2="100"></line>
							<line x1="0" y1={step} x2="100" y2={step}></line>
						{/each}
					</g>
				{/if}
				<path class="kymo-curve-path" d={curvePath}></path>
			</svg>

			<div
				class="kymo-curve-crosshair"
				style={`left: ${crosshair.x * 100}%; top: ${(1 - crosshair.y) * 100}%`}
				aria-hidden="true"
			></div>

			{#each segmentViews as view (view.index)}
				{#if view.bend}
					<div
						class="kymo-curve-bend"
						data-active={view.active ? 'true' : undefined}
						aria-hidden="true"
						style={`left: ${view.bend.x * 100}%; top: ${(1 - view.bend.y) * 100}%`}
					></div>
				{/if}
			{/each}

			{#each pointViews as view (view.index)}
				{#if view.fixed && !endpointsEditable}
					<span
						class="kymo-curve-point"
						data-fixed="true"
						data-active={view.active ? 'true' : undefined}
						aria-hidden="true"
						style={`left: ${view.point.x * 100}%; top: ${(1 - view.point.y) * 100}%`}
					></span>
				{:else}
					<!-- svelte-ignore a11y_no_redundant_roles -->
					<button
						type="button"
						class="kymo-curve-point"
						data-fixed={view.fixed ? 'true' : undefined}
						data-editable-endpoint={view.fixed ? 'true' : undefined}
						data-active={view.active ? 'true' : undefined}
						style={`left: ${view.point.x * 100}%; top: ${(1 - view.point.y) * 100}%`}
						role="button"
						aria-roledescription={view.fixed ? 'curve endpoint' : 'curve point'}
						aria-label={view.label}
						aria-keyshortcuts={view.fixed
							? 'ArrowUp ArrowDown'
							: 'ArrowLeft ArrowRight ArrowUp ArrowDown Delete Backspace'}
						tabindex={disabled ? -1 : 0}
						onkeydown={(event) => handlePointKeyDown(event, view.index)}
						bind:this={pointRefs[view.index]}
					></button>
				{/if}
			{/each}

			{#each segmentViews as view (view.index)}
				<div
					class="kymo-curve-segment"
					role="slider"
					tabindex={disabled ? -1 : 0}
					aria-label={view.label}
					aria-valuemin={-1}
					aria-valuemax={1}
					aria-valuenow={view.segment.curvature}
					aria-valuetext={view.valueText}
					data-active={view.active ? 'true' : undefined}
					style={view.bend
						? `left: ${view.bend.x * 100}%; top: ${(1 - view.bend.y) * 100}%`
						: 'left: 50%; top: 50%'}
					onkeydown={(event) => handleSegmentKeyDown(event, view.index)}
					bind:this={segmentRefs[view.index]}
				></div>
			{/each}
		</div>
	</div>

	<div class="kymo-curve-ruler kymo-curve-ruler-x">
		<div class="kymo-curve-ruler-track">
			{#each [0, 50, 100] as tick (tick)}
				<span class="kymo-curve-tick" aria-hidden="true" style={`left: ${tick}%`}></span>
			{/each}
			{#snippet boundControl(key: CurveEditorBoundsKey)}
				<div class="kymo-curve-bound" data-bound={key}>
					{#if canEditBounds}
						<input
							type="text"
							inputmode="decimal"
							class="kymo-curve-bound-input kymo-curve-tick-label"
							aria-label={boundKeyLabel(key)}
							value={editingBound === key
								? boundDraftText
								: formatCurveNumber(getBoundValue(displayBounds, key))}
							tabindex={0}
							onfocus={(event) => handleBoundFocus(key, event)}
							oninput={handleBoundInput}
							onkeydown={(event) => handleBoundKeyDown(key, event)}
							onblur={() => handleBoundBlur(key)}
							onpointerdown={(event) => handleBoundPointerDown(key, event)}
							onpointermove={(event) => handleBoundPointerMove(key, event)}
							onpointerup={(event) => handleBoundPointerUp(key, event)}
							onpointercancel={(event) => handleBoundPointerCancel(key, event)}
							bind:this={boundInputRefs[key]}
						/>
					{:else}
						<span class="kymo-curve-bound-label kymo-curve-tick-label"
							>{formatCurveNumber(getBoundValue(displayBounds, key))}</span
						>
					{/if}
				</div>
			{/snippet}
			{@render boundControl('input-low')}
			{@render boundControl('input-high')}
		</div>
	</div>

	<div class="kymo-curve-ruler kymo-curve-ruler-y">
		<div class="kymo-curve-ruler-track">
			{#each [0, 50, 100] as tick (tick)}
				<span class="kymo-curve-tick" aria-hidden="true" style={`top: ${tick}%`}></span>
			{/each}
			{#snippet boundControlY(key: CurveEditorBoundsKey)}
				<div class="kymo-curve-bound" data-bound={key}>
					{#if canEditBounds}
						<input
							type="text"
							inputmode="decimal"
							class="kymo-curve-bound-input kymo-curve-tick-label"
							aria-label={boundKeyLabel(key)}
							value={editingBound === key
								? boundDraftText
								: formatCurveNumber(getBoundValue(displayBounds, key))}
							tabindex={0}
							onfocus={(event) => handleBoundFocus(key, event)}
							oninput={handleBoundInput}
							onkeydown={(event) => handleBoundKeyDown(key, event)}
							onblur={() => handleBoundBlur(key)}
							onpointerdown={(event) => handleBoundPointerDown(key, event)}
							onpointermove={(event) => handleBoundPointerMove(key, event)}
							onpointerup={(event) => handleBoundPointerUp(key, event)}
							onpointercancel={(event) => handleBoundPointerCancel(key, event)}
							bind:this={boundInputRefs[key]}
						/>
					{:else}
						<span class="kymo-curve-bound-label kymo-curve-tick-label"
							>{formatCurveNumber(getBoundValue(displayBounds, key))}</span
						>
					{/if}
				</div>
			{/snippet}
			{@render boundControlY('output-low')}
			{@render boundControlY('output-high')}
		</div>
	</div>

	<div class="kymo-curve-corner" aria-hidden="true"></div>

	<div class="kymo-curve-live" aria-live="polite" aria-atomic="true">{liveText}</div>

	<span id={instructionsId} class="kymo-curve-instructions">{instructionsText}</span>
</div>

<style>
	.kymo-curve-editor {
		display: grid;
		grid-template-columns: minmax(0, 1fr) var(--kymo-curve-y-ruler-size, 36px);
		grid-template-rows:
			auto
			var(--kymo-curve-x-ruler-size, var(--kymo-curve-ruler-size, 18px));
		grid-template-areas:
			'plot y'
			'x corner';
		gap: var(--kymo-curve-gap, 4px);
		inline-size: 100%;
		min-inline-size: 0;
		box-sizing: border-box;
		color: var(--kymo-curve-fg, currentColor);
		font-size: var(--kymo-curve-font-size, 10px);
		line-height: 1;
	}

	.kymo-curve-plot {
		grid-area: plot;
		position: relative;
		min-inline-size: min(100%, var(--kymo-curve-min-size, 96px));
		min-block-size: 0;
		box-sizing: border-box;
		padding: var(--kymo-curve-padding, 4px);
		background: var(--kymo-curve-bg, transparent);
		border: 1px solid var(--kymo-curve-border, rgba(127, 127, 127, 0.35));
		border-radius: var(--kymo-curve-radius, 8px);
		outline: none;
		touch-action: none;
		user-select: none;
	}

	.kymo-curve-plot:focus-visible {
		outline: 2px solid var(--kymo-curve-focus, #7cc4ff);
		outline-offset: 2px;
	}

	.kymo-curve-surface {
		position: relative;
		inline-size: 100%;
		block-size: auto;
		aspect-ratio: var(--kymo-curve-aspect-ratio, 1 / 1);
		min-inline-size: 0;
		min-block-size: 0;
		box-sizing: border-box;
		cursor: default;
	}

	.kymo-curve-svg {
		position: absolute;
		inset: 0;
		display: block;
		inline-size: 100%;
		block-size: 100%;
		overflow: visible;
		pointer-events: none;
	}

	.kymo-curve-grid line {
		stroke: var(--kymo-curve-grid, rgba(127, 127, 127, 0.22));
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
	}

	.kymo-curve-path {
		fill: none;
		stroke: var(--kymo-curve-line, currentColor);
		stroke-width: var(--kymo-curve-line-width, 2px);
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}

	.kymo-curve-crosshair {
		position: absolute;
		inline-size: 9px;
		block-size: 9px;
		transform: translate(-50%, -50%);
		border: 1px solid
			var(--kymo-curve-crosshair, var(--kymo-curve-muted, rgba(127, 127, 127, 0.7)));
		border-radius: 50%;
		pointer-events: none;
		opacity: var(--kymo-curve-crosshair-opacity, 0.45);
	}

	.kymo-curve-crosshair::before,
	.kymo-curve-crosshair::after {
		content: '';
		position: absolute;
		background: var(--kymo-curve-crosshair, var(--kymo-curve-muted, rgba(127, 127, 127, 0.7)));
		pointer-events: none;
	}
	.kymo-curve-crosshair::before {
		left: 50%;
		top: -5px;
		inline-size: 1px;
		block-size: 17px;
		transform: translateX(-50%);
	}
	.kymo-curve-crosshair::after {
		top: 50%;
		left: -5px;
		block-size: 1px;
		inline-size: 17px;
		transform: translateY(-50%);
	}

	.kymo-curve-point {
		position: absolute;
		display: block;
		inline-size: calc(var(--kymo-curve-point-radius, 4px) * 2);
		block-size: calc(var(--kymo-curve-point-radius, 4px) * 2);
		padding: 0;
		margin: 0;
		transform: translate(-50%, -50%);
		border: 0;
		border-radius: 50%;
		background: var(--kymo-curve-point, #f4f6ff);
		color: inherit;
		font: inherit;
		pointer-events: none;
		cursor: default;
		box-sizing: border-box;
	}

	.kymo-curve-point:not([data-fixed='true']) {
		cursor: move;
	}

	.kymo-curve-point[data-fixed='true'] {
		cursor: default;
		background: var(--kymo-curve-muted, rgba(127, 127, 127, 0.7));
	}

	.kymo-curve-point[data-editable-endpoint='true'] {
		cursor: ns-resize;
	}

	.kymo-curve-point[data-active='true'] {
		background: var(--kymo-curve-point-active, #7cc4ff);
	}

	.kymo-curve-point:focus-visible {
		outline: 2px solid var(--kymo-curve-focus, #7cc4ff);
		outline-offset: 3px;
	}

	.kymo-curve-bend {
		position: absolute;
		display: grid;
		place-items: center;
		inline-size: 16px;
		block-size: 16px;
		transform: translate(-50%, -50%);
		pointer-events: none;
		cursor: ns-resize;
		box-sizing: border-box;
	}

	.kymo-curve-bend::after {
		content: '';
		inline-size: calc(var(--kymo-curve-bend-radius, 3px) * 2);
		block-size: calc(var(--kymo-curve-bend-radius, 3px) * 2);
		border-radius: 50%;
		background: var(--kymo-curve-line, currentColor);
		opacity: 0.65;
	}

	.kymo-curve-bend[data-active='true']::after {
		background: var(--kymo-curve-point-active, #7cc4ff);
		opacity: 1;
	}

	.kymo-curve-segment {
		position: absolute;
		inline-size: 12px;
		block-size: 12px;
		transform: translate(-50%, -50%);
		border: 0;
		padding: 0;
		margin: 0;
		background: transparent;
		opacity: 0;
		pointer-events: none;
		box-sizing: border-box;
	}

	.kymo-curve-segment[data-active='true'] {
		opacity: 0.25;
		background: var(--kymo-curve-point-active, #7cc4ff);
		border-radius: 50%;
	}

	.kymo-curve-segment:focus-visible {
		opacity: 1;
		outline: 2px solid var(--kymo-curve-focus, #7cc4ff);
		outline-offset: 2px;
	}

	.kymo-curve-ruler {
		position: relative;
		box-sizing: border-box;
		background: var(--kymo-curve-surface, rgba(127, 127, 127, 0.12));
		color: var(--kymo-curve-muted, rgba(127, 127, 127, 0.7));
		font-size: var(--kymo-curve-font-size, 10px);
	}

	.kymo-curve-ruler-x {
		grid-area: x;
		block-size: var(--kymo-curve-x-ruler-size, var(--kymo-curve-ruler-size, 18px));
		padding-inline: calc(var(--kymo-curve-padding, 4px) + 1px);
		border-radius: var(--kymo-curve-radius, 8px);
	}

	.kymo-curve-ruler-y {
		grid-area: y;
		inline-size: var(--kymo-curve-y-ruler-size, 36px);
		padding-block: calc(var(--kymo-curve-padding, 4px) + 1px);
		border-radius: var(--kymo-curve-radius, 8px);
	}

	.kymo-curve-ruler-track {
		position: relative;
		inline-size: 100%;
		block-size: 100%;
		min-inline-size: 0;
		min-block-size: 0;
	}

	.kymo-curve-tick {
		position: absolute;
		background: var(--kymo-curve-border, rgba(127, 127, 127, 0.35));
		pointer-events: none;
	}

	.kymo-curve-ruler-x .kymo-curve-tick {
		top: 0;
		inline-size: 1px;
		block-size: 4px;
		transform: translateX(-50%);
	}

	.kymo-curve-ruler-y .kymo-curve-tick {
		left: 0;
		block-size: 1px;
		inline-size: 4px;
		transform: translateY(-50%);
	}

	.kymo-curve-bound {
		position: absolute;
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		font-size: var(--kymo-curve-font-size, 10px);
		color: var(--kymo-curve-fg, currentColor);
	}

	.kymo-curve-editor[data-editable-bounds='false'] .kymo-curve-bound {
		pointer-events: none;
	}

	.kymo-curve-editor[data-editable-bounds='true'] .kymo-curve-bound,
	.kymo-curve-editor[data-editable-bounds='true'] .kymo-curve-bound-input {
		cursor: ns-resize;
	}

	.kymo-curve-ruler-x .kymo-curve-bound {
		top: 0;
		bottom: 0;
		inline-size: max(
			var(--kymo-curve-x-ruler-size, var(--kymo-curve-ruler-size, 18px)),
			var(--kymo-curve-bound-hit, 24px)
		);
		block-size: 100%;
	}

	.kymo-curve-ruler-x .kymo-curve-bound[data-bound='input-low'] {
		left: 0;
	}

	.kymo-curve-ruler-x .kymo-curve-bound[data-bound='input-high'] {
		right: 0;
	}

	.kymo-curve-ruler-y .kymo-curve-bound {
		left: 0;
		right: 0;
		block-size: max(
			var(--kymo-curve-x-ruler-size, var(--kymo-curve-ruler-size, 18px)),
			var(--kymo-curve-bound-hit, 24px)
		);
	}

	.kymo-curve-ruler-y .kymo-curve-bound[data-bound='output-low'] {
		bottom: 0;
	}

	.kymo-curve-ruler-y .kymo-curve-bound[data-bound='output-high'] {
		top: 0;
	}

	.kymo-curve-bound-label {
		display: block;
		padding: 0 2px;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.kymo-curve-bound-input {
		inline-size: 100%;
		block-size: 100%;
		min-inline-size: 0;
		padding: 0 2px;
		margin: 0;
		border: 0;
		border-radius: 4px;
		background: transparent;
		color: inherit;
		font: inherit;
		font-variant-numeric: tabular-nums;
		text-align: center;
		box-sizing: border-box;
		outline: none;
	}

	.kymo-curve-bound-input:focus-visible {
		outline: 2px solid var(--kymo-curve-focus, #7cc4ff);
		outline-offset: -2px;
	}

	.kymo-curve-corner {
		grid-area: corner;
	}

	.kymo-curve-live,
	.kymo-curve-instructions {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	.kymo-curve-editor[data-disabled='true'] {
		opacity: 0.6;
	}

	.kymo-curve-editor[data-disabled='true'] .kymo-curve-point,
	.kymo-curve-editor[data-disabled='true'] .kymo-curve-bend,
	.kymo-curve-editor[data-disabled='true'] .kymo-curve-surface,
	.kymo-curve-editor[data-disabled='true'] .kymo-curve-bound,
	.kymo-curve-editor[data-disabled='true'] .kymo-curve-bound-input {
		cursor: default;
	}
</style>
