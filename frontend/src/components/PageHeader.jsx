import { Group, Stack, Text, Title } from '@mantine/core';

export default function PageHeader({ title, description, children }) {
    return (
        <Group justify="space-between" align="flex-end" gap="md" wrap="wrap">
            <Stack gap={4}>
                <Title order={2}>{title}</Title>
                {description && <Text c="dimmed" size="sm">{description}</Text>}
            </Stack>
            {children}
        </Group>
    );
}
