import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import WorkoutLogger from '../WorkoutLogger';
import { LIMITS } from '../../lib/limits';
import { WithLift, mockApi, postedBody, render } from '../../test/render';

async function fillSet(user, n, weight, reps) {
    await user.type(screen.getByLabelText(`Set ${n} weight`), String(weight));
    await user.type(screen.getByLabelText(`Set ${n} reps`), String(reps));
}

describe('WorkoutLogger', () => {
    it('keeps the submit button disabled until a set is complete', async () => {
        const { user } = render(<WithLift page={WorkoutLogger} />);
        const submit = screen.getByRole('button', { name: 'Log workout' });
        expect(submit).toBeDisabled();

        await user.type(screen.getByLabelText('Set 1 weight'), '135');
        expect(submit).toBeDisabled();

        await user.type(screen.getByLabelText('Set 1 reps'), '8');
        expect(submit).toBeEnabled();
        expect(screen.getByText('1 of 4 complete')).toBeInTheDocument();
        expect(screen.getByText('1,080 lbs')).toBeInTheDocument();
    });

    it('adds a set that keeps the last weight, and removes sets', async () => {
        const { user } = render(<WithLift page={WorkoutLogger} />);
        await fillSet(user, 4, 185, 5);

        await user.click(screen.getByRole('button', { name: 'Add set' }));
        expect(screen.getByLabelText('Set 5 weight')).toHaveValue('185');
        expect(screen.getByLabelText('Set 5 reps')).toHaveValue('');

        await user.click(screen.getByRole('button', { name: 'Remove set 1' }));
        expect(screen.queryByLabelText('Set 5 weight')).not.toBeInTheDocument();
        expect(screen.getByLabelText('Set 3 weight')).toHaveValue('185');
    });

    it('brings back a removed set with Undo', async () => {
        const { user } = render(<WithLift page={WorkoutLogger} />);
        await fillSet(user, 2, 155, 6);

        await user.click(screen.getByRole('button', { name: 'Remove set 2' }));
        expect(screen.getByLabelText('Set 2 weight')).toHaveValue('');

        await user.click(await screen.findByRole('button', { name: 'Undo' }));
        expect(screen.getByLabelText('Set 2 weight')).toHaveValue('155');
        expect(screen.getByLabelText('Set 2 reps')).toHaveValue('6');
        expect(screen.getByLabelText('Set 4 weight')).toBeInTheDocument();
    });

    it('does not remove the last remaining set', async () => {
        const { user } = render(<WithLift page={WorkoutLogger} />);
        for (let i = 0; i < 3; i++) {
            await user.click(screen.getByRole('button', { name: 'Remove set 1' }));
        }
        expect(screen.getByRole('button', { name: 'Remove set 1' })).toBeDisabled();
    });

    it(`stops adding sets at ${LIMITS.maxSets}, the most the API accepts`, async () => {
        const { user } = render(<WithLift page={WorkoutLogger} />);
        const add = screen.getByRole('button', { name: 'Add set' });
        for (let i = 4; i < LIMITS.maxSets; i++) await user.click(add);

        expect(screen.getByLabelText(`Set ${LIMITS.maxSets} weight`)).toBeInTheDocument();
        expect(add).toBeDisabled();
    });

    it('posts the complete sets and shows the recovery estimate', async () => {
        const fetchSpy = mockApi();
        const onWorkoutLogged = vi.fn();
        const { user } = render(<WithLift page={WorkoutLogger} onWorkoutLogged={onWorkoutLogged} />);

        await user.click(screen.getByRole('radio', { name: 'Squat' }));
        await fillSet(user, 1, 225, 5);
        await fillSet(user, 2, 225, 4);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));

        // Two squat sets at RIR 2: 48 h base + 2 × 0.6 × 4 h = 52.8 h (backend estimate_recovery_time).
        expect(await screen.findByText('Rest about 2 days 4 hours before your next squat session.')).toBeInTheDocument();
        expect(postedBody(fetchSpy)).toEqual({
            exercise: 'squat',
            bodyweight: 180,
            sets: [
                { weight: 225, reps: 5, rir: 2 },
                { weight: 225, reps: 4, rir: 2 },
            ],
        });
        expect(onWorkoutLogged).toHaveBeenCalledOnce();
        // The form resets for the next session.
        expect(screen.getByLabelText('Set 1 weight')).toHaveValue('');
        expect(screen.getByRole('button', { name: 'Log workout' })).toBeDisabled();

        // The confirmation belongs to squats; it goes away on another lift.
        await user.click(screen.getByRole('radio', { name: 'Deadlift' }));
        expect(screen.queryByText('Workout logged')).not.toBeInTheDocument();
    });

    it('blocks out-of-range values even when Enter submits before the field blurs', async () => {
        const fetchSpy = mockApi();
        const { user } = render(<WithLift page={WorkoutLogger} />);

        await user.type(screen.getByLabelText('Set 1 weight'), '135');
        await user.type(screen.getByLabelText('Set 1 reps'), '40{Enter}');

        expect(screen.getByText('1 to 30')).toBeInTheDocument();
        expect(fetchSpy).not.toHaveBeenCalled();

        await user.clear(screen.getByLabelText('Set 1 reps'));
        await user.type(screen.getByLabelText('Set 1 reps'), '8');
        expect(screen.queryByText('1 to 30')).not.toBeInTheDocument();
    });

    it('asks for a bodyweight in range', async () => {
        const fetchSpy = mockApi();
        const { user } = render(<WithLift page={WorkoutLogger} />);
        const bodyweight = screen.getByLabelText('Bodyweight');

        await fillSet(user, 1, 135, 8);
        await user.clear(bodyweight);
        await user.type(bodyweight, '30{Enter}');
        expect(screen.getByText('Bodyweight must be 50 to 700 lbs')).toBeInTheDocument();

        await user.clear(bodyweight);
        await user.type(bodyweight, '{Enter}');
        expect(screen.getByText('Enter your bodyweight')).toBeInTheDocument();
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('says the API refused the workout when it returns 422', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(window, 'fetch').mockResolvedValue(
            new Response(JSON.stringify({ detail: [{ msg: 'bad' }] }), { status: 422 }),
        );
        const { user } = render(<WithLift page={WorkoutLogger} />);

        await fillSet(user, 1, 135, 8);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));

        expect(await screen.findByRole('alert')).toHaveTextContent("SmartLift didn't accept that workout");
    });

    it('keeps the entered sets and explains when the server is down', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        mockApi({ fail: true });
        const onWorkoutLogged = vi.fn();
        const { user } = render(<WithLift page={WorkoutLogger} onWorkoutLogged={onWorkoutLogged} />);

        await fillSet(user, 1, 135, 8);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));

        expect(await screen.findByRole('alert')).toHaveTextContent("The workout wasn't saved");
        expect(screen.getByLabelText('Set 1 weight')).toHaveValue('135');
        expect(onWorkoutLogged).not.toHaveBeenCalled();
    });

    it('treats a network failure like the server being down', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(window, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
        const { user } = render(<WithLift page={WorkoutLogger} />);

        await fillSet(user, 1, 135, 8);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));

        expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't connect to SmartLift");
    });
});
