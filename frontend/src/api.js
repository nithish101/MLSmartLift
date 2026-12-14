const API_BASE = `http://${window.location.hostname}:8000`;
const TIMEOUT_MS = 10_000;

/**
 * A failed request. `status` is the HTTP status, or 0 when the server
 * couldn't be reached or didn't answer in time.
 */
export class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
    }

    // The server understood the request and refused it (e.g. 422 validation).
    get isRejected() {
        return this.status >= 400 && this.status < 500;
    }
}

async function fetchJSON(url, { body, method = 'GET' } = {}) {
    let res;
    try {
        res = await fetch(`${API_BASE}${url}`, {
            method,
            // Only send a JSON content type with a body: on a GET it would force a CORS preflight.
            ...(body !== undefined && {
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            }),
            signal: AbortSignal.timeout?.(TIMEOUT_MS),
        });
    } catch (err) {
        throw new ApiError(0, `Request failed: ${err.message}`);
    }
    if (!res.ok) throw new ApiError(res.status, `API error: ${res.status}`);
    return res.json();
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
