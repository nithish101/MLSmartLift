import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_BODYWEIGHT, emptySets } from '../lib/sets';

const STORAGE_KEY = 'smartlift-workout-draft';

// The draft is kept for the life of the browser tab, so a reload (for
// example to fetch a chart after a dropped connection) doesn't lose the sets.
function readStored() {
    try {
        const stored = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY));
        if (stored && Array.isArray(stored.sets) && stored.sets.length > 0) return stored;
    } catch {
        // Unreadable or blocked storage: start fresh.
    }
    return null;
}

/**
 * The workout being entered: bodyweight and sets. App holds it so the sets
 * survive a trip to the AI Coach and back between sets.
 */
export function useWorkoutDraft() {
    const [initial] = useState(readStored);
    const [bodyweight, setBodyweight] = useState(initial?.bodyweight ?? DEFAULT_BODYWEIGHT);
    const [sets, setSets] = useState(() => initial?.sets ?? emptySets());

    useEffect(() => {
        try {
            window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ bodyweight, sets }));
        } catch {
            // Private mode or a full quota: the draft just won't survive a reload.
        }
    }, [bodyweight, sets]);

    // Bodyweight carries over to the next workout; the sets start fresh.
    const clearSets = useCallback(() => setSets(emptySets()), []);
    return { bodyweight, setBodyweight, sets, setSets, clearSets };
}
