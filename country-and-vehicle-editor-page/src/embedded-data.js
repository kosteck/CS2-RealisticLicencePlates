// What the build puts into the page: countries, neutral template, schema, sample names and the curated positions.

export const embedded = JSON.parse(document.getElementById('embedded-data').textContent);

export const unpackFiles = files => new Map(Object.entries(files).map(([path, data]) => [path, Uint8Array.from(atob(data), c => c.charCodeAt(0))]));
