import { LIMITS } from './limits';

// One option per RIR value the API accepts. -1 means the set was taken to
// failure; the field is narrow on a phone, so it reads "Fail".
export const RIR_OPTIONS = Array.from({ length: LIMITS.rir.max - LIMITS.rir.min + 1 }, (_, i) => {
    const value = String(LIMITS.rir.min + i);
    return { value, label: value === '-1' ? 'Fail' : value };
});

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

// A row the user has typed in. Rows with neither weight nor reps are left out
// of the workout; any other row is sent, so it has to be valid.
export function isTouched(set) {
    return !isBlank(set.weight) || !isBlank(set.reps);
}

function weightError(weight) {
    if (isBlank(weight)) return 'Required';
    // NaN would slip past both range checks below.
    if (!Number.isFinite(Number(weight))) return 'Enter a number';
    if (Number(weight) <= LIMITS.weight.min) return 'Above 0';
    if (Number(weight) > LIMITS.weight.max) return `Max ${LIMITS.weight.max}`;
    return undefined;
}

function repsError(reps) {
    if (isBlank(reps)) return 'Required';
    if (!Number.isInteger(Number(reps)) || !inRange(reps, LIMITS.reps)) {
        return `${LIMITS.reps.min} to ${LIMITS.reps.max}`;
    }
    return undefined;
}

/**
 * What's wrong with the form, field by field, using the API's bounds.
 * Rows the user hasn't typed in are skipped, as in toWorkoutPayload.
 * With { missing: false } only values that are present but out of range
 * are reported, for showing while the user is still typing.
 * Returns { bodyweight?, sets: [{ weight?, reps? }], form?, hasErrors }.
 */
export function workoutErrors(bodyweight, sets, { missing = true } = {}) {
    const errors = { sets: sets.map(() => ({})) };
    const keep = (message) => (message && (missing || message !== 'Required') ? message : undefined);

    if (isBlank(bodyweight)) {
        if (missing) errors.bodyweight = 'Enter your bodyweight';
    } else if (!inRange(bodyweight, LIMITS.bodyweight)) {
        errors.bodyweight = `Bodyweight must be ${LIMITS.bodyweight.min} to ${LIMITS.bodyweight.max} lbs`;
    }

    sets.forEach((set, i) => {
        if (!isTouched(set)) return;
        const weight = keep(weightError(set.weight));
        const reps = keep(repsError(set.reps));
        if (weight) errors.sets[i].weight = weight;
        if (reps) errors.sets[i].reps = reps;
    });

    const touched = sets.filter(isTouched).length;
    if (missing && touched === 0) errors.form = 'Enter weight and reps for at least one set';
    else if (touched > LIMITS.maxSets) errors.form = `A workout can have at most ${LIMITS.maxSets} sets`;

    errors.hasErrors = Boolean(
        errors.bodyweight || errors.form || errors.sets.some((row) => row.weight || row.reps),
    );
    return errors;
}

// Request body for POST /workouts. Rows the user hasn't typed in are left out.
// Check workoutErrors() first; this doesn't validate.
export function toWorkoutPayload(exercise, bodyweight, sets) {
    return {
        exercise,
        bodyweight: Number(bodyweight),
        sets: sets.filter(isTouched).map((s) => ({
            weight: Number(s.weight),
            reps: Number(s.reps),
            rir: Number(s.rir),
        })),
    };
}
