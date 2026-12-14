import { useEffect, useState } from 'react';
import { Button, Center, Skeleton, Stack, Text } from '@mantine/core';

// The charts module (see charts.js), loaded once and shared by every chart.
// It starts downloading as soon as a page module loads, so the request runs
// alongside the page's API calls rather than after them.
let loaded = null;
let loading = null;

function loadCharts() {
    if (!loading) {
        loading = import('./charts').then(
            (module) => {
                loaded = module;
                return module;
            },
            (error) => {
                // Forget the failure so Retry can download it again.
                loading = null;
                throw error;
            },
        );
    }
    return loading;
}

loadCharts().catch(() => {
    // The chart that renders first reports the error and offers a retry.
});

// Once the module is in memory a chart renders straight away. (React.lazy
// would suspend once even then, and React holds a suspended reveal ~300 ms.)
function useChartsModule() {
    const [state, setState] = useState(() => ({ module: loaded, failed: false }));

    useEffect(() => {
        if (state.module || state.failed) return undefined;
        let active = true;
        loadCharts().then(
            (module) => active && setState({ module, failed: false }),
            () => active && setState({ module: null, failed: true }),
        );
        return () => {
            active = false;
        };
    }, [state.module, state.failed]);

    const retry = () => setState({ module: loaded, failed: false });
    return { ...state, retry };
}

// A chart that fails to download (a dropped connection, or an old tab after a
// new release) only affects its own panel, not the whole page.
function ChartUnavailable({ h, onRetry }) {
    return (
        <Center h={h}>
            <Stack gap="xs" align="center">
                <Text size="sm" c="dimmed">
                    The chart couldn't load.
                </Text>
                <Button size="md" variant="default" onClick={onRetry}>
                    Retry
                </Button>
            </Stack>
        </Center>
    );
}

function lazyChart(name) {
    return function LazyChart(props) {
        const { module, failed, retry } = useChartsModule();
        if (failed) return <ChartUnavailable h={props.h} onRetry={retry} />;
        if (!module) return <Skeleton h={props.h} radius="md" />;
        const Chart = module[name];
        return <Chart {...props} />;
    };
}

export const LineChart = lazyChart('LineChart');
export const BarChart = lazyChart('BarChart');
