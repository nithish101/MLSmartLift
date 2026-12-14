// Bounds the API accepts for POST /workouts. Keep in step with SetLog and
// WorkoutCreate in backend/app/schemas.py; src/demo/mockApi.js enforces the
// same bounds so the tests fail if the form lets a bad value through.
export const LIMITS = {
    weight: { min: 0, max: 1500 }, // exclusive minimum: weight must be > 0
    reps: { min: 1, max: 30 },
    rir: { min: -1, max: 4 },
    bodyweight: { min: 50, max: 700 },
    maxSets: 20,
};
