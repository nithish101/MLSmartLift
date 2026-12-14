import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import Dashboard from '../Dashboard';
import { WithLift, demoData, mockApi, render } from '../../test/render';

function statValue(label) {
    // StatCard renders the label, then the value, inside the same Paper.
    const card = screen.getByText(label).closest('.mantine-Paper-root');
    return within(card);
}

describe('Dashboard', () => {
    it('shows the headline numbers from the progress series', async () => {
        mockApi();
        render(<WithLift page={Dashboard} />);

        expect(screen.getByRole('status', { name: 'Loading dashboard' })).toBeInTheDocument();
        await screen.findByText('Estimated 1RM');

        const bench = demoData.exercises.bench_press;
        const latest = bench.progress.at(-1).estimated_1rm;
        expect(statValue('Est. 1RM').getByText(String(Math.round(latest)))).toBeInTheDocument();
        expect(statValue('Sessions').getByText(String(bench.progress.length))).toBeInTheDocument();
        expect(screen.getByLabelText(`Volume score ${bench.volume.current_score} of 100`)).toBeInTheDocument();
    });

    it('loads the selected lift', async () => {
        const fetchSpy = mockApi();
        const { user } = render(<WithLift page={Dashboard} />);
        await screen.findByText('Estimated 1RM');

        await user.click(screen.getByRole('radio', { name: 'Squat' }));
        await screen.findByText('Estimated 1RM');

        const urls = fetchSpy.mock.calls.map(([url]) => String(url));
        expect(urls.some((u) => u.endsWith('/progress/squat'))).toBe(true);
        expect(urls.some((u) => u.endsWith('/volume-score?exercise=squat'))).toBe(true);
        const squatSessions = demoData.exercises.squat.progress.length;
        expect(statValue('Sessions').getByText(String(squatSessions))).toBeInTheDocument();
    });

    it('offers a retry when the API is down', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        mockApi({ fail: true });
        const { user } = render(<WithLift page={Dashboard} />);

        expect(await screen.findByText("Couldn't load your training data")).toBeInTheDocument();

        mockApi();
        await user.click(screen.getByRole('button', { name: 'Try again' }));
        expect(await screen.findByText('Estimated 1RM')).toBeInTheDocument();
    });

    it('shows an empty state that links to the logger', async () => {
        vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
            const body = String(url).includes('/progress/')
                ? []
                : { current_score: 0, weekly_scores: [], interpretation: '' };
            return new Response(JSON.stringify(body), { status: 200 });
        });
        const onLogWorkout = vi.fn();
        const { user } = render(<WithLift page={Dashboard} onLogWorkout={onLogWorkout} />);

        expect(await screen.findByText('No sessions yet')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Log a workout' }));
        expect(onLogWorkout).toHaveBeenCalledOnce();
    });
});
