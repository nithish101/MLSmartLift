import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import WorkoutLogger from '../WorkoutLogger';
import { mockApi, postedBody, render } from '../../test/render';

async function fillSet(user, n, weight, reps) {
    await user.type(screen.getByLabelText(`Set ${n} weight`), String(weight));
    await user.type(screen.getByLabelText(`Set ${n} reps`), String(reps));
}

describe('WorkoutLogger', () => {
    it('keeps the submit button disabled until a set is complete', async () => {
        const { user } = render(<WorkoutLogger />);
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
        const { user } = render(<WorkoutLogger />);
        await fillSet(user, 4, 185, 5);

        await user.click(screen.getByRole('button', { name: 'Add set' }));
        expect(screen.getByLabelText('Set 5 weight')).toHaveValue('185');
        expect(screen.getByLabelText('Set 5 reps')).toHaveValue('');

        await user.click(screen.getByRole('button', { name: 'Remove set 1' }));
        expect(screen.queryByLabelText('Set 5 weight')).not.toBeInTheDocument();
        expect(screen.getByLabelText('Set 3 weight')).toHaveValue('185');
    });

    it('does not remove the last remaining set', async () => {
        const { user } = render(<WorkoutLogger />);
        for (let i = 0; i < 3; i++) {
            await user.click(screen.getByRole('button', { name: 'Remove set 1' }));
        }
        expect(screen.getByRole('button', { name: 'Remove set 1' })).toBeDisabled();
    });

    it('posts the complete sets and shows the recovery estimate', async () => {
        const fetchSpy = mockApi();
        const onWorkoutLogged = vi.fn();
        const { user } = render(<WorkoutLogger onWorkoutLogged={onWorkoutLogged} />);

        await user.click(screen.getByRole('radio', { name: 'Squat' }));
        await fillSet(user, 1, 225, 5);
        await fillSet(user, 2, 225, 4);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));

        expect(await screen.findByText(/^Recovery: about 2 days/)).toBeInTheDocument();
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
    });

    it('keeps the entered sets and explains when saving fails', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        mockApi({ fail: true });
        const onWorkoutLogged = vi.fn();
        const { user } = render(<WorkoutLogger onWorkoutLogged={onWorkoutLogged} />);

        await fillSet(user, 1, 135, 8);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));

        expect(await screen.findByRole('alert')).toHaveTextContent("The workout wasn't saved");
        expect(screen.getByLabelText('Set 1 weight')).toHaveValue('135');
        expect(onWorkoutLogged).not.toHaveBeenCalled();
    });
});
