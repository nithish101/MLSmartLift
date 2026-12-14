const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2026-10-09" -> "Oct 9" without going through Date (avoids timezone shifts).
export function formatShortDate(iso) {
    const [, month, day] = iso.split('-');
    return `${MONTHS[Number(month) - 1]} ${Number(day)}`;
}

// "2026-W41" -> "W41"
export function formatWeek(week) {
    const parts = week.split('-');
    return parts[parts.length - 1];
}

export function formatLbs(value) {
    return `${Math.round(value).toLocaleString('en-US')} lbs`;
}
