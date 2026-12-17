import { zipSync } from "fflate";

export function makeExport(data: Uint8Array, name: string) {
  const raw = new Blob([new Uint8Array(data)], {
    type: "application/octet-stream",
  });
  const zip = new Blob(
    [new Uint8Array(zipSync({ [name]: data }, { level: 1 }))],
    { type: "application/zip" },
  );
  return { name, raw, zip };
}
type Picker = (options: {
  suggestedName: string;
}) => Promise<FileSystemFileHandle>;
export function picker() {
  return (window as Window & { showSaveFilePicker?: Picker })
    .showSaveFilePicker;
}
export async function saveCopy(file: ReturnType<typeof makeExport>) {
  const choose = picker();
  if (!choose) throw Error("Save dialog unavailable.");
  const handle = await choose.call(window, { suggestedName: file.name });
  if (handle.name !== file.name)
    throw Error("Keep the suggested filename without an extension.");
  if ((await handle.getFile()).size > 0)
    throw Error(
      "Choose an unused filename or a different folder. No existing data was replaced.",
    );
  const writer = await handle.createWritable();
  try {
    await writer.write(file.raw);
    await writer.close();
  } catch (err) {
    await writer.abort().catch(() => {});
    throw err;
  }
  const saved = new Uint8Array(await (await handle.getFile()).arrayBuffer());
  const expected = new Uint8Array(await file.raw.arrayBuffer());
  if (
    saved.length !== expected.length ||
    !expected.every((b, i) => b === saved[i])
  )
    throw Error("Could not verify the saved copy.");
}
