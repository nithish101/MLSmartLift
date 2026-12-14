import { LIMITS } from './limits';

export const RIR_OPTIONS = [
    { value: '-1', label: 'Failure' },
    { value: '0', label: '0' },
    { value: '1', label: '1' },
    { value: '2', label: '2' },
    { value: '3', label: '3' },
    { value: '4', label: '4' },
];

export const DEFAULT_SET_COUNT = 4;
export const DEFAULT_BODYWEIGHT = 180;

export function emptySet() {
    return { weight: '', reps: '', rir: '2' };
}

export function emptySets() {
    return Array.from({ length: DEFAULT_SET_COUNT }, emptySet);
}

// A new set starts from the previous one's weight and RIR, since working sets
// are usually done at the same load.
export function nextSet(sets) {
    const last = sets[sets.length - 1];
    if (!last) return emptySet();
    return { weight: last.weight, reps: '', rir: last.rir };
}

export function isComplete(set) {
    return Number(set.weight) > 0 && Number(set.reps) > 0;
}

// Total weight moved: sum of weight × reps over the complete sets.
export function sessionVolume(sets) {
    let total = 0;
    for (const set of sets) {
        if (isComplete(set)) total += Number(set.weight) * Number(set.reps);
    }
    return total;
}

const isBlank = (value) => value === '' || value === null || value === undefined;

const inRange = (value, { min, max }) => Number(value) >= min && Number(value) <= max;

/**
 * What's wrong with the form, field by field, using the API's bounds.
 * Rows without both weight and reps are skipped, as in toWorkoutPayload.
 * Returns { bodyweight?, sets: [{ weight?, reps? }], form?, hasErrors }.
 */
export function workoutErrors(bodyweight, sets) {
    const errors = { sets: sets.map(() => ({})) };

    if (isBlank(bodyweight)) errors.bodyweight = 'Enter your bodyweight';
    else if (!inRange(bodyweight, LIMITS.bodyweight)) {
        errors.bodyweight = `Bodyweight must be ${LIMITS.bodyweight.min} to ${LIMITS.bodyweight.max} lbs`;
    }

    sets.forEach((set, i) => {
        if (!isComplete(set)) return;
        if (Number(set.weight) > LIMITS.weight.max) errors.sets[i].weight = `Max ${LIMITS.weight.max}`;
        if (!inRange(set.reps, LIMITS.reps)) errors.sets[i].reps = `${LIMITS.reps.min} to ${LIMITS.reps.max}`;
    });

    if (!sets.some(isComplete)) errors.form = 'Enter weight and reps for at least one set';
    else if (sets.filter(isComplete).length > LIMITS.maxSets) errors.form = `A workout can have at most ${LIMITS.maxSets} sets`;

    errors.hasErrors = Boolean(
        errors.bodyweight || errors.form || errors.sets.some((row) => row.weight || row.reps),
    );
    return errors;
}

// Request body for POST /workouts. Incomplete rows are left out.
// Check workoutErrors() first; this doesn't validate.
export function toWorkoutPayload(exercise, bodyweight, sets) {
    const complete = sets.filter(isComplete);
    return {
        exercise,
        bodyweight: Number(bodyweight),
        sets: complete.map((s) => ({
            weight: Number(s.weight),
            reps: Math.trunc(Number(s.reps)),
            rir: Number(s.rir),
        })),
    };
}
