import { ActionIcon, Button, createTheme } from '@mantine/core';

// SmartLift's signal orange, spread into the ten shades Mantine expects.
// Filled buttons use shade 5 in dark mode with dark text and shade 8 in light
// mode with white text. Both pass WCAG AA (about 6:1 and 5:1). Charts use
// shade 5 in both schemes.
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

function primaryFilledText(colorVar) {
    return (_theme, props) => {
        const filled = props.variant === undefined || props.variant === 'filled';
        const primary = props.color === undefined || props.color === 'signal';
        return filled && primary ? { root: { [colorVar]: 'var(--mantine-primary-color-contrast)' } } : { root: {} };
    };
}

export const theme = createTheme({
    primaryColor: 'signal',
    primaryShade: { light: 8, dark: 5 },
    autoContrast: true,
    // With autoContrast, Mantine sets --mantine-primary-color-contrast per
    // scheme from this threshold: dark text on shade 5 (white would be only
    // 3.1:1) and white on shade 8.
    luminanceThreshold: 0.25,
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
        // autoContrast picks one text color for filled buttons from the light
        // scheme's shade, so it would put white on shade 5 in dark mode. Use the
        // per-scheme contrast variable for primary filled buttons instead.
        Button: Button.extend({ vars: primaryFilledText('--button-color') }),
        ActionIcon: ActionIcon.extend({ vars: primaryFilledText('--ai-color') }),
        Paper: { defaultProps: { withBorder: true, radius: 'lg' } },
        Card: { defaultProps: { withBorder: true, radius: 'lg' } },
    },
});

// Mantine's light-mode dimmed text (gray 6) is 3.3:1 on white, too faint for
// the small labels this app uses. This warm gray is 5.9:1. Placeholders get
// warm grays that pass 4.5:1 on the input background in each scheme.
export const cssVariablesResolver = () => ({
    variables: {},
    light: { '--mantine-color-dimmed': '#66645e', '--mantine-color-placeholder': '#77756f' },
    dark: { '--mantine-color-placeholder': '#a3a19a' },
});
