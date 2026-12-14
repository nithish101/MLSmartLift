import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { render } from '../../test/render';

const reloadPage = vi.fn();
vi.mock('../../lib/reloadPage', () => ({ reloadPage }));

const data = [
    { day: 'Oct 1', value: 1 },
    { day: 'Oct 2', value: 2 },
];
const props = { h: 200, data, dataKey: 'day', series: [{ name: 'value', color: 'signal.5' }] };

// LazyChart loads the charts module when it is first imported, so each test
// gets a fresh copy.
afterEach(() => {
    vi.resetModules();
    vi.doUnmock('../charts');
    reloadPage.mockClear();
});

describe('LazyChart', () => {
    it('renders straight away once the chart module has loaded', async () => {
        await import('../charts');
        const { LineChart } = await import('../LazyChart');
        // Let the module's own import() settle, as it has on a repeat visit.
        await new Promise((resolve) => setTimeout(resolve, 0));

        const { container } = render(<LineChart {...props} />);
        expect(container.querySelector('.mantine-Skeleton-root')).toBeNull();
        expect(container.querySelector('.recharts-wrapper, .mantine-LineChart-root')).not.toBeNull();
    });

    it('shows every chart as unavailable when the module fails, and reloads on request', async () => {
        vi.doMock('../charts', () => {
            throw new Error('Failed to fetch dynamically imported module');
        });
        const { BarChart, LineChart } = await import('../LazyChart');

        const { user } = render(
            <>
                <LineChart {...props} />
                <BarChart {...props} />
            </>,
        );
        await waitFor(() => expect(screen.getAllByRole('button', { name: 'Reload' })).toHaveLength(2));

        await user.click(screen.getAllByRole('button', { name: 'Reload' })[0]);
        expect(reloadPage).toHaveBeenCalledTimes(1);
    });
});
