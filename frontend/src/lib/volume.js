// Bands match the interpretation text the API returns for /volume-score.
export function volumeBand(score) {
    if (score < 30) return { label: 'Low', color: 'blue' };
    if (score < 60) return { label: 'Moderate', color: 'teal' };
    if (score < 80) return { label: 'High', color: 'yellow' };
    return { label: 'Very high', color: 'red' };
}
