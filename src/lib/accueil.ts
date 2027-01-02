// One tap back to the dashboard from anywhere. Already on it: whatever is open above it closes
export function accueil() { if (location.hash.length > 1) location.hash = ''; else window.dispatchEvent(new Event('accueil')); }
