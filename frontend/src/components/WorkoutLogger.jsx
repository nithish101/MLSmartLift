import { useEffect, useRef, useState } from 'react';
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
    RIR_OPTIONS,
    isComplete,
    isTouched,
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
    // A 5xx can come after the database commit, so don't promise it wasn't saved.
    server: {
        title: 'The workout may not have been saved',
        body: "SmartLift ran into an error. Check your Dashboard, then try again if it isn't there. Your sets are still here.",
    },
    // The request may have reached the server and been saved after we gave up
    // waiting, so don't invite a retry that would log the workout twice.
    timedOut: {
        title: "SmartLift didn't answer in time",
        body: 'The workout may still have been saved. Check your Dashboard before logging it again. Your sets are still here.',
    },
    // SmartLift said it saved the workout but the reply was cut off.
    answerLost: {
        title: "SmartLift's reply didn't come through",
        body: 'The workout was most likely saved. Check your Dashboard before logging it again. Your sets are still here.',
    },
    unreachable: {
        title: "The workout wasn't saved",
        body: "Couldn't connect to SmartLift. Check your connection and try again. Your sets are still here.",
    },
};

function submitError(err) {
    if (err.answerLost) return SUBMIT_ERRORS.answerLost;
    if (err.timedOut) return SUBMIT_ERRORS.timedOut;
    if (err.isRejected) return SUBMIT_ERRORS.rejected;
    if (err.isServerError) return SUBMIT_ERRORS.server;
    return SUBMIT_ERRORS.unreachable;
}

// The RIR field is narrow on a phone, so it shows "Fail"; the list spells it out.
const RIR_OPTION_TEXT = { '-1': 'Failure (missed a rep)' };

