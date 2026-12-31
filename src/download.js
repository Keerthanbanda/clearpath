// Saves something the visitor made as a file on their own computer.
export function downloadBlob(name, blob) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(name, text, type = 'text/csv') {
  downloadBlob(name, new Blob([text], { type }));
}
