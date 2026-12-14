// Bounds the API accepts for POST /workouts, from SetLog and WorkoutCreate in
// backend/app/schemas.py. A test compares this with the limits the demo data
// script reads from those schemas, so the two can't drift apart unnoticed.
// src/demo/mockApi.js enforces the same bounds.
export const LIMITS = {
    weight: { min: 0, max: 1500 }, // exclusive minimum: weight must be > 0
    reps: { min: 1, max: 30 },
    rir: { min: -1, max: 4 },
    bodyweight: { min: 50, max: 700 },
    maxSets: 20,
};
