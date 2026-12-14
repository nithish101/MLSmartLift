/**
 * A stand-in for the SmartLift API that answers from demoData.json
 * (see scripts/make_demo_data.py). Used by the tests and by the
 * screenshot/demo recorder, so neither needs the backend running.
 *
 * `data` is passed in rather than imported so this file also runs in Node
 * (the recorder) without JSON import attributes.
 */

import { EXERCISES } from '../exercises.js';
import { LIMITS } from '../lib/limits.js';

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

const within = (value, { min, max }) => typeof value === 'number' && value >= min && value <= max;
const isExercise = (id) => EXERCISES.some((e) => e.id === id);

// Mirrors the pydantic checks on WorkoutCreate and SetLog: returns the
// FastAPI-style 422 `detail` list, empty when the body is valid.
export function validateWorkout(workout) {
    const detail = [];
    const fail = (loc, msg) => detail.push({ loc: ['body', ...loc], msg, type: 'value_error' });

    if (!isExercise(workout?.exercise)) fail(['exercise'], 'Input should be a known exercise');
    if (!within(workout?.bodyweight, LIMITS.bodyweight)) fail(['bodyweight'], 'Out of range');
    const sets = Array.isArray(workout?.sets) ? workout.sets : [];
    if (sets.length < 1 || sets.length > LIMITS.maxSets) fail(['sets'], 'Wrong number of sets');
    sets.forEach((set, i) => {
        if (!(set.weight > LIMITS.weight.min && set.weight <= LIMITS.weight.max)) fail(['sets', i, 'weight'], 'Out of range');
        if (!Number.isInteger(set.reps) || !within(set.reps, LIMITS.reps)) fail(['sets', i, 'reps'], 'Out of range');
        if (!Number.isInteger(set.rir) || !within(set.rir, LIMITS.rir)) fail(['sets', i, 'rir'], 'Out of range');
    });
    return detail;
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

    if (method === 'POST' && route === 'workouts') {
        const workout = typeof body === 'string' ? JSON.parse(body) : body;
        const detail = validateWorkout(workout);
        if (detail.length) return { status: 422, body: { detail } };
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

    if (method !== 'GET') return { status: 405, body: { detail: 'Method Not Allowed' } };
    // FastAPI rejects a value outside the Exercise enum with 422, not 404.
    if (!isExercise(exerciseParam)) {
        return { status: 422, body: { detail: [{ loc: ['path', 'exercise'], msg: 'Input should be a known exercise' }] } };
    }
    const exercise = data.exercises[exerciseParam];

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
