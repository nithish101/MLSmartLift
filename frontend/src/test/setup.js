import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    // The color scheme toggle persists its choice; start every test in the default.
    window.localStorage.clear();
    // The workout draft is kept for the tab's lifetime.
    window.sessionStorage.clear();
    document.documentElement.removeAttribute('data-mantine-color-scheme');
});

// jsdom lacks these browser APIs, which Mantine and Recharts use.
// https://mantine.dev/guides/vitest/
Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
    }),
});

class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
}
window.ResizeObserver = ResizeObserverStub;

window.HTMLElement.prototype.scrollIntoView = () => {};

const { getComputedStyle } = window;
window.getComputedStyle = (elt) => getComputedStyle(elt);
