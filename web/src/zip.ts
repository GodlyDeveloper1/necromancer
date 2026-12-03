import JSZip from 'jszip';

/** Build a zip containing exactly the given files (Property 9). */
export async function buildZip(files: Record<string, string>): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const path of Object.keys(files).sort()) zip.file(path, files[path]);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export async function downloadKiro(files: Record<string, string>, name: string): Promise<void> {
  const bytes = await buildZip(files);
  const blob = new Blob([bytes as BlobPart], { type: 'application/zip' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}-necromancer.zip`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
