import { describe, expect, it } from 'vitest';
import demoData from '../demoData.json';
import { estimateRecovery, handleApiRequest } from '../mockApi';

const post = (body) => handleApiRequest(demoData, 'POST', '/workouts', JSON.stringify(body));
const valid = { exercise: 'squat', bodyweight: 180, sets: [{ weight: 225, reps: 5, rir: 2 }] };

describe('mock API', () => {
    // demoData.recoveryCases come from the backend's estimate_recovery_time
    // (backend/scripts/make_demo_data.py), so this fails if the copy drifts.
    it.each(demoData.recoveryCases.map((c) => [c.exercise, c.rirs.join(','), c]))(
        'estimates recovery like the backend: %s [%s]',
        (_, __, { exercise, rirs, expected }) => {
            expect(estimateRecovery(exercise, rirs)).toEqual(expected);
        },
    );

    it('accepts a valid workout', () => {
        const { status, body } = post(valid);
        expect(status).toBe(200);
        expect(body.recovery).toEqual(estimateRecovery('squat', [2]));
    });

    it.each([
        ['an unknown exercise', { ...valid, exercise: 'curl' }],
        ['a bodyweight out of range', { ...valid, bodyweight: 40 }],
        ['no sets', { ...valid, sets: [] }],
        ['too many sets', { ...valid, sets: Array(21).fill(valid.sets[0]) }],
        ['reps out of range', { ...valid, sets: [{ weight: 225, reps: 31, rir: 2 }] }],
        ['fractional reps', { ...valid, sets: [{ weight: 225, reps: 5.5, rir: 2 }] }],
        ['zero weight', { ...valid, sets: [{ weight: 0, reps: 5, rir: 2 }] }],
        ['RIR out of range', { ...valid, sets: [{ weight: 225, reps: 5, rir: 5 }] }],
    ])('rejects %s with 422, as FastAPI does', (_, body) => {
        const res = post(body);
        expect(res.status).toBe(422);
        expect(res.body.detail.length).toBeGreaterThan(0);
    });

    it('returns 422 for an exercise outside the enum on GET', () => {
        expect(handleApiRequest(demoData, 'GET', '/progress/curl').status).toBe(422);
        expect(handleApiRequest(demoData, 'GET', '/volume-score?exercise=curl').status).toBe(422);
    });

    it('serves each read endpoint for each lift', () => {
        for (const lift of Object.keys(demoData.exercises)) {
            for (const path of [`/progress/${lift}`, `/volume-score?exercise=${lift}`, `/recommendation/${lift}`]) {
                expect(handleApiRequest(demoData, 'GET', path).status).toBe(200);
            }
        }
    });
});
