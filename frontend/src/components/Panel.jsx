import { Paper } from '@mantine/core';

// A bordered surface that fills its grid cell, used for the chart panels.
export default function Panel({ children, ...props }) {
    return (
        <Paper p="lg" h="100%" {...props}>
            {children}
        </Paper>
    );
}
