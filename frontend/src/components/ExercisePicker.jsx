import { SegmentedControl } from '@mantine/core';
import { EXERCISES } from '../exercises';

export default function ExercisePicker({ value, onChange, labelKey = 'short', ...props }) {
    return (
        <SegmentedControl
            aria-label="Exercise"
            // md is the largest size whose three short labels fit a 360px phone.
            size="md"
            value={value}
            onChange={onChange}
            data={EXERCISES.map((ex) => ({ value: ex.id, label: ex[labelKey] }))}
            {...props}
        />
    );
}
