import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useExerciseData } from '../useExerciseData';

// A promise per call that the test settles by hand, in any order.
function deferredLoader() {
    const pending = [];
    const load = vi.fn(
        (exercise) =>
            new Promise((resolve, reject) => {
                pending.push({ exercise, resolve, reject });
            }),
    );
    const latest = (exercise) => pending.filter((p) => p.exercise === exercise).at(-1);
    return { load, pending, latest };
}

const renderLoader = (load, exercise) =>
    renderHook(({ ex }) => useExerciseData(ex, load), { initialProps: { ex: exercise }, wrapper: StrictMode });

describe('useExerciseData', () => {
    it('ignores a slow response for a lift that is no longer selected', async () => {
        const { load, latest } = deferredLoader();
        const { result, rerender } = renderLoader(load, 'bench_press');
        expect(result.current.loading).toBe(true);

        rerender({ ex: 'squat' });
        await act(async () => latest('squat').resolve('squat data'));
        expect(result.current).toMatchObject({ data: 'squat data', loading: false });

        // The bench request finishes last; it must not overwrite squat.
        await act(async () => latest('bench_press').resolve('bench data'));
        expect(result.current).toMatchObject({ data: 'squat data', loading: false });
    });

    it('reports an error, then loads again on reload', async () => {
        const { load, latest } = deferredLoader();
        const { result } = renderLoader(load, 'deadlift');

        await act(async () => latest('deadlift').reject(new Error('down')));
        expect(result.current.error).toEqual(new Error('down'));
        expect(result.current.loading).toBe(false);

        const calls = load.mock.calls.length;
        act(() => result.current.reload());
        expect(result.current.loading).toBe(true);
        expect(load.mock.calls.length).toBeGreaterThan(calls);

        await act(async () => latest('deadlift').resolve('fresh'));
        await waitFor(() => expect(result.current).toMatchObject({ data: 'fresh', error: null, loading: false }));
    });
});
