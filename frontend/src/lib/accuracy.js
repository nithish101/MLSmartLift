/**
 * How close the model's predictions were to what was actually lifted,
 * from the /predicted-vs-actual rows.
 *
 * meanError: average absolute difference in reps.
 * withinOne: share of sessions (0 to 1) where the prediction was within one rep.
 */
export function predictionAccuracy(rows) {
    if (!rows.length) return null;

    let totalError = 0;
    let withinOne = 0;
    for (const row of rows) {
        const error = Math.abs(row.predicted_reps - row.actual_reps);
        totalError += error;
        if (error <= 1) withinOne += 1;
    }

    return {
        meanError: totalError / rows.length,
        withinOne: withinOne / rows.length,
        sessions: rows.length,
    };
}

export function confidenceColor(confidence) {
    if (confidence >= 0.75) return 'teal';
    if (confidence >= 0.5) return 'yellow';
    return 'red';
}
