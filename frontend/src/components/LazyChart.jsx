import { Suspense, lazy } from 'react';
import { Skeleton } from '@mantine/core';

// Start downloading the charts as soon as a page module loads, so the request
// runs alongside the page's API calls rather than after them.
const chartsModule = import('./charts');

const LazyLineChart = lazy(() => chartsModule.then((m) => ({ default: m.LineChart })));
const LazyBarChart = lazy(() => chartsModule.then((m) => ({ default: m.BarChart })));

function withFallback(chart) {
    const Chart = chart;
    return function ChartWithFallback(props) {
        return (
            <Suspense fallback={<Skeleton h={props.h} radius="md" />}>
                <Chart {...props} />
            </Suspense>
        );
    };
}

export const LineChart = withFallback(LazyLineChart);
export const BarChart = withFallback(LazyBarChart);
