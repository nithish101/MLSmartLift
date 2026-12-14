const API_BASE = `http://${window.location.hostname}:8000`;
const TIMEOUT_MS = 10_000;

/**
 * A failed request. `status` is the HTTP status, or 0 when the server
 * couldn't be reached or didn't answer in time (`timedOut`).
 */
export class ApiError extends Error {
    constructor(status, message, { timedOut = false } = {}) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.timedOut = timedOut;
    }

    // The server understood the request and refused it (e.g. 422 validation).
    get isRejected() {
        return this.status >= 400 && this.status < 500;
    }

    // The server was reached but failed (5xx), or answered with something
    // that isn't the API's JSON.
    get isServerError() {
        return this.status >= 500 || (this.status > 0 && this.status < 400);
    }
}

// AbortSignal.timeout isn't in every browser the app might meet, so fall
// back to an AbortController and a timer. Returns the signal and a cleanup.
function timeoutSignal(ms) {
    if (typeof AbortSignal.timeout === 'function') return { signal: AbortSignal.timeout(ms), clear: () => {} };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), ms);
    return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

async function fetchJSON(url, { body, method = 'GET' } = {}) {
    const { signal, clear } = timeoutSignal(TIMEOUT_MS);
    try {
        let res;
        try {
            res = await fetch(`${API_BASE}${url}`, {
                method,
                // Only send a JSON content type with a body: on a GET it would force a CORS preflight.
                ...(body !== undefined && {
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                }),
                signal,
            });
        } catch (err) {
            const timedOut = err?.name === 'TimeoutError' || signal.reason?.name === 'TimeoutError';
            throw new ApiError(0, timedOut ? 'Request timed out' : `Request failed: ${err.message}`, { timedOut });
        }
        if (!res.ok) throw new ApiError(res.status, `API error: ${res.status}`);
        try {
            return await res.json();
        } catch {
            // A captive portal or proxy page instead of the API's JSON.
            throw new ApiError(res.status, 'The response was not JSON');
        }
    } finally {
        clear();
    }
}

export const api = {
    // Workouts
    getWorkouts: (exercise) => fetchJSON(exercise ? `/workouts?exercise=${exercise}` : '/workouts'),

    createWorkout: (data) => fetchJSON('/workouts', { method: 'POST', body: data }),

    // AI Recommendation
    getRecommendation: (exercise, bodyweight = 180) =>
        fetchJSON(`/recommendation/${exercise}?bodyweight=${bodyweight}`),

    // Progress
    getProgress: (exercise) => fetchJSON(`/progress/${exercise}`),

    // Volume
    getVolumeScore: (exercise) => fetchJSON(`/volume-score?exercise=${exercise}`),

    // Predicted vs Actual
    getPredictedVsActual: (exercise) => fetchJSON(`/predicted-vs-actual/${exercise}`),

    // Alerts
    getAlerts: (exercise) => fetchJSON(`/alerts/${exercise}`),
};
