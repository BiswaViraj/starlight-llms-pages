export const OWN = "\uFDD0";

export const takeMarks = (text: string): { markdown: string; ownMarks: number[] } => {
  const pieces = text.split(OWN);
  let end = 0;
  const ends = pieces.map((piece) => {
    end += piece.length;
    return end;
  });
  return { markdown: pieces.join(""), ownMarks: ends.slice(0, -1) };
};

export const fillMarks = (markdown: string, ownMarks: readonly number[], address: string, number: number): string => {
  const pieces = ownMarks.map((start, index) => {
    const own = markdown[start] === "#" ? address : `${number}-`;
    return `${own}${markdown.slice(start, ownMarks[index + 1])}`;
  });
  return `${markdown.slice(0, ownMarks[0])}${pieces.join("")}`;
};
