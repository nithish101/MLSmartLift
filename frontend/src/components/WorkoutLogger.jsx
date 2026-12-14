import { useState } from 'react';
import {
    ActionIcon,
    Alert,
    Badge,
    Button,
    Group,
    NumberInput,
    Paper,
    Select,
    SimpleGrid,
    Stack,
    Table,
    Text,
    Title,
    VisuallyHidden,
} from '@mantine/core';
import { IconAlertCircle, IconClockHour4, IconPlus, IconTrash } from '@tabler/icons-react';
import { api } from '../api';
import { formatLbs } from '../lib/format';
import {
    DEFAULT_BODYWEIGHT,
    RIR_OPTIONS,
    emptySets,
    isComplete,
    nextSet,
    sessionVolume,
    toWorkoutPayload,
} from '../lib/sets';
import ExercisePicker from './ExercisePicker';
import PageHeader from './PageHeader';

export default function WorkoutLogger({ onWorkoutLogged }) {
    const [exercise, setExercise] = useState('bench_press');
    const [bodyweight, setBodyweight] = useState(DEFAULT_BODYWEIGHT);
    const [sets, setSets] = useState(emptySets);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState(false);
    const [lastRecovery, setLastRecovery] = useState(null);

    const completeCount = sets.filter(isComplete).length;
    const volume = sessionVolume(sets);

    const addSet = () => setSets((prev) => [...prev, nextSet(prev)]);

    const removeSet = (index) =>
        setSets((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));

    const updateSet = (index, field, value) =>
        setSets((prev) => prev.map((s, i) => (i === index ? { ...s, [field]: value } : s)));

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (completeCount === 0) return;

        setSubmitting(true);
        setSubmitError(false);
        try {
            const result = await api.createWorkout(toWorkoutPayload(exercise, bodyweight, sets));
            setLastRecovery(result.recovery);
            setSets(emptySets());
            onWorkoutLogged?.(result);
        } catch (err) {
            console.error('Failed to log workout:', err);
            setSubmitError(true);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit}>
            <Stack gap="lg" maw={760} mx="auto">
                <PageHeader
                    title="Log workout"
                    description="Enter your working sets. RIR is how many more reps you could have done."
                />

                <Paper p="lg">
                    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                        <Stack gap={6}>
                            <Text size="sm" fw={500}>
                                Exercise
                            </Text>
                            <ExercisePicker
                                value={exercise}
                                onChange={setExercise}
                                labelKey="label"
                                fullWidth
                            />
                        </Stack>
                        <NumberInput
                            label="Bodyweight"
                            suffix=" lbs"
                            min={50}
                            max={700}
                            clampBehavior="blur"
                            allowNegative={false}
                            value={bodyweight}
                            onChange={setBodyweight}
                        />
                    </SimpleGrid>
                </Paper>

                <Paper p="lg">
                    <Group justify="space-between" mb="md">
                        <Group gap="xs">
                            <Title order={4}>Sets</Title>
                            <Badge variant="light" color={completeCount ? 'teal' : 'gray'}>
                                {completeCount} of {sets.length} complete
                            </Badge>
                        </Group>
                        <Button variant="light" size="xs" leftSection={<IconPlus size={14} />} onClick={addSet}>
                            Add set
                        </Button>
                    </Group>

                    <Table verticalSpacing={6} horizontalSpacing={6} withRowBorders={false} aria-label="Sets">
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th w={40}>Set</Table.Th>
                                <Table.Th>Weight (lbs)</Table.Th>
                                <Table.Th>Reps</Table.Th>
                                <Table.Th>RIR</Table.Th>
                                <Table.Th w={40}>
                                    <VisuallyHidden>Remove</VisuallyHidden>
                                </Table.Th>
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {sets.map((set, idx) => {
                                const n = idx + 1;
                                return (
                                    // Sets have no stable id; index keys are fine since rows are only appended or removed.
                                    <Table.Tr key={idx}>
                                        <Table.Td>
                                            <Text fw={600} c="dimmed" className="tabular">
                                                {n}
                                            </Text>
                                        </Table.Td>
                                        <Table.Td>
                                            <NumberInput
                                                hideControls
                                                inputMode="decimal"
                                                placeholder="135"
                                                min={0}
                                                max={1500}
                                                clampBehavior="blur"
                                                allowNegative={false}
                                                aria-label={`Set ${n} weight`}
                                                value={set.weight}
                                                onChange={(v) => updateSet(idx, 'weight', v)}
                                            />
                                        </Table.Td>
                                        <Table.Td>
                                            <NumberInput
                                                hideControls
                                                inputMode="numeric"
                                                placeholder="8"
                                                min={1}
                                                max={30}
                                                clampBehavior="blur"
                                                allowDecimal={false}
                                                allowNegative={false}
                                                aria-label={`Set ${n} reps`}
                                                value={set.reps}
                                                onChange={(v) => updateSet(idx, 'reps', v)}
                                            />
                                        </Table.Td>
                                        <Table.Td>
                                            <Select
                                                data={RIR_OPTIONS}
                                                allowDeselect={false}
                                                comboboxProps={{ withinPortal: true }}
                                                aria-label={`Set ${n} reps in reserve`}
                                                value={set.rir}
                                                onChange={(v) => updateSet(idx, 'rir', v)}
                                            />
                                        </Table.Td>
                                        <Table.Td>
                                            <ActionIcon
                                                variant="subtle"
                                                color="gray"
                                                aria-label={`Remove set ${n}`}
                                                onClick={() => removeSet(idx)}
                                                disabled={sets.length <= 1}
                                            >
                                                <IconTrash size={16} />
                                            </ActionIcon>
                                        </Table.Td>
                                    </Table.Tr>
                                );
                            })}
                        </Table.Tbody>
                    </Table>
                </Paper>

                {lastRecovery && (
                    <Alert
                        variant="light"
                        color="teal"
                        radius="lg"
                        icon={<IconClockHour4 size={20} />}
                        title={`Recovery: about ${lastRecovery.recovery_estimate}`}
                    >
                        Estimated rest before your next session of this lift.
                    </Alert>
                )}

                {submitError && (
                    <Alert
                        variant="light"
                        color="red"
                        radius="lg"
                        role="alert"
                        icon={<IconAlertCircle size={20} />}
                        title="The workout wasn't saved"
                    >
                        Check that the API is running and try again.
                    </Alert>
                )}

                <Group justify="space-between" align="center">
                    <Text size="sm" c="dimmed">
                        Session volume{' '}
                        <Text span fw={700} c="var(--mantine-color-text)" className="tabular">
                            {formatLbs(volume)}
                        </Text>
                    </Text>
                    <Button type="submit" size="md" loading={submitting} disabled={completeCount === 0}>
                        Log workout
                    </Button>
                </Group>
            </Stack>
        </form>
    );
}
