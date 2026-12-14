import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '../api';

const jsonResponse = (status, body) =>
    Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

// A fetch that never answers until its signal aborts, like a hung server.
const hangingFetch = (_url, { signal }) =>
    new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));

async function failure(promise) {
    try {
        await promise;
    } catch (err) {
        return err;
    }
    throw new Error('expected the request to fail');
}

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('api', () => {
    it('returns the JSON body', async () => {
        vi.stubGlobal('fetch', vi.fn(() => jsonResponse(200, [{ date: '2026-10-01' }])));
        await expect(api.getProgress('squat')).resolves.toEqual([{ date: '2026-10-01' }]);
    });

    it('marks a 4xx as rejected', async () => {
        vi.stubGlobal('fetch', vi.fn(() => jsonResponse(422, { detail: [] })));
        const err = await failure(api.createWorkout({}));
        expect(err).toBeInstanceOf(ApiError);
        expect(err).toMatchObject({ status: 422, isRejected: true, isServerError: false, timedOut: false });
    });

    it('marks a 5xx as a server error', async () => {
        vi.stubGlobal('fetch', vi.fn(() => jsonResponse(503, { detail: 'down' })));
        const err = await failure(api.createWorkout({}));
        expect(err).toMatchObject({ status: 503, isRejected: false, isServerError: true, timedOut: false });
    });

    it('marks an error page that is not JSON as a server error', async () => {
        vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('<html>Bad gateway</html>', { status: 502 }))));
        const err = await failure(api.getProgress('squat'));
        expect(err).toMatchObject({ status: 502, isServerError: true, answerLost: false });
    });

    it('marks a 2xx whose body is not JSON as an answer lost, not a server error', async () => {
        vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('<html>Sign in to Wi-Fi</html>', { status: 200 }))));
        const err = await failure(api.createWorkout({}));
        expect(err).toBeInstanceOf(ApiError);
        expect(err).toMatchObject({ status: 200, answerLost: true, isServerError: false, timedOut: false });
    });

    it('reports a network failure as status 0', async () => {
        vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
        const err = await failure(api.getProgress('squat'));
        expect(err).toMatchObject({ status: 0, isRejected: false, isServerError: false, timedOut: false });
    });

    it('times out a request that never answers', async () => {
        vi.useFakeTimers();
        // The platform's AbortSignal.timeout runs on real timers; fake it on the test clock.
        vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
            const controller = new AbortController();
            setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), ms);
            return controller.signal;
        });
        vi.stubGlobal('fetch', vi.fn(hangingFetch));
        const pending = failure(api.createWorkout({}));
        await vi.advanceTimersByTimeAsync(10_000);
        expect(await pending).toMatchObject({ status: 0, timedOut: true });
    });

    it('times out a body that stops arriving after the status line', async () => {
        vi.useFakeTimers();
        vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
            const controller = new AbortController();
            setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), ms);
            return controller.signal;
        });
        const stalledBody = (_url, { signal }) =>
            Promise.resolve({
                ok: true,
                status: 201,
                json: () => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason))),
            });
        vi.stubGlobal('fetch', vi.fn(stalledBody));
        const pending = failure(api.createWorkout({}));
        await vi.advanceTimersByTimeAsync(10_000);
        expect(await pending).toMatchObject({ status: 201, timedOut: true });
    });

    it('still times out where AbortSignal.timeout is missing and the abort reason is dropped', async () => {
        vi.useFakeTimers();
        const original = AbortSignal.timeout;
        AbortSignal.timeout = undefined;
        try {
            // Older browsers reject with a plain AbortError and no reason.
            const oldBrowserFetch = (_url, { signal }) =>
                new Promise((_, reject) =>
                    signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError'))),
                );
            vi.stubGlobal('fetch', vi.fn(oldBrowserFetch));
            const pending = failure(api.getProgress('squat'));
            await vi.advanceTimersByTimeAsync(10_000);
            expect(await pending).toMatchObject({ status: 0, timedOut: true });
        } finally {
            AbortSignal.timeout = original;
        }
    });

    it('still times out where AbortSignal.timeout is missing', async () => {
        vi.useFakeTimers();
        const original = AbortSignal.timeout;
        AbortSignal.timeout = undefined;
        try {
            vi.stubGlobal('fetch', vi.fn(hangingFetch));
            const pending = failure(api.getProgress('squat'));
            await vi.advanceTimersByTimeAsync(10_000);
            expect(await pending).toMatchObject({ status: 0, timedOut: true });
        } finally {
            AbortSignal.timeout = original;
        }
    });
});
