import { useEffect, useState } from 'react';
import { DEFAULT_EXERCISE, EXERCISES } from '../exercises';
import { readSession, writeSession } from '../lib/session';

const STORAGE_KEY = 'smartlift-exercise';

function readStoredExercise() {
    const stored = readSession(STORAGE_KEY);
    return EXERCISES.some((exercise) => exercise.id === stored) ? stored : DEFAULT_EXERCISE;
}

/**
 * The lift selected across the app, kept for the life of the tab alongside
 * the workout draft, so a reload can't bring back deadlift sets with bench
 * selected.
 */
export function useSelectedExercise() {
    const [exercise, setExercise] = useState(readStoredExercise);
    useEffect(() => writeSession(STORAGE_KEY, exercise), [exercise]);
    return [exercise, setExercise];
}
