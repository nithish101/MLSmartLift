import { createTheme } from '@mantine/core';

// SmartLift's signal orange, spread into the ten shades Mantine expects.
// Shade 6 (#f15e14) is the brand color used for buttons and the active tab.
const signal = [
    '#fff0e6',
    '#ffdfcf',
    '#fbbd9f',
    '#f7996b',
    '#f47b3f',
    '#f26823',
    '#f15e14',
    '#d74e08',
    '#c04403',
    '#a83800',
];

// Warm near-black greys instead of Mantine's default blue-tinted dark palette.
// Index 7 is the page background in dark mode, 6 the input background,
// 4 the border color and 0 the main text color.
const dark = [
    '#ecebe6',
    '#c9c7c0',
    '#a3a19a',
    '#77756f',
    '#4a4945',
    '#3d3d39',
    '#2e2e2b',
    '#1c1c1a',
    '#141413',
    '#0e0e0d',
];

export const theme = createTheme({
    primaryColor: 'signal',
    primaryShade: { light: 6, dark: 5 },
    colors: { signal, dark },
    fontFamily: "'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    fontFamilyMonospace: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
    headings: {
        fontFamily: "'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        fontWeight: '650',
    },
    defaultRadius: 'md',
    cursorType: 'pointer',
    components: {
        Paper: { defaultProps: { withBorder: true, radius: 'lg' } },
        Card: { defaultProps: { withBorder: true, radius: 'lg' } },
    },
});
