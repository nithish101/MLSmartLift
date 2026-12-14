import { useCallback, useEffect, useState } from 'react';

/**
 * Loads data for the selected exercise. `load` must be a stable function
 * (define it at module scope) that returns a promise.
 *
 * Loading is derived from whether the stored result belongs to the current
 * exercise and attempt, so the effect never sets state synchronously.
 * `reload()` fetches again, for the retry button on the error state.
 */
export function useExerciseData(exercise, load) {
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState({ exercise: null, attempt: -1, data: null, error: null });

    useEffect(() => {
        let cancelled = false;
        load(exercise).then(
            (data) => {
                if (!cancelled) setResult({ exercise, attempt, data, error: null });
            },
            (error) => {
                if (!cancelled) setResult({ exercise, attempt, data: null, error });
            },
        );
        return () => {
            cancelled = true;
        };
    }, [exercise, load, attempt]);

    const reload = useCallback(() => setAttempt((n) => n + 1), []);
    const loading = result.exercise !== exercise || result.attempt !== attempt;

    return { data: result.data, error: result.error, loading, reload };
}
