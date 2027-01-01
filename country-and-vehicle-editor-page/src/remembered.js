// Small choices the browser keeps for the next visit, where it lets a page do so. Nothing of a country or a vehicle is kept.

export function remembered(key) {
  try { return localStorage.getItem(key); } catch { return null; /* not allowed here */ }
}

export function remember(key, value) {
  try { localStorage.setItem(key, value); } catch { /* only for now */ }
}
