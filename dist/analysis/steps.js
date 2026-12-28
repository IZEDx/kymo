/** Drive a progress-yielding generator to completion synchronously, discarding progress reports. */
export function drainSteps(steps) {
    let next = steps.next();
    while (!next.done)
        next = steps.next();
    return next.value;
}
/** Drive a progress-yielding generator to completion synchronously. */
export function runStepsSync(steps) {
    return drainSteps(steps);
}
/**
 * Map a stage's `0..1` progress values into a `from..to` sub-range of the parent stage.
 * The inner generator is driven to completion and its return value is passed through unchanged.
 */
export function* mapProgress(steps, from, to) {
    let next = steps.next();
    while (!next.done) {
        yield from + (to - from) * next.value;
        next = steps.next();
    }
    return next.value;
}
/** Wrap one stage's progress steps into pipeline events, emitting `0` at entry and `1` at completion. */
export function* reportStage(stage, steps) {
    let next = steps.next();
    yield { stage, progress: 0 };
    while (!next.done) {
        yield { stage, progress: next.value };
        next = steps.next();
    }
    yield { stage, progress: 1 };
    return next.value;
}
