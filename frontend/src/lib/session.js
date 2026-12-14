// Small wrappers around sessionStorage, which can be blocked (private mode,
// storage disabled) or hold something unreadable. Callers check the shape of
// what comes back, since an older version of the app may have written it.
export function readSession(key) {
    try {
        return JSON.parse(window.sessionStorage.getItem(key));
    } catch {
        return null;
    }
}

export function writeSession(key, value) {
    try {
        window.sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Private mode or a full quota: the value just won't survive a reload.
    }
}
