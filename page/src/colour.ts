const toHtml = (text: string): string => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const inLine = (text: string): string =>
  toHtml(text)
    .replace(/\[([^\]!]+)\]\(([^)]*)\)/g, "[<b>$1</b>]<i>($2)</i>")
    .replace(/\*\*([^*]+)\*\*/g, "<i>**</i><b>$1</b><i>**</i>")
    .replace(/`([^`]+)`/g, "<i>`</i>$1<i>`</i>");

const outsideCode = (line: string): string => {
  const [, sign, rest = ""] = line.match(/^(#+|>|-)(?: |$)(.*)$/) ?? [];
  if (!sign) return `${inLine(line)}\n`;
  if (sign.startsWith("#")) return `<i>${sign}</i> <b>${toHtml(rest)}</b>\n`;
  return `<span class="l"><i>${toHtml(sign)}</i> ${inLine(rest)}\n</span>`;
};

const changed: Record<string, string> = { "-": "d", "+": "a" };

export const colour = (markdown: string): string => {
  let language: string | undefined;
  return markdown
    .split("\n")
    .map((line) => {
      const [, opens] = line.match(/^\s*```(\w*)/) ?? [];
      if (opens !== undefined) {
        language = language === undefined ? opens : undefined;
        return `<i>${toHtml(line)}</i>\n`;
      }
      if (language === undefined) return outsideCode(line);
      const sign = language === "diff" && changed[line.charAt(0)];
      return sign ? `<span class="${sign}">${toHtml(line)}</span>\n` : `${toHtml(line)}\n`;
    })
    .join("");
};
