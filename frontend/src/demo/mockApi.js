/**
 * A stand-in for the SmartLift API that answers from demoData.json
 * (see scripts/make_demo_data.py). Used by the tests and by the
 * screenshot/demo recorder, so neither needs the backend running.
 *
 * `data` is passed in rather than imported so this file also runs in Node
 * (the recorder) without JSON import attributes.
 */

// Same as MUSCLE_RECOVERY_BASE and estimate_recovery_time in backend/app/ml/predictor.py.
const RECOVERY_BASE_HOURS = { bench_press: 36, squat: 48, deadlift: 48 };

function setIntensity(rir) {
    return (5 - Math.max(0, Math.min(rir, 5))) / 5;
}

export function estimateRecovery(exercise, rirs) {
    let intensity = 0;
    for (const rir of rirs) intensity += setIntensity(rir);
    const hours = Math.max(24, Math.min(72, (RECOVERY_BASE_HOURS[exercise] ?? 40) + intensity * 4));

    const days = Math.floor(hours / 24);
    const rest = Math.floor(hours % 24);
    const dayText = `${days} day${days > 1 ? 's' : ''}`;
    const readable = rest > 0 ? `${dayText} ${rest} hours` : dayText;
    return { recovery_hours: Math.round(hours * 10) / 10, recovery_estimate: readable };
}

/**
 * Answer one request. Returns { status, body }.
 * `path` is the URL path with its query string, e.g. "/volume-score?exercise=squat".
 */
export function handleApiRequest(data, method, path, body) {
    const url = new URL(path, 'http://api.local');
    const parts = url.pathname.split('/').filter(Boolean);
    const route = parts[0];
    const exerciseParam = parts[1] ?? url.searchParams.get('exercise') ?? 'bench_press';
    const exercise = data.exercises[exerciseParam];

    if (method === 'POST' && route === 'workouts') {
        const workout = typeof body === 'string' ? JSON.parse(body) : body;
        return {
            status: 200,
            body: {
                id: 1000,
                exercise: workout.exercise,
                bodyweight: workout.bodyweight,
                sets: workout.sets.map((s, i) => ({ set_number: i + 1, ...s, rir: Math.max(s.rir, 0) })),
                recovery: estimateRecovery(workout.exercise, workout.sets.map((s) => s.rir)),
                created_at: '2026-10-09T18:00:00+00:00',
            },
        };
    }

    if (method !== 'GET' || !exercise) {
        return { status: 404, body: { detail: 'Not Found' } };
    }

    switch (route) {
        case 'progress':
            return { status: 200, body: exercise.progress };
        case 'volume-score':
            return { status: 200, body: exercise.volume };
        case 'predicted-vs-actual':
            return { status: 200, body: exercise.predictedVsActual };
        case 'recommendation':
            return { status: 200, body: exercise.recommendation };
        case 'alerts':
            return { status: 200, body: exercise.alerts };
        default:
            return { status: 404, body: { detail: 'Not Found' } };
    }
}