export default function WorkoutLogger({ exercise, onExerciseChange, draft }) {
    // App holds the draft (useWorkoutDraft) so it outlives this page.
    const { bodyweight, setBodyweight, sets, setSets, clearSets } = draft;
    const addSetRef = useRef(null);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);
    // Field errors show only after the first submit attempt, then update live.
    const [showErrors, setShowErrors] = useState(false);
    // The last saved workout's lift and recovery estimate.
    const [lastLogged, setLastLogged] = useState(null);

    const errors = workoutErrors(bodyweight, sets);
    // Complete and within the API's limits, so it will be saved as typed.
    const validSets = sets.filter((set, i) => isComplete(set) && !errors.sets[i].weight && !errors.sets[i].reps);
    const completeCount = validSets.length;
    const volume = sessionVolume(validSets);
    // Before the first submit, only flag values that are out of range, not
    // fields that are still empty.
    const shown = showErrors ? errors : workoutErrors(bodyweight, sets, { missing: false });
    const exerciseLabel = EXERCISES.find((e) => e.id === exercise)?.label.toLowerCase();

    const addSet = () => setSets((prev) => (prev.length >= LIMITS.maxSets ? prev : [...prev, nextSet(prev)]));

    // Sets removed while an Undo offer is open, newest last. Undo puts back
    // the newest; undoing in reverse order puts each one back where it was.
    const removedRef = useRef([]);
    // Each offer gets its own id and a fresh 8 seconds; Mantine's update()
    // would keep the first offer's timer.
    const toastRef = useRef({ seq: 0, id: null });

    const hideUndo = () => {
        if (toastRef.current.id) notifications.hide(toastRef.current.id);
    };

    const showUndo = () => {
        const previous = toastRef.current.id;
        toastRef.current.seq += 1;
        const id = `remove-set-undo-${toastRef.current.seq}`;
        toastRef.current.id = id;
        if (previous) notifications.hide(previous);
        const removed = removedRef.current;
        const latest = removed[removed.length - 1];
        notifications.show({
            id,
            autoClose: 8000,
            // Only the offer on screen owns the list; replaced offers leave it alone.
            onClose: () => {
                if (toastRef.current.id !== id) return;
                toastRef.current.id = null;
                removedRef.current = [];
            },
            message: (
                <Group justify="space-between" wrap="nowrap">
                    <Text size="sm">
                        Set {latest.index + 1} removed
                        {removed.length > 1 && ` (${removed.length} to undo)`}
                    </Text>
                    <Button size="sm" variant="subtle" onClick={undoRemove}>
                        Undo
                    </Button>
                </Group>
            ),
        });
    };

    const undoRemove = () => {
        const latest = removedRef.current.pop();
        if (!latest) return;
        setSets((prev) => [...prev.slice(0, latest.index), latest.set, ...prev.slice(latest.index)]);
        if (removedRef.current.length) showUndo();
        else hideUndo();
    };

    // The undo offer only makes sense on this page and for this draft.
    useEffect(() => () => hideUndo(), []);

    const removeSet = (index) => {
        if (sets.length <= 1) return;
        const removed = sets[index];
        setSets((prev) => prev.filter((_, i) => i !== index));
        // Rows shift up after a removal, so the next row's remove button would
        // sit under the focus; a second Enter would delete another set.
        addSetRef.current?.focus();
        if (!isTouched(removed)) return;
        // Deleting is one tap on a small screen, so offer a way back.
        removedRef.current.push({ index, set: removed });
        showUndo();
    };

    const updateSet = (index, field, value) =>
        setSets((prev) => prev.map((s, i) => (i === index ? { ...s, [field]: value } : s)));

    const handleSubmit = async (event) => {
        event.preventDefault();
        // The inputs don't clamp, so an out-of-range value stays visible with
        // its error instead of being quietly changed.
        setShowErrors(true);
        if (errors.hasErrors) return;

        setSubmitting(true);
        setError(null);
        setLastLogged(null);
        let result;
        try {
            result = await api.createWorkout(toWorkoutPayload(exercise, bodyweight, sets));
        } catch (err) {
            console.error('Failed to log workout:', err);
            setError(submitError(err));
            return;
        } finally {
            setSubmitting(false);
        }
        // Saved. Nothing below may report the save as failed.
        hideUndo();
        setLastLogged({ exercise, count: sets.filter(isTouched).length, recovery: result?.recovery });
        clearSets();
        setShowErrors(false);
    };

    return (
        <form onSubmit={handleSubmit}>
            <Stack gap="lg" maw={760} mx="auto">
                <PageHeader
                    title="Log workout"
                    description="Enter your working sets. RIR is how many more reps you could have done."
                />

                <Paper p={{ base: 'sm', xs: 'lg' }}>
                    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                        <Stack gap={6}>
                            <Text size="sm" fw={500}>
                                Exercise
                            </Text>
                            <ExercisePicker
                                value={exercise}
                                onChange={onExerciseChange}
                                fullWidth
                            />
                        </Stack>
                        <NumberInput
                            label="Bodyweight"
                            suffix=" lbs"
                            min={LIMITS.bodyweight.min}
                            max={LIMITS.bodyweight.max}
                            clampBehavior="none"
                            hideControls
                            inputMode="decimal"
                            allowNegative={false}
                            value={bodyweight}
                            onChange={setBodyweight}
                            error={shown.bodyweight}
                        />
                    </SimpleGrid>
                </Paper>

                <Paper p={{ base: 'sm', xs: 'lg' }}>
                    <Group justify="space-between" mb="md">
                        <Group gap="xs">
                            <Title order={4}>Sets</Title>
                            <Badge variant="light" color={completeCount ? 'teal' : 'gray'}>
                                {completeCount} of {sets.length} complete
                            </Badge>
                        </Group>
                        <Button
                            ref={addSetRef}
                            variant="light"
                            leftSection={<IconPlus size={16} />}
                            onClick={addSet}
                            disabled={sets.length >= LIMITS.maxSets}
                        >
                            Add set
                        </Button>
                    </Group>

                    {/* Fixed widths for the narrow columns leave the rest to weight, so
                        a 360px phone still fits "102.5", "1500" and "Fail". */}
                    <Table
                        layout="fixed"
                        verticalSpacing={6}
                        horizontalSpacing={3}
                        withRowBorders={false}
                        aria-label="Sets"
                    >
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th w={24}>
                                    <span aria-hidden="true">#</span>
                                    <VisuallyHidden>Set</VisuallyHidden>
                                </Table.Th>
                                <Table.Th>Weight (lbs)</Table.Th>
                                <Table.Th w={56}>Reps</Table.Th>
                                <Table.Th w={72}>RIR</Table.Th>
                                <Table.Th w={48}>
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
                                                min={LIMITS.weight.min}
                                                max={LIMITS.weight.max}
                                                clampBehavior="none"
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
                                                clampBehavior="none"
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
                                                rightSectionWidth={24}
                                                allowDeselect={false}
                                                renderOption={({ option }) => RIR_OPTION_TEXT[option.value] ?? option.label}
                                                comboboxProps={{ withinPortal: true, width: 'max-content', position: 'bottom-end' }}
                                                aria-label={`Set ${n} reps in reserve`}
                                                value={set.rir}
                                                onChange={(v) => updateSet(idx, 'rir', v)}
                                            />
                                        </Table.Td>
                                        <Table.Td>
                                            <ActionIcon
                                                variant="subtle"
                                                color="gray"
                                                size={40}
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
                        {lastLogged.count} {lastLogged.count === 1 ? 'set' : 'sets'} saved.
                        {lastLogged.recovery?.recovery_estimate &&
                            ` Rest about ${lastLogged.recovery.recovery_estimate} before your next ${exerciseLabel} session.`}
                    </Alert>
                )}

                {showErrors && errors.form && (
                    <Text size="sm" c="red" role="alert">
                        {errors.form}
                    </Text>
                )}

                {error && (
                    <Alert
                        variant="light"
                        color="red"
                        radius="lg"
                        role="alert"
                        icon={<IconAlertCircle size={20} />}
                        title={error.title}
                    >
                        {error.body}
                    </Alert>
                )}

                <Group justify="space-between" align="center">
                    <Text size="sm" c="dimmed">
                        Session volume{' '}
                        <Text span fw={700} c="var(--mantine-color-text)" className="tabular">
                            {formatLbs(volume)}
                        </Text>
                    </Text>
                    <Button type="submit" size="md" loading={submitting}>
                        Log workout
                    </Button>
                </Group>
            </Stack>
        </form>
    );
}
