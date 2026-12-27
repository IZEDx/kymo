declare module './reactions.js' {
    interface SignalParamsMap {
        /** Test-only custom signal params with all fields optional. */
        testOptional: {
            gain?: number;
        };
        /** Test-only custom signal params with a required field. */
        testRequired: {
            gain: number;
        };
    }
}
export {};
