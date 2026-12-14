import { Alert, Button, Grid, SimpleGrid, Skeleton, Stack } from '@mantine/core';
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
            title="Couldn't load your training data"
        >
            <Stack gap="sm" align="flex-start">
                SmartLift isn't responding. Check your connection, then try again.
                {onRetry && (
                    <Button
                        size="md"
                        variant="light"
                        color="red"
                        leftSection={<IconRefresh size={16} />}
                        onClick={onRetry}
                    >
                        Try again
                    </Button>
                )}
            </Stack>
        </Alert>
    );
}
