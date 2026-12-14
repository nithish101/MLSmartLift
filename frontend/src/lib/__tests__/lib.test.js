import { describe, expect, it } from 'vitest';
import { confidenceColor, predictionAccuracy } from '../accuracy';
import { formatLbs, formatShortDate, formatWeek } from '../format';
import demoData from '../../demo/demoData.json';
import { summarizeProgress } from '../progress';
import {
    DEFAULT_BODYWEIGHT,
    DEFAULT_SET_COUNT,
    emptySets,
    isComplete,
    nextSet,
    sessionVolume,
    toWorkoutPayload,
    workoutErrors,
} from '../sets';
import { LIMITS } from '../limits';
import { volumeBand } from '../volume';

describe('format', () => {
    it('formats ISO dates without timezone drift', () => {
        expect(formatShortDate('2026-10-09')).toBe('Oct 9');
        expect(formatShortDate('2026-01-31')).toBe('Jan 31');
        expect(formatShortDate('2026-12-01')).toBe('Dec 1');
    });

    it('keeps only the week part of an ISO week', () => {
        expect(formatWeek('2026-W41')).toBe('W41');
    });

    it('rounds pounds and adds separators', () => {
        expect(formatLbs(0)).toBe('0 lbs');
        expect(formatLbs(4567.6)).toBe('4,568 lbs');
    });
});

describe('volumeBand', () => {
    it.each([
        [0, 'Low'],
        [29.9, 'Low'],
        [30, 'Moderate'],
        [59, 'Moderate'],
        [60, 'High'],
        [80, 'Very high'],
        [100, 'Very high'],
    ])('score %s is %s', (score, label) => {
        expect(volumeBand(score).label).toBe(label);
    });
});

describe('summarizeProgress', () => {
    it('handles no sessions', () => {
        expect(summarizeProgress([])).toEqual({ latest: null, change: 0, best: null, sessions: 0 });
    });

    it('reports latest, change since first, and best', () => {
        const progress = [{ estimated_1rm: 200 }, { estimated_1rm: 215 }, { estimated_1rm: 210 }];
        expect(summarizeProgress(progress)).toEqual({ latest: 210, change: 10, best: 215, sessions: 3 });
    });

    it('reports a drop as a negative change', () => {
        const progress = [{ estimated_1rm: 300 }, { estimated_1rm: 290 }];
        expect(summarizeProgress(progress).change).toBe(-10);
    });
});

describe('sets', () => {
    it('starts with the default number of blank sets', () => {
        const sets = emptySets();
        expect(sets).toHaveLength(DEFAULT_SET_COUNT);
        expect(sets.every((s) => !isComplete(s))).toBe(true);
        // Each set is its own object, so editing one row can't change another.
        expect(new Set(sets).size).toBe(DEFAULT_SET_COUNT);
    });

    it('copies weight and RIR into a new set, but not reps', () => {
        expect(nextSet([{ weight: 185, reps: 5, rir: '1' }])).toEqual({ weight: 185, reps: '', rir: '1' });
        expect(nextSet([])).toEqual({ weight: '', reps: '', rir: '2' });
    });

    it('treats a set as complete only with weight and reps above zero', () => {
        expect(isComplete({ weight: 135, reps: 8 })).toBe(true);
        expect(isComplete({ weight: 135, reps: '' })).toBe(false);
        expect(isComplete({ weight: 0, reps: 8 })).toBe(false);
    });

    it('sums volume over complete sets only', () => {
        const sets = [
            { weight: 100, reps: 10 },
            { weight: 120, reps: 5 },
            { weight: 140, reps: '' },
        ];
        expect(sessionVolume(sets)).toBe(1600);
    });

    it('builds the API payload with numbers and drops rows that were never filled in', () => {
        const sets = [
            { weight: '135', reps: '8', rir: '2' },
            { weight: 145, reps: 6, rir: '-1' },
            { weight: '', reps: '', rir: '2' },
        ];
        expect(toWorkoutPayload('squat', '172.5', sets)).toEqual({
            exercise: 'squat',
            bodyweight: 172.5,
            sets: [
                { weight: 135, reps: 8, rir: 2 },
                { weight: 145, reps: 6, rir: -1 },
            ],
        });
    });
});

