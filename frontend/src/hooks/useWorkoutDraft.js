import { useCallback, useEffect, useState } from 'react';
import { LIMITS } from '../lib/limits';
import { readSession, writeSession } from '../lib/session';
import { DEFAULT_BODYWEIGHT, RIR_OPTIONS, emptySet, emptySets } from '../lib/sets';

// Bump the version when the draft's shape changes, so an old tab's draft is
// dropped rather than read into the new code.
const STORAGE_KEY = 'smartlift-workout-draft-v1';
const RIR_VALUES = new Set(RIR_OPTIONS.map((option) => option.value));

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// A field as the inputs hold it: blank, typed text, or a number.
function cleanField(value) {
    if (value === undefined || value === null || value === '') return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    return null;
}

function cleanSet(set) {
    if (!isPlainObject(set)) return null;
    const weight = cleanField(set.weight);
    const reps = cleanField(set.reps);
    if (weight === null || reps === null) return null;
    const rir = RIR_VALUES.has(set.rir) ? set.rir : emptySet().rir;
    return { weight, reps, rir };
}

/**
 * The stored draft, or null if there is none or any part of it isn't what
 * this version writes. Validation and the payload then only see good shapes.
 */
export function readStoredDraft() {
    const stored = readSession(STORAGE_KEY);
    if (!isPlainObject(stored) || !Array.isArray(stored.sets)) return null;
    if (stored.sets.length === 0 || stored.sets.length > LIMITS.maxSets) return null;
    const sets = stored.sets.map(cleanSet);
    const bodyweight = cleanField(stored.bodyweight);
    if (sets.includes(null) || bodyweight === null) return null;
    return { bodyweight, sets };
}

/**
 * The workout being entered: bodyweight and sets. App holds it so the sets
 * survive a trip to the AI Coach and back between sets, and it is kept for
 * the life of the browser tab, so a reload (for example to fetch a chart
 * after a dropped connection) doesn't lose the sets.
 */
export function useWorkoutDraft() {
    const [initial] = useState(readStoredDraft);
    const [bodyweight, setBodyweight] = useState(initial?.bodyweight ?? DEFAULT_BODYWEIGHT);
    const [sets, setSets] = useState(() => initial?.sets ?? emptySets());

    useEffect(() => writeSession(STORAGE_KEY, { bodyweight, sets }), [bodyweight, sets]);

    // Bodyweight carries over to the next workout; the sets start fresh.
    const clearSets = useCallback(() => setSets(emptySets()), []);
    return { bodyweight, setBodyweight, sets, setSets, clearSets };
}
