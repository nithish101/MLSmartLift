/**
 * Headline numbers for the dashboard from the /progress series
 * (one point per day, oldest first).
 */
export function summarizeProgress(progress) {
    if (!progress.length) {
        return { latest: null, change: 0, best: null, sessions: 0 };
    }
    const first = progress[0].estimated_1rm;
    const latest = progress[progress.length - 1].estimated_1rm;

    let best = progress[0].estimated_1rm;
    for (let i = 1; i < progress.length; i++) {
        if (progress[i].estimated_1rm > best) best = progress[i].estimated_1rm;
    }

    return { latest, change: latest - first, best, sessions: progress.length };
}
