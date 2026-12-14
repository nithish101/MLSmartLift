import { SegmentedControl } from '@mantine/core';
import { EXERCISES } from '../exercises';

export default function ExercisePicker({ value, onChange, labelKey = 'short', ...props }) {
    return (
        <SegmentedControl
            aria-label="Exercise"
            // md gives segments a 44px-ish tap target on phones.
            size="md"
            value={value}
            onChange={onChange}
            data={EXERCISES.map((ex) => ({ value: ex.id, label: ex[labelKey] }))}
            {...props}
        />
    );
}
