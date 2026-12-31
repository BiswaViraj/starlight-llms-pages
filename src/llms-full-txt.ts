import { fillMarks } from "./own-marks.ts";

export type FullPage = {
  readonly file: string;
  readonly address: string;
  readonly ownMarks: readonly number[];
};

export async function* makeLlmsFullTxt(
  opening: string,
  pages: readonly FullPage[],
  readCopy: (file: string) => Promise<string>,
): AsyncGenerator<string> {
  yield `${opening}\n`;
  for (const [index, { file, address, ownMarks }] of pages.entries()) {
    const text = fillMarks(await readCopy(file), ownMarks, address, index + 1);
    const endOfTitle = text.indexOf("\n");
    yield `\n${text.slice(0, endOfTitle)}\n\nSource: ${address}${text.slice(endOfTitle)}`;
  }
}
