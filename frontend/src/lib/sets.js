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

// Request body for POST /workouts. Incomplete rows are left out.
export function toWorkoutPayload(exercise, bodyweight, sets) {
    const complete = sets.filter(isComplete);
    return {
        exercise,
        bodyweight: Number(bodyweight) > 0 ? Number(bodyweight) : DEFAULT_BODYWEIGHT,
        sets: complete.map((s) => ({
            weight: Number(s.weight),
            reps: Math.trunc(Number(s.reps)),
            rir: Number(s.rir),
        })),
    };
}
