import {
    Code,
    Divider,
    Drawer,
    Group,
    List,
    Paper,
    Progress,
    SimpleGrid,
    Stack,
    Text,
    Title,
    useMantineTheme,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';

const FEATURES = [
    { name: 'Weight lifted', pct: 35.7, desc: 'The load on the bar for the set' },
    { name: 'Bodyweight', pct: 32.7, desc: 'Relative strength depends on how much you weigh' },
    { name: 'Progression trend', pct: 11.8, desc: 'Slope of your top-set weight over the last five sessions' },
    { name: 'Exercise type', pct: 10.2, desc: 'Bench press, squat or deadlift' },
    { name: 'Volume score', pct: 5.4, desc: 'Training stress from your latest session' },
    { name: 'Sets', pct: 1.5, desc: 'Average working sets per session' },
    { name: 'RIR', pct: 1.5, desc: 'Reps in reserve: how close the set was to failure' },
    { name: 'Frequency', pct: 1.1, desc: 'Sessions in the last week' },
];

const MAX_PCT = Math.max(...FEATURES.map((f) => f.pct));

const PERFORMANCE = [
    { label: 'Mean absolute error', value: '1.15 reps' },
    { label: 'R² score', value: '0.38' },
    { label: 'Training samples', value: '5,559' },
    { label: 'Trees', value: '200' },
];

function Section({ title, children }) {
    return (
        <Stack gap="xs">
            <Title order={4}>{title}</Title>
            {children}
        </Stack>
    );
}

export default function ModelExplainer({ opened, onClose }) {
    const theme = useMantineTheme();
    const isWide = useMediaQuery(`(min-width: ${theme.breakpoints.sm})`, true, { getInitialValueInEffect: false });

    return (
        <Drawer
            opened={opened}
            onClose={onClose}
            position={isWide ? 'right' : 'bottom'}
            size={isWide ? 'lg' : '90%'}
            title={<Text fw={700} size="lg">How SmartLift works</Text>}
            padding="lg"
        >
            <Stack gap="xl">
                <Section title="The model">
                    <Text size="sm">
                        SmartLift uses a <strong>gradient boosting regressor</strong> trained on strength
                        progression data. Given a weight and your recent training, it predicts how many reps
                        you can do.
                    </Text>
                    <Text size="sm" c="dimmed">
                        Gradient boosting builds decision trees one after another, each correcting the errors of
                        the trees before it. It does well on tabular data like workout logs and still shows which
                        inputs matter most.
                    </Text>
                </Section>

                <Section title="What the model looks at">
                    <Stack gap="sm">
                        {FEATURES.map((f) => (
                            <div key={f.name}>
                                <Group justify="space-between" gap="xs" mb={4}>
                                    <Text size="sm" fw={500}>{f.name}</Text>
                                    <Text size="sm" fw={600} className="tabular">{f.pct}%</Text>
                                </Group>
                                <Progress
                                    value={(f.pct / MAX_PCT) * 100}
                                    size="sm"
                                    aria-label={`${f.name}: ${f.pct}% of feature importance`}
                                />
                                <Text size="xs" c="dimmed" mt={4}>{f.desc}</Text>
                            </div>
                        ))}
                    </Stack>
                </Section>

                <Divider />

                <Section title="From prediction to recommendation">
                    <List size="sm" spacing={4}>
                        <List.Item>Predict reps at your current working weight.</List.Item>
                        <List.Item>More than 9 predicted reps: add 5 lbs.</List.Item>
                        <List.Item>Fewer than 5 predicted reps: take off 5 lbs.</List.Item>
                        <List.Item>Otherwise keep the weight, aiming for 5 to 9 reps with 2 in reserve.</List.Item>
                    </List>
                </Section>

                <Section title="Estimated 1RM">
                    <Text size="sm">
                        One-rep max uses the <strong>Epley formula</strong>, counting reps in reserve as reps you
                        could have done:
                    </Text>
                    <Code block>e1RM = weight × (1 + (reps + RIR) / 30)</Code>
                </Section>

                <Section title="Volume score (0 to 100)">
                    <Text size="sm">
                        Weekly training stress. Sets closer to failure count for more, and squats and deadlifts
                        count for more than bench press because they take longer to recover from.
                    </Text>
                </Section>

                <Section title="Recovery estimate">
                    <Text size="sm">
                        After each workout SmartLift estimates how long to rest, from the muscle group, how hard
                        the sets were and how many you did. It ranges from one to three days.
                    </Text>
                </Section>

                <Section title="Model performance">
                    <SimpleGrid cols={2} spacing="sm">
                        {PERFORMANCE.map((m) => (
                            <Paper key={m.label} p="sm" radius="md">
                                <Text size="xs" c="dimmed" tt="uppercase" fw={600}>{m.label}</Text>
                                <Text fw={700} size="lg" className="tabular">{m.value}</Text>
                            </Paper>
                        ))}
                    </SimpleGrid>
                    <Text size="xs" c="dimmed">Measured on a held-out 20% of the training data.</Text>
                </Section>
            </Stack>
        </Drawer>
    );
}
