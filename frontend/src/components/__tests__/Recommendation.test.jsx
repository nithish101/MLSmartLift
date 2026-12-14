import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import Recommendation from '../Recommendation';
import { WithLift, demoData, mockApi, render } from '../../test/render';

describe('Recommendation', () => {
    it("shows next session's target and how accurate the model has been", async () => {
        mockApi();
        render(<WithLift page={Recommendation} />);

        const rec = demoData.exercises.bench_press.recommendation;
        expect(await screen.findByTestId('recommended-weight')).toHaveTextContent(String(rec.recommended_weight));
        expect(screen.getByLabelText(`Model confidence ${Math.round(rec.confidence * 100)}%`)).toBeInTheDocument();

        const sessions = demoData.exercises.bench_press.predictedVsActual.length;
        expect(screen.getByText(new RegExp(`of ${sessions} sessions`))).toBeInTheDocument();
        // The demo data has no alerts, so the section stays hidden.
        expect(screen.queryByText('Progression alerts')).not.toBeInTheDocument();
    });

    it('labels each alert by its type', async () => {
        vi.spyOn(window, 'fetch').mockImplementation(async (url) => {
            const u = String(url);
            let body = demoData.exercises.deadlift.recommendation;
            if (u.includes('/predicted-vs-actual/')) body = [];
            if (u.includes('/alerts/')) {
                body = [
                    { type: 'warning', message: 'Volume is climbing fast.' },
                    { type: 'tip', message: 'Try a deload week.' },
                ];
            }
            return new Response(JSON.stringify(body), { status: 200 });
        });
        render(<WithLift page={Recommendation} />);

        expect(await screen.findByText('Progression alerts')).toBeInTheDocument();
        expect(screen.getByText('Warning')).toBeInTheDocument();
        expect(screen.getByText('Volume is climbing fast.')).toBeInTheDocument();
        expect(screen.getByText('Tip')).toBeInTheDocument();
        expect(screen.getByText(/Log a few sessions to compare/)).toBeInTheDocument();
    });
});