describe('workoutErrors', () => {
    const ok = { weight: 135, reps: 8, rir: '2' };

    it('passes a normal workout', () => {
        expect(workoutErrors(DEFAULT_BODYWEIGHT, [ok, { weight: '', reps: '', rir: '2' }]).hasErrors).toBe(false);
    });

    it.each([
        ['blank', '', 'Enter your bodyweight'],
        ['too light', 49, 'Bodyweight must be 50 to 700 lbs'],
        ['too heavy', 701, 'Bodyweight must be 50 to 700 lbs'],
    ])('flags a %s bodyweight', (_, bodyweight, message) => {
        const errors = workoutErrors(bodyweight, [ok]);
        expect(errors.bodyweight).toBe(message);
        expect(errors.hasErrors).toBe(true);
    });

    it('accepts the exact bounds', () => {
        const edge = [{ weight: LIMITS.weight.max, reps: LIMITS.reps.max, rir: '2' }, { ...ok, reps: 1 }];
        expect(workoutErrors(LIMITS.bodyweight.min, edge).hasErrors).toBe(false);
        expect(workoutErrors(LIMITS.bodyweight.max, edge).hasErrors).toBe(false);
    });

    it('flags weight and reps per set, by row', () => {
        const errors = workoutErrors(180, [ok, { weight: 1501, reps: 31, rir: '2' }]);
        expect(errors.sets).toEqual([{}, { weight: 'Max 1500', reps: '1 to 30' }]);
    });

    it('ignores rows that were never typed in', () => {
        expect(workoutErrors(180, [ok, { weight: '', reps: '', rir: '2' }]).hasErrors).toBe(false);
    });

    it('flags a half-filled row instead of dropping it', () => {
        const errors = workoutErrors(180, [ok, { weight: 2000, reps: '', rir: '2' }]);
        expect(errors.sets[1]).toEqual({ weight: 'Max 1500', reps: 'Required' });
    });

    it.each([
        ['zero reps', { weight: 135, reps: 0 }, { reps: '1 to 30' }],
        ['fractional reps', { weight: 135, reps: 7.5 }, { reps: '1 to 30' }],
        ['zero weight', { weight: 0, reps: 8 }, { weight: 'Above 0' }],
        ['weight that is not a number', { weight: 'abc', reps: 8 }, { weight: 'Enter a number' }],
    ])('flags %s', (_, values, expected) => {
        expect(workoutErrors(180, [ok, { ...values, rir: '2' }]).sets[1]).toEqual(expected);
    });

    it('can report only out-of-range values, for while the user is typing', () => {
        const sets = [{ weight: 1600, reps: '', rir: '2' }, { weight: '', reps: '', rir: '2' }];
        const errors = workoutErrors('', sets, { missing: false });
        expect(errors.bodyweight).toBeUndefined();
        expect(errors.form).toBeUndefined();
        expect(errors.sets).toEqual([{ weight: 'Max 1500' }, {}]);
    });

    it('needs at least one set, and at most the API limit', () => {
        expect(workoutErrors(180, [{ weight: '', reps: '', rir: '2' }]).form).toMatch(/at least one set/);
        expect(workoutErrors(180, Array(LIMITS.maxSets + 1).fill(ok)).form).toMatch(/at most 20 sets/);
    });
});

describe('accuracy', () => {
    it('returns null with no sessions', () => {
        expect(predictionAccuracy([])).toBeNull();
    });

    it('averages the absolute rep error and counts sessions within one rep', () => {
        const rows = [
            { predicted_reps: 8, actual_reps: 8 },
            { predicted_reps: 6, actual_reps: 7 },
            { predicted_reps: 5, actual_reps: 8 },
            { predicted_reps: 9, actual_reps: 7 },
        ];
        expect(predictionAccuracy(rows)).toEqual({ meanError: 1.5, withinOne: 0.5, sessions: 4 });
    });

    it.each([
        [0.9, 'teal'],
        [0.75, 'teal'],
        [0.6, 'yellow'],
        [0.2, 'red'],
    ])('confidence %s is %s', (confidence, color) => {
        expect(confidenceColor(confidence)).toBe(color);
    });
});

describe('LIMITS', () => {
    it('matches the API request schemas', () => {
        // demoData.apiLimits is generated from SetLog and WorkoutCreate in
        // backend/app/schemas.py (backend/scripts/make_demo_data.py).
        expect(LIMITS).toEqual(demoData.apiLimits);
    });
});
