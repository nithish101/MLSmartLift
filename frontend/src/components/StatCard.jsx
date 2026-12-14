import { Group, Paper, Text, ThemeIcon } from '@mantine/core';

export default function StatCard({ label, value, unit, icon: Icon, color = 'signal', children }) {
    return (
        <Paper p="md">
            <Group justify="space-between" align="flex-start" wrap="nowrap">
                <Text size="xs" c="dimmed" tt="uppercase" fw={600} lh={1.3}>
                    {label}
                </Text>
                {Icon && (
                    <ThemeIcon variant="light" color={color} size="md" radius="md">
                        <Icon size={16} />
                    </ThemeIcon>
                )}
            </Group>
            <Group gap={6} align="baseline" mt="xs" wrap="nowrap">
                <Text fz={28} fw={700} lh={1} className="tabular">
                    {value}
                </Text>
                {unit && (
                    <Text size="sm" c="dimmed">
                        {unit}
                    </Text>
                )}
            </Group>
            {children}
        </Paper>
    );
}
