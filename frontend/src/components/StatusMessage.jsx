import { Alert, Button, Grid, Paper, SimpleGrid, Skeleton, Stack } from '@mantine/core';
import { IconPlugConnectedX, IconRefresh } from '@tabler/icons-react';

// Placeholder in the shape of a page: a row of stat cards and two panels.
export function PageSkeleton({ label = 'Loading…' }) {
    return (
        <Stack gap="md" role="status" aria-label={label}>
            <SimpleGrid cols={{ base: 2, md: 4 }}>
                {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} height={96} radius="lg" />
                ))}
            </SimpleGrid>
            <Grid>
                <Grid.Col span={{ base: 12, md: 8 }}>
                    <Skeleton height={320} radius="lg" />
                </Grid.Col>
                <Grid.Col span={{ base: 12, md: 4 }}>
                    <Skeleton height={320} radius="lg" />
                </Grid.Col>
            </Grid>
        </Stack>
    );
}

export function LoadError({ onRetry }) {
    return (
        <Alert
            color="red"
            variant="light"
            radius="lg"
            icon={<IconPlugConnectedX size={20} />}
            title="Couldn't reach the SmartLift API"
        >
            <Stack gap="sm" align="flex-start">
                Check that the backend is running on port 8000, then try again.
                {onRetry && (
                    <Button
                        size="xs"
                        variant="light"
                        color="red"
                        leftSection={<IconRefresh size={14} />}
                        onClick={onRetry}
                    >
                        Try again
                    </Button>
                )}
            </Stack>
        </Alert>
    );
}

export function Panel({ children, ...props }) {
    return (
        <Paper p="lg" h="100%" {...props}>
            {children}
        </Paper>
    );
}

// Kept for the screens that have not moved to PageSkeleton yet.
export function Loading({ children }) {
    return <PageSkeleton label={typeof children === 'string' ? children : undefined} />;
}
