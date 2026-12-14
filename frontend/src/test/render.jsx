import { StrictMode, useState } from 'react';
import { render as rtlRender } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { vi } from 'vitest';
import { DEFAULT_EXERCISE } from '../exercises';
import { useWorkoutDraft } from '../hooks/useWorkoutDraft';
import { cssVariablesResolver, theme } from '../theme';
import demoData from '../demo/demoData.json';
import { handleApiRequest } from '../demo/mockApi';

// App renders its own <Notifications />; pages tested alone need one from the wrapper.
export function render(ui, { withNotifications = true, userOptions } = {}) {
    const user = userEvent.setup(userOptions);
    const result = rtlRender(ui, {
        wrapper: ({ children }) => (
            // StrictMode as in main.jsx, so effects run twice like they do in development.
            <StrictMode>
                <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="dark">
                    {withNotifications && <Notifications />}
                    {children}
                </MantineProvider>
            </StrictMode>
        ),
    });
    return { user, ...result };
}

// Renders a page with the selected lift and the workout draft held in state,
// as App does.
export function WithLift({ page, initial = DEFAULT_EXERCISE, ...props }) {
    const [exercise, setExercise] = useState(initial);
    const draft = useWorkoutDraft();
    const Page = page;
    return <Page exercise={exercise} onExerciseChange={setExercise} draft={draft} {...props} />;
}

/**
 * Replace fetch with the demo API (src/demo/mockApi.js). Returns the spy so
 * tests can check which requests were made. Pass `fail: true` to make every
 * request fail with a 500, a server error.
 */
export function mockApi({ fail = false } = {}) {
    return vi.spyOn(window, 'fetch').mockImplementation(async (input, init = {}) => {
        const url = new URL(String(input));
        if (fail) {
            return new Response(JSON.stringify({ detail: 'down' }), { status: 500 });
        }
        const { status, body } = handleApiRequest(demoData, init.method ?? 'GET', url.pathname + url.search, init.body);
        return new Response(JSON.stringify(body), {
            status,
            headers: { 'Content-Type': 'application/json' },
        });
    });
}

// The request body of the n-th POST made through the spy, parsed.
export function postedBody(fetchSpy, n = 0) {
    const posts = fetchSpy.mock.calls.filter(([, init]) => init?.method === 'POST');
    return JSON.parse(posts[n][1].body);
}

export { demoData };
