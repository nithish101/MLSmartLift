import {
    Badge,
    Button,
    Center,
    Grid,
    Group,
    RingProgress,
    SimpleGrid,
    Stack,
    Text,
    Title,
} from '@mantine/core';
import { BarChart, LineChart } from './LazyChart';
import {
    IconArrowDownRight,
    IconArrowUpRight,
    IconBarbell,
    IconCalendarStats,
    IconFlame,
    IconTrophy,
} from '@tabler/icons-react';
import { api } from '../api';
import { useExerciseData } from '../hooks/useExerciseData';
import { formatShortDate, formatWeek } from '../lib/format';
import { summarizeProgress } from '../lib/progress';
import { volumeBand } from '../lib/volume';
import ExercisePicker from './ExercisePicker';
import PageHeader from './PageHeader';
import StatCard from './StatCard';
import Panel from './Panel';
import { LoadError, PageSkeleton } from './StatusMessage';

const loadDashboard = (exercise) =>
    Promise.all([api.getProgress(exercise), api.getVolumeScore(exercise)]).then(
        ([progress, volume]) => ({ progress, volume }),
    );

export default function Dashboard({ exercise, onExerciseChange, onLogWorkout }) {
    const { data, error, loading, reload } = useExerciseData(exercise, loadDashboard);

    return (
        <Stack gap="lg">
            <PageHeader title="Progress" description="Estimated one-rep max and weekly training volume.">
                <ExercisePicker value={exercise} onChange={onExerciseChange} />
            </PageHeader>

            {loading && <PageSkeleton label="Loading dashboard" />}
            {!loading && error && <LoadError onRetry={reload} />}
            {!loading && data && <DashboardBody {...data} onLogWorkout={onLogWorkout} />}
        </Stack>
    );
}

function NoSessions({ onLogWorkout }) {
    return (
        <Panel>
            <Center mih={240}>
                <Stack align="center" gap="xs">
                    <IconBarbell size={36} stroke={1.5} color="var(--mantine-color-dimmed)" />
                    <Text fw={600}>No sessions yet</Text>
                    <Text size="sm" c="dimmed" ta="center" maw={320}>
                        Log a workout for this lift to start tracking your estimated 1RM.
                    </Text>
                    {onLogWorkout && (
                        <Button mt="xs" onClick={onLogWorkout}>
                            Log a workout
                        </Button>
                    )}
                </Stack>
            </Center>
        </Panel>
    );
}

function DashboardBody({ progress, volume, onLogWorkout }) {
    if (progress.length === 0) {
        return <NoSessions onLogWorkout={onLogWorkout} />;
    }

    const { latest, change, best, sessions } = summarizeProgress(progress);
    // Pick the sign from the rounded value, so a 0.3 lb dip reads "+0", not a red "−0".
    const roundedChange = Math.round(change);
    const up = roundedChange >= 0;
    const band = volumeBand(volume.current_score);

    const chartData = progress.map((p) => ({ ...p, day: formatShortDate(p.date) }));
    const weeks = volume.weekly_scores.map((w) => ({ ...w, label: formatWeek(w.week) }));

    return (
        <Stack gap="md">
            <SimpleGrid cols={{ base: 2, md: 4 }}>
                <StatCard label="Est. 1RM" value={Math.round(latest)} unit="lbs" icon={IconTrophy} />
                <StatCard
                    label="Change"
                    value={`${up ? '+' : '−'}${Math.abs(roundedChange)}`}
                    unit="lbs"
                    icon={up ? IconArrowUpRight : IconArrowDownRight}
                    color={up ? 'teal' : 'red'}
                >
                    <Text size="xs" c="dimmed" mt={6}>
                        since your first session
                    </Text>
                </StatCard>
                <StatCard
                    label="Volume score"
                    value={volume.current_score}
                    unit="/ 100"
                    icon={IconFlame}
                    color={band.color}
                >
                    <Text size="xs" c={band.color} fw={600} mt={6}>
                        {band.label}
                    </Text>
                </StatCard>
                <StatCard label="Sessions" value={sessions} icon={IconCalendarStats} color="gray">
                    <Text size="xs" c="dimmed" mt={6}>
                        best 1RM {Math.round(best)} lbs
                    </Text>
                </StatCard>
            </SimpleGrid>

            <Grid>
                <Grid.Col span={{ base: 12, md: 8 }}>
                    <Panel>
                        <Group justify="space-between" mb="md">
                            <Title order={4}>Estimated 1RM</Title>
                            <Text size="xs" c="dimmed">lbs, best set per day</Text>
                        </Group>
                        <LineChart
                            h={280}
                            data={chartData}
                            dataKey="day"
                            series={[{ name: 'estimated_1rm', label: 'Est. 1RM', color: 'signal.5' }]}
                            curveType="linear"
                            strokeWidth={2.5}
                            gridAxis="x"
                            tickLine="none"
                            valueFormatter={(v) => `${v.toFixed(1)} lbs`}
                            yAxisProps={{
                                domain: ['dataMin - 5', 'dataMax + 5'],
                                width: 40,
                                tickFormatter: (v) => Math.round(v),
                            }}
                            xAxisProps={{ minTickGap: 24 }}
                        />
                    </Panel>
                </Grid.Col>

                <Grid.Col span={{ base: 12, md: 4 }}>
                    <Panel>
                        <Group justify="space-between" mb="xs">
                            <Title order={4}>Weekly volume</Title>
                            <Badge variant="light" color={band.color}>
                                {band.label}
                            </Badge>
                        </Group>
                        <Group wrap="nowrap" gap="md">
                            <RingProgress
                                size={112}
                                thickness={10}
                                roundCaps
                                sections={[{ value: volume.current_score, color: band.color }]}
                                aria-label={`Volume score ${volume.current_score} of 100`}
                                label={
                                    <Text ta="center" fw={700} size="xl" className="tabular">
                                        {volume.current_score}
                                    </Text>
                                }
                            />
                            <Text size="sm" c="dimmed">
                                {volume.interpretation}
                            </Text>
                        </Group>
                        {weeks.length > 0 && (
                            <BarChart
                                mt="md"
                                h={150}
                                data={weeks}
                                dataKey="label"
                                series={[{ name: 'score', label: 'Score', color: 'signal.5' }]}
                                gridAxis="x"
                                tickLine="none"
                                maxBarWidth={24}
                                yAxisProps={{ domain: [0, 100], ticks: [0, 50, 100], width: 32 }}
                            />
                        )}
                    </Panel>
                </Grid.Col>
            </Grid>
        </Stack>
    );
}
