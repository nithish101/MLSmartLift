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
import { notifications } from '@mantine/notifications';
import { IconAlertCircle, IconCircleCheck, IconPlus, IconTrash } from '@tabler/icons-react';
import { api } from '../api';
import { EXERCISES } from '../exercises';
import { formatLbs } from '../lib/format';
import { LIMITS } from '../lib/limits';
import {
    DEFAULT_BODYWEIGHT,
    RIR_OPTIONS,
    emptySets,
    isComplete,
    nextSet,
    sessionVolume,
    toWorkoutPayload,
    workoutErrors,
} from '../lib/sets';
import ExercisePicker from './ExercisePicker';
import PageHeader from './PageHeader';
import classes from './WorkoutLogger.module.css';

const SUBMIT_ERRORS = {
    rejected: {
        title: "SmartLift didn't accept that workout",
        body: 'One of the values is outside what SmartLift can log. Check the sets and try again.',
    },
    unreachable: {
        title: "The workout wasn't saved",
        body: "Couldn't connect to SmartLift. Check your connection and try again. Your sets are still here.",
    },
};

export default function WorkoutLogger({ exercise, onExerciseChange, onWorkoutLogged }) {
    const [bodyweight, setBodyweight] = useState(DEFAULT_BODYWEIGHT);
    const [sets, setSets] = useState(emptySets);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState(null);
    // Field errors show only after the first submit attempt, then update live.
    const [showErrors, setShowErrors] = useState(false);
    // The last saved workout's lift and recovery estimate.
    const [lastLogged, setLastLogged] = useState(null);

    const completeCount = sets.filter(isComplete).length;
    const volume = sessionVolume(sets);
    const errors = workoutErrors(bodyweight, sets);
    const shown = showErrors ? errors : { sets: [] };
    const exerciseLabel = EXERCISES.find((e) => e.id === exercise)?.label.toLowerCase();

    const addSet = () => setSets((prev) => (prev.length >= LIMITS.maxSets ? prev : [...prev, nextSet(prev)]));

    const removeSet = (index) => {
        if (sets.length <= 1) return;
        const removed = sets[index];
        setSets((prev) => prev.filter((_, i) => i !== index));
        if (!isComplete(removed)) return;
        // Deleting is one tap on a small screen, so offer a way back.
        const id = notifications.show({
            message: (
                <Group justify="space-between" wrap="nowrap">
                    <Text size="sm">Set {index + 1} removed</Text>
                    <Button
                        size="compact-sm"
                        variant="subtle"
                        onClick={() => {
                            setSets((prev) => [...prev.slice(0, index), removed, ...prev.slice(index)]);
                            notifications.hide(id);
                        }}
                    >
                        Undo
                    </Button>
                </Group>
            ),
        });
    };

    const updateSet = (index, field, value) =>
        setSets((prev) => prev.map((s, i) => (i === index ? { ...s, [field]: value } : s)));

    const handleSubmit = async (event) => {
        event.preventDefault();
        // Mantine clamps number inputs on blur only, and Enter submits without a
        // blur, so check the values against the API's limits here.
        setShowErrors(true);
        if (errors.hasErrors) return;

        setSubmitting(true);
        setSubmitError(null);
        try {
            const result = await api.createWorkout(toWorkoutPayload(exercise, bodyweight, sets));
            setLastLogged({ exercise, recovery: result.recovery });
            setSets(emptySets());
            setShowErrors(false);
            onWorkoutLogged?.(result);
        } catch (err) {
            console.error('Failed to log workout:', err);
            setSubmitError(err.isRejected ? SUBMIT_ERRORS.rejected : SUBMIT_ERRORS.unreachable);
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
                                onChange={onExerciseChange}
                                labelKey="label"
                                fullWidth
                            />
                        </Stack>
                        <NumberInput
                            label="Bodyweight"
                            suffix=" lbs"
                            min={LIMITS.bodyweight.min}
                            max={LIMITS.bodyweight.max}
                            clampBehavior="blur"
                            allowNegative={false}
                            value={bodyweight}
                            onChange={setBodyweight}
                            error={shown.bodyweight}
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
                        <Button
                            variant="light"
                            leftSection={<IconPlus size={16} />}
                            onClick={addSet}
                            disabled={sets.length >= LIMITS.maxSets}
                        >
                            Add set
                        </Button>
                    </Group>

                    {/* Fixed layout splits the width evenly between the three inputs, so a
                        phone screen still fits "155" and the RIR value. */}
                    <Table
                        layout="fixed"
                        verticalSpacing={6}
                        horizontalSpacing={4}
                        withRowBorders={false}
                        aria-label="Sets"
                    >
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th w={36}>Set</Table.Th>
                                <Table.Th>Weight (lbs)</Table.Th>
                                <Table.Th>Reps</Table.Th>
                                <Table.Th>RIR</Table.Th>
                                <Table.Th w={52}>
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
                                                size="md"
                                                classNames={{ wrapper: classes.setInput }}
                                                inputMode="decimal"
                                                placeholder="lbs"
                                                min={0}
                                                max={LIMITS.weight.max}
                                                clampBehavior="blur"
                                                allowNegative={false}
                                                aria-label={`Set ${n} weight`}
                                                value={set.weight}
                                                onChange={(v) => updateSet(idx, 'weight', v)}
                                                error={shown.sets[idx]?.weight}
                                            />
                                        </Table.Td>
                                        <Table.Td>
                                            <NumberInput
                                                hideControls
                                                size="md"
                                                classNames={{ wrapper: classes.setInput }}
                                                inputMode="numeric"
                                                placeholder="reps"
                                                min={LIMITS.reps.min}
                                                max={LIMITS.reps.max}
                                                clampBehavior="blur"
                                                allowDecimal={false}
                                                allowNegative={false}
                                                aria-label={`Set ${n} reps`}
                                                value={set.reps}
                                                onChange={(v) => updateSet(idx, 'reps', v)}
                                                error={shown.sets[idx]?.reps}
                                            />
                                        </Table.Td>
                                        <Table.Td>
                                            <Select
                                                data={RIR_OPTIONS}
                                                size="md"
                                                classNames={{ wrapper: classes.setInput }}
                                                rightSectionWidth={26}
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
                                                size="xl"
                                                aria-label={`Remove set ${n}`}
                                                onClick={() => removeSet(idx)}
                                                disabled={sets.length <= 1}
                                            >
                                                <IconTrash size={18} />
                                            </ActionIcon>
                                        </Table.Td>
                                    </Table.Tr>
                                );
                            })}
                        </Table.Tbody>
                    </Table>
                </Paper>

                {lastLogged?.exercise === exercise && (
                    <Alert
                        variant="light"
                        color="teal"
                        radius="lg"
                        role="status"
                        icon={<IconCircleCheck size={20} />}
                        title="Workout logged"
                    >
                        Rest about {lastLogged.recovery.recovery_estimate} before your next {exerciseLabel} session.
                    </Alert>
                )}

                {showErrors && errors.form && (
                    <Text size="sm" c="red" role="alert">
                        {errors.form}
                    </Text>
                )}

                {submitError && (
                    <Alert
                        variant="light"
                        color="red"
                        radius="lg"
                        role="alert"
                        icon={<IconAlertCircle size={20} />}
                        title={submitError.title}
                    >
                        {submitError.body}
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
