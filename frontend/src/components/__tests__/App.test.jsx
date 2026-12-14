import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import App from '../../App';
import { mockApi, render } from '../../test/render';

// Both the header and the bottom bar render in jsdom (no CSS), so use the bottom bar.
function bottomNav() {
    return within(screen.getAllByRole('navigation', { name: 'Sections' }).at(-1));
}

describe('App', () => {
    it('opens on the dashboard and switches sections', async () => {
        mockApi();
        const { user } = render(<App />, { withNotifications: false });

        expect(await screen.findByRole('heading', { name: 'Progress' })).toBeInTheDocument();
        expect(bottomNav().getByRole('button', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');

        await user.click(bottomNav().getByRole('button', { name: 'AI Coach' }));
        expect(await screen.findByTestId('recommended-weight')).toBeInTheDocument();

        await user.click(bottomNav().getByRole('button', { name: 'Log' }));
        expect(screen.getByRole('heading', { name: 'Log workout' })).toBeInTheDocument();
    });

    it('confirms a logged workout', async () => {
        mockApi();
        const { user } = render(<App />, { withNotifications: false });
        await user.click(bottomNav().getByRole('button', { name: 'Log' }));

        await user.type(screen.getByLabelText('Set 1 weight'), '135');
        await user.type(screen.getByLabelText('Set 1 reps'), '8');
        await user.click(screen.getByRole('button', { name: 'Log workout' }));

        expect(await screen.findByText('Workout logged')).toBeInTheDocument();
    });

    it('keeps the chosen lift across sections', async () => {
        const fetchSpy = mockApi();
        const { user } = render(<App />, { withNotifications: false });
        await screen.findByRole('heading', { name: 'Progress' });

        await user.click(screen.getByRole('radio', { name: 'Squat' }));
        await user.click(bottomNav().getByRole('button', { name: 'AI Coach' }));
        await screen.findByTestId('recommended-weight');

        expect(screen.getByRole('radio', { name: 'Squat' })).toBeChecked();
        const urls = fetchSpy.mock.calls.map(([url]) => String(url));
        expect(urls.some((u) => u.includes('/recommendation/squat'))).toBe(true);
        expect(urls.some((u) => u.includes('/recommendation/bench_press'))).toBe(false);
    });

    it('keeps unsaved sets and the selected lift across a page reload', async () => {
        mockApi();
        const first = render(<App />, { withNotifications: false });
        await first.user.click(bottomNav().getByRole('button', { name: 'Log' }));
        await first.user.click(screen.getByRole('radio', { name: 'Deadlift' }));
        await first.user.type(screen.getByLabelText('Set 1 weight'), '301');
        first.unmount();

        const { user } = render(<App />, { withNotifications: false });
        await user.click(bottomNav().getByRole('button', { name: 'Log' }));
        expect(screen.getByLabelText('Set 1 weight')).toHaveValue('301');
        expect(screen.getByRole('radio', { name: 'Deadlift' })).toBeChecked();
    });

    it.each([
        ['a null row', { bodyweight: 180, sets: [null] }],
        ['an object weight', { bodyweight: 180, sets: [{ weight: {}, reps: '5', rir: '2' }] }],
        ['an object bodyweight', { bodyweight: {}, sets: [{ weight: '100', reps: '5', rir: '2' }] }],
        ['too many rows', { bodyweight: 180, sets: Array.from({ length: 21 }, () => ({ weight: '', reps: '', rir: '2' })) }],
        ['not JSON', '{'],
    ])('starts a fresh workout when the saved draft has %s', async (_name, stored) => {
        mockApi();
        window.sessionStorage.setItem(
            'smartlift-workout-draft-v1',
            typeof stored === 'string' ? stored : JSON.stringify(stored),
        );
        const { user } = render(<App />, { withNotifications: false });
        await user.click(bottomNav().getByRole('button', { name: 'Log' }));
        expect(screen.getByLabelText('Set 1 weight')).toHaveValue('');
        expect(screen.getByLabelText('Set 4 weight')).toBeInTheDocument();
    });

    it('replaces an unknown RIR in a saved draft with the default', async () => {
        mockApi();
        window.sessionStorage.setItem(
            'smartlift-workout-draft-v1',
            JSON.stringify({ bodyweight: 180, sets: [{ weight: 100, reps: 5, rir: '9' }] }),
        );
        const { user } = render(<App />, { withNotifications: false });
        await user.click(bottomNav().getByRole('button', { name: 'Log' }));
        expect(screen.getByLabelText('Set 1 weight')).toHaveValue('100');
        const rir = screen.getAllByLabelText('Set 1 reps in reserve').find((el) => el.tagName === 'INPUT');
        expect(rir).toHaveValue('2');
    });

    it('keeps unsaved sets while checking another section', async () => {
        mockApi();
        const { user } = render(<App />, { withNotifications: false });
        await user.click(bottomNav().getByRole('button', { name: 'Log' }));
        await user.type(screen.getByLabelText('Set 1 weight'), '135');
        await user.type(screen.getByLabelText('Set 1 reps'), '8');

        await user.click(bottomNav().getByRole('button', { name: 'AI Coach' }));
        await screen.findByTestId('recommended-weight');
        await user.click(bottomNav().getByRole('button', { name: 'Log' }));

        expect(screen.getByLabelText('Set 1 weight')).toHaveValue('135');
        expect(screen.getByLabelText('Set 1 reps')).toHaveValue('8');
    });

    it('explains the model in a drawer', async () => {
        mockApi();
        const { user } = render(<App />, { withNotifications: false });
        await user.click(screen.getAllByRole('button', { name: /How it works/ })[0]);

        const drawer = await screen.findByRole('dialog');
        expect(within(drawer).getByText(/Epley formula/)).toBeInTheDocument();
        expect(within(drawer).getAllByRole('progressbar').length).toBeGreaterThan(0);
    });

    it('toggles the color scheme', async () => {
        mockApi();
        const { user } = render(<App />, { withNotifications: false });

        await user.click(screen.getByRole('button', { name: 'Switch to light mode' }));
        expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument();
        expect(document.documentElement).toHaveAttribute('data-mantine-color-scheme', 'light');
    });
});
