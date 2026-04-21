import "server-only";
import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx";

function stripInline(s: string): string {
  return s
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/_(.*?)_/g, "$1")
    .replace(/`(.*?)`/g, "$1");
}

function lineToParagraph(rawLine: string): Paragraph {
  const line = rawLine.trimEnd();
  if (line.startsWith("### ")) {
    return new Paragraph({
      heading: HeadingLevel.HEADING_3,
      children: [new TextRun(stripInline(line.slice(4)))],
    });
  }
  if (line.startsWith("## ")) {
    return new Paragraph({
      heading: HeadingLevel.HEADING_2,
      children: [new TextRun(stripInline(line.slice(3)))],
    });
  }
  if (line.startsWith("# ")) {
    return new Paragraph({
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun(stripInline(line.slice(2)))],
    });
  }
  if (/^[-*] /.test(line)) {
    return new Paragraph({
      children: [new TextRun(stripInline(line.slice(2)))],
      bullet: { level: 0 },
    });
  }
  if (line.startsWith("> ")) {
    return new Paragraph({
      children: [new TextRun({ text: stripInline(line.slice(2)), italics: true })],
      indent: { left: 720 },
    });
  }
  if (line.startsWith("---") || line.startsWith("***")) {
    return new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: "— • —" })],
    });
  }
  return new Paragraph({
    children: [new TextRun(stripInline(line))],
  });
}

export async function markdownToDocx(markdown: string): Promise<Buffer> {
  const lines = markdown.split(/\r?\n/);
  const paragraphs: Paragraph[] = [];
  for (const line of lines) {
    if (!line.trim()) {
      paragraphs.push(new Paragraph({ children: [] }));
      continue;
    }
    paragraphs.push(lineToParagraph(line));
  }
  const doc = new Document({
    creator: "Ricerca",
    title: "Ricerca — hallazgos",
    styles: {
      default: {
        document: {
          run: { font: "Calibri", size: 22 },
        },
      },
    },
    sections: [{ children: paragraphs }],
  });
  return Packer.toBuffer(doc);
}
