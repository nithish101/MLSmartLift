import { describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import WorkoutLogger from '../WorkoutLogger';
import { LIMITS } from '../../lib/limits';
import { WithLift, mockApi, postedBody, render } from '../../test/render';

async function fillSet(user, n, weight, reps) {
    await user.type(screen.getByLabelText(`Set ${n} weight`), String(weight));
    await user.type(screen.getByLabelText(`Set ${n} reps`), String(reps));
}

describe('WorkoutLogger', () => {
    it('counts complete sets and the session volume', async () => {
        const { user } = render(<WithLift page={WorkoutLogger} />);
        await fillSet(user, 1, 135, 8);
        expect(screen.getByText('1 of 4 complete')).toBeInTheDocument();
        expect(screen.getByText('1,080 lbs')).toBeInTheDocument();
    });

    it('asks for a set when the form is submitted empty', async () => {
        const fetchSpy = mockApi();
        const { user } = render(<WithLift page={WorkoutLogger} />);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));
        expect(screen.getByText('Enter weight and reps for at least one set')).toBeInTheDocument();
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('keeps an out-of-range value as typed and flags it, instead of changing it on blur', async () => {
        const fetchSpy = mockApi();
        const { user } = render(<WithLift page={WorkoutLogger} />);

        await fillSet(user, 1, 1600, 8);
        await user.tab();
        expect(screen.getByLabelText('Set 1 weight')).toHaveValue('1600');
        expect(screen.getByText('Max 1500')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Log workout' }));
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('flags 0 reps instead of dropping the set', async () => {
        const fetchSpy = mockApi();
        const { user } = render(<WithLift page={WorkoutLogger} />);

        await fillSet(user, 1, 135, 8);
        await user.type(screen.getByLabelText('Set 2 weight'), '135');
        await user.type(screen.getByLabelText('Set 2 reps'), '0{Enter}');

        expect(screen.getByText('1 to 30')).toBeInTheDocument();
        expect(fetchSpy).not.toHaveBeenCalled();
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
        // Focus leaves the shifted rows, so a second Enter can't remove another set.
        expect(screen.getByRole('button', { name: 'Add set' })).toHaveFocus();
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

    it('undoes each removal in turn when two sets are removed', async () => {
        const { user } = render(<WithLift page={WorkoutLogger} />);
        await fillSet(user, 1, 101, 5);
        await fillSet(user, 2, 102, 6);

        await user.click(screen.getByRole('button', { name: 'Remove set 1' }));
        await user.click(screen.getByRole('button', { name: 'Remove set 1' }));
        expect(screen.getByLabelText('Set 1 weight')).toHaveValue('');

        await user.click(await screen.findByRole('button', { name: 'Undo' }));
        expect(screen.getByLabelText('Set 1 weight')).toHaveValue('102');
        await user.click(await screen.findByRole('button', { name: 'Undo' }));
        expect(screen.getByLabelText('Set 1 weight')).toHaveValue('101');
        expect(screen.getByLabelText('Set 2 weight')).toHaveValue('102');
        await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument());
    });

    it('gives a late second removal its own time to undo', async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        try {
            const { user } = render(<WithLift page={WorkoutLogger} />, {
                userOptions: { advanceTimers: vi.advanceTimersByTime },
            });
            await fillSet(user, 1, 101, 5);
            await fillSet(user, 2, 102, 6);

            await user.click(screen.getByRole('button', { name: 'Remove set 1' }));
            await act(() => vi.advanceTimersByTimeAsync(7000));
            await user.click(screen.getByRole('button', { name: 'Remove set 1' }));
            // Past the first offer's 8 seconds, inside the second's.
            await act(() => vi.advanceTimersByTimeAsync(4000));
            expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
        } finally {
            vi.useRealTimers();
        }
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

    it('posts the sets and shows the recovery estimate', async () => {
        const fetchSpy = mockApi();
        const { user } = render(<WithLift page={WorkoutLogger} />);

        await user.click(screen.getByRole('radio', { name: 'Squat' }));
        await fillSet(user, 1, 225, 5);
        await fillSet(user, 2, 225, 4);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));

        // Two squat sets at RIR 2: 48 h base + 2 × 0.6 × 4 h = 52.8 h (backend estimate_recovery_time).
        expect(
            await screen.findByText('2 sets saved. Rest about 2 days 4 hours before your next squat session.'),
        ).toBeInTheDocument();
        expect(postedBody(fetchSpy)).toEqual({
            exercise: 'squat',
            bodyweight: 180,
            sets: [
                { weight: 225, reps: 5, rir: 2 },
                { weight: 225, reps: 4, rir: 2 },
            ],
        });
        // The form resets for the next session.
        expect(screen.getByLabelText('Set 1 weight')).toHaveValue('');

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

    it('keeps the entered sets and explains a server error', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        mockApi({ fail: true });
        const { user } = render(<WithLift page={WorkoutLogger} />);

        await fillSet(user, 1, 135, 8);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));

        const alert = await screen.findByRole('alert');
        expect(alert).toHaveTextContent('The workout may not have been saved');
        expect(alert).toHaveTextContent('Check your Dashboard');
        expect(screen.getByLabelText('Set 1 weight')).toHaveValue('135');
    });

    it('warns that a timed-out workout may already be saved', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(window, 'fetch').mockRejectedValue(new DOMException('Timed out', 'TimeoutError'));
        const { user } = render(<WithLift page={WorkoutLogger} />);

        await fillSet(user, 1, 135, 8);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('may still have been saved');
    });

    it('does not invite a retry when the save was acknowledged but the reply was cut off', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(window, 'fetch').mockResolvedValue(new Response('{"id": 4', { status: 201 }));
        const { user } = render(<WithLift page={WorkoutLogger} />);

        await fillSet(user, 1, 135, 8);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));

        const alert = await screen.findByRole('alert');
        expect(alert).toHaveTextContent('most likely saved');
        expect(alert).not.toHaveTextContent('try again');
    });

    it('says a save is most likely done when its reply times out after the 201', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        // The status line arrives, then the body read times out.
        const body = new ReadableStream({
            start(controller) {
                controller.error(new DOMException('Timed out', 'TimeoutError'));
            },
        });
        vi.spyOn(window, 'fetch').mockResolvedValue(new Response(body, { status: 201 }));
        const { user } = render(<WithLift page={WorkoutLogger} />);

        await fillSet(user, 1, 135, 8);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));

        expect(await screen.findByRole('alert')).toHaveTextContent('most likely saved');
    });

    it('treats a save as done even when the reply has no recovery estimate', async () => {
        vi.spyOn(window, 'fetch').mockResolvedValue(new Response('null', { status: 201 }));
        const { user } = render(<WithLift page={WorkoutLogger} />);

        await fillSet(user, 1, 135, 8);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));

        expect(await screen.findByText('Workout logged')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('clears an old confirmation when the next save fails', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const fetchSpy = mockApi();
        const { user } = render(<WithLift page={WorkoutLogger} />);

        await fillSet(user, 1, 135, 8);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));
        expect(await screen.findByText('Workout logged')).toBeInTheDocument();

        fetchSpy.mockRejectedValue(new TypeError('Failed to fetch'));
        await fillSet(user, 1, 135, 8);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));
        expect(await screen.findByRole('alert')).toBeInTheDocument();
        expect(screen.queryByText('Workout logged')).not.toBeInTheDocument();
    });

    it('closes the Undo offer once the workout is logged', async () => {
        mockApi();
        const { user } = render(<WithLift page={WorkoutLogger} />);

        await fillSet(user, 1, 135, 8);
        await fillSet(user, 2, 135, 7);
        await user.click(screen.getByRole('button', { name: 'Remove set 2' }));
        expect(await screen.findByRole('button', { name: 'Undo' })).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Log workout' }));
        expect(await screen.findByText('Workout logged')).toBeInTheDocument();
        await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument());
    });

    it('reports a network failure as a connection problem', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(window, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
        const { user } = render(<WithLift page={WorkoutLogger} />);

        await fillSet(user, 1, 135, 8);
        await user.click(screen.getByRole('button', { name: 'Log workout' }));

        expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't connect to SmartLift");
    });
});
