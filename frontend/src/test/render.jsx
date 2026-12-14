import { render as rtlRender } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { vi } from 'vitest';
import { theme } from '../theme';
import demoData from '../demo/demoData.json';
import { handleApiRequest } from '../demo/mockApi';

export function render(ui) {
    const user = userEvent.setup();
    const result = rtlRender(ui, {
        wrapper: ({ children }) => (
            <MantineProvider theme={theme} defaultColorScheme="dark">
                <Notifications />
                {children}
            </MantineProvider>
        ),
    });
    return { user, ...result };
}

/**
 * Replace fetch with the demo API (src/demo/mockApi.js). Returns the spy so
 * tests can check which requests were made. Pass `fail: true` to make every
 * request fail with a 500, as when the backend is down.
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
