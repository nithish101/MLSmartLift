import { useSyncExternalStore } from 'react';
import { Button, Center, Skeleton, Stack, Text } from '@mantine/core';
import { reloadPage } from '../lib/reloadPage';

// The charts module (see charts.js), loaded once and shared by every chart.
// It starts downloading as soon as a page module loads, so the request runs
// alongside the page's API calls rather than after them. Every chart reads
// the same load state, so they all show the chart, or the error, together.
let state = { module: null, failed: false };
const listeners = new Set();

function setState(next) {
    state = next;
    listeners.forEach((listener) => listener());
}

function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

import('./charts').then(
    (module) => setState({ module, failed: false }),
    () => setState({ module: null, failed: true }),
);

// A browser remembers a failed import() of a URL and won't fetch it again,
// so the only real retry is a reload. The workout draft is kept in
// sessionStorage (useWorkoutDraft), so nothing typed is lost.

// A chart that fails to download (a dropped connection, or an old tab after a
// new release) only affects its own panel, not the whole page.
function ChartUnavailable({ h }) {
    return (
        <Center h={h}>
            <Stack gap="xs" align="center">
                <Text size="sm" c="dimmed" ta="center">
                    The chart couldn't load. Reloading the page usually fixes it.
                </Text>
                <Button size="md" variant="default" onClick={reloadPage}>
                    Reload
                </Button>
            </Stack>
        </Center>
    );
}

// Once the module is in memory a chart renders on its first pass. (React.lazy
// would suspend once even then, and React holds a suspended reveal ~300 ms.)
function lazyChart(name) {
    return function LazyChart(props) {
        const { module, failed } = useSyncExternalStore(subscribe, () => state);
        if (failed) return <ChartUnavailable h={props.h} />;
        if (!module) return <Skeleton h={props.h} radius="md" />;
        const Chart = module[name];
        return <Chart {...props} />;
    };
}

export const LineChart = lazyChart('LineChart');
export const BarChart = lazyChart('BarChart');
