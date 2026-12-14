import { useCallback, useState } from 'react';
import { DEFAULT_BODYWEIGHT, emptySets } from '../lib/sets';

/**
 * The workout being entered: bodyweight and sets. App holds it so the sets
 * survive a trip to the AI Coach and back between sets.
 */
export function useWorkoutDraft() {
    const [bodyweight, setBodyweight] = useState(DEFAULT_BODYWEIGHT);
    const [sets, setSets] = useState(emptySets);
    // Bodyweight carries over to the next workout; the sets start fresh.
    const clearSets = useCallback(() => setSets(emptySets()), []);
    return { bodyweight, setBodyweight, sets, setSets, clearSets };
}
