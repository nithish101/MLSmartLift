import { useState } from 'react';
import {
    Alert,
    Badge,
    Grid,
    Group,
    Paper,
    Progress,
    SimpleGrid,
    Stack,
    Text,
    ThemeIcon,
    Title,
} from '@mantine/core';
import { BarChart } from '@mantine/charts';
import { IconAlertTriangle, IconBulb, IconInfoCircle, IconSparkles } from '@tabler/icons-react';
import { api } from '../api';
import { useExerciseData } from '../hooks/useExerciseData';
import { confidenceColor, predictionAccuracy } from '../lib/accuracy';
import { formatShortDate } from '../lib/format';
import ExercisePicker from './ExercisePicker';
import PageHeader from './PageHeader';
import { LoadError, PageSkeleton, Panel } from './StatusMessage';

const loadCoach = (exercise) =>
    Promise.all([
        api.getRecommendation(exercise),
        api.getPredictedVsActual(exercise),
        api.getAlerts(exercise),
    ]).then(([rec, pva, alerts]) => ({ rec, pva, alerts }));

const ALERT_STYLES = {
    warning: { label: 'Warning', color: 'yellow', icon: IconAlertTriangle },
    info: { label: 'Info', color: 'blue', icon: IconInfoCircle },
    tip: { label: 'Tip', color: 'teal', icon: IconBulb },
};

export default function Recommendation() {
    const [exercise, setExercise] = useState('bench_press');
    const { data, error, loading, reload } = useExerciseData(exercise, loadCoach);

    return (
        <Stack gap="lg">
            <PageHeader title="AI Coach" description="What to lift next session, and how well the model has called it so far.">
                <ExercisePicker value={exercise} onChange={setExercise} />
            </PageHeader>

            {loading && <PageSkeleton label="Generating recommendation" />}
            {!loading && error && <LoadError onRetry={reload} />}
            {!loading && data && <CoachBody {...data} />}
        </Stack>
    );
}

function NextWorkout({ rec }) {
    const confidence = Math.round(rec.confidence * 100);
    const color = confidenceColor(rec.confidence);

    return (
        <Paper p="lg" aria-labelledby="next-workout">
            <Group gap="xs" mb="sm">
                <ThemeIcon variant="light" size="md" radius="md">
                    <IconSparkles size={16} />
                </ThemeIcon>
                <Text id="next-workout" size="xs" c="dimmed" tt="uppercase" fw={600}>
                    Next workout
                </Text>
            </Group>

            <Group gap={8} align="baseline">
                <Text fz={64} fw={800} lh={1} c="signal" className="tabular" data-testid="recommended-weight">
                    {rec.recommended_weight}
                </Text>
                <Text size="xl" c="dimmed" fw={500}>
                    lbs
                </Text>
            </Group>

            <SimpleGrid cols={3} mt="lg" spacing="sm">
                <Stat label="Expected reps" value={rec.expected_reps} />
                <Stat label="Target RIR" value={rec.target_rir} />
                <Stat label="Confidence" value={`${confidence}%`} />
            </SimpleGrid>

            <Progress
                mt="md"
                value={confidence}
                color={color}
                size="sm"
                aria-label={`Model confidence ${confidence}%`}
            />
            <Text size="xs" c="dimmed" mt="xs">
                Confidence is highest when the predicted reps sit in the middle of the 5 to 9 rep target.
            </Text>
        </Paper>
    );
}

function Stat({ label, value }) {
    return (
        <div>
            <Text size="xs" c="dimmed">
                {label}
            </Text>
            <Text fw={700} size="xl" className="tabular">
                {value}
            </Text>
        </div>
    );
}

function Alerts({ alerts }) {
    if (alerts.length === 0) return null;
    return (
        <Stack gap="sm" aria-label="Progression alerts" component="section">
            <Title order={4}>Progression alerts</Title>
            {alerts.map((alert) => {
                const style = ALERT_STYLES[alert.type] ?? ALERT_STYLES.info;
                return (
                    <Alert
                        key={alert.message}
                        variant="light"
                        color={style.color}
                        radius="lg"
                        title={style.label}
                        icon={<style.icon size={18} />}
                    >
                        {alert.message}
                    </Alert>
                );
            })}
        </Stack>
    );
}

function PredictedVsActual({ rows }) {
    const accuracy = predictionAccuracy(rows);
    const data = rows.map((r) => ({ ...r, day: formatShortDate(r.date) }));

    return (
        <Panel>
            <Group justify="space-between" mb="xs" align="flex-start">
                <div>
                    <Title order={4}>Predicted vs actual</Title>
                    <Text size="xs" c="dimmed">
                        reps per session
                    </Text>
                </div>
                {accuracy && (
                    <Badge variant="light" color="gray" size="lg" className="tabular">
                        ±{accuracy.meanError.toFixed(1)} reps avg
                    </Badge>
                )}
            </Group>

            {accuracy ? (
                <>
                    <BarChart
                        h={300}
                        data={data}
                        dataKey="day"
                        series={[
                            { name: 'predicted_reps', label: 'Predicted', color: 'gray.6' },
                            { name: 'actual_reps', label: 'Actual', color: 'signal.5' },
                        ]}
                        withLegend
                        legendProps={{ verticalAlign: 'top', height: 36 }}
                        gridAxis="y"
                        tickLine="none"
                        maxBarWidth={14}
                        yAxisProps={{ allowDecimals: false, width: 32 }}
                        xAxisProps={{ minTickGap: 16 }}
                    />
                    <Text size="sm" c="dimmed" mt="sm">
                        Within one rep in {Math.round(accuracy.withinOne * 100)}% of {accuracy.sessions} sessions.
                    </Text>
                </>
            ) : (
                <Text size="sm" c="dimmed" py="xl" ta="center">
                    Log a few sessions to compare predictions with what you lifted.
                </Text>
            )}
        </Panel>
    );
}

function CoachBody({ rec, pva, alerts }) {
    return (
        <Grid>
            <Grid.Col span={{ base: 12, md: 5 }}>
                <Stack gap="md">
                    <NextWorkout rec={rec} />
                    <Alerts alerts={alerts} />
                </Stack>
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 7 }}>
                <PredictedVsActual rows={pva} />
            </Grid.Col>
        </Grid>
    );
}
