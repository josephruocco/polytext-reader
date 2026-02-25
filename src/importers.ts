import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min?url";
import ePub from "epubjs";
import { Readability } from "@mozilla/readability";

// required for pdfjs in Vite
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export type Imported = {
  title: string;
  kind: "txt" | "md" | "pdf" | "epub" | "html";
  text: string;
};

function ext(name: string) {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "";
}

export async function importFile(file: File): Promise<Imported> {
  const name = file.name;
  const e = ext(name);

  if (e === "txt" || e === "md") {
    return { title: name, kind: e, text: await file.text() };
  }

  if (e === "pdf") {
    const buf = await file.arrayBuffer();
    return { title: name, kind: "pdf", text: await extractPdfText(buf) };
  }

  if (e === "epub") {
    const buf = await file.arrayBuffer();
    return { title: name, kind: "epub", text: await extractEpubText(buf) };
  }

  if (e === "html" || e === "htm") {
    const html = await file.text();
    return { title: name, kind: "html", text: extractReadableTextFromHtml(html) };
  }

  throw new Error(`Unsupported file type: .${e}`);
}

async function extractPdfText(arrayBuffer: ArrayBuffer): Promise<string> {
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  let out: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();

    // join items with spaces; simple but works
    const pageText = content.items
      .map((it: any) => ("str" in it ? it.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    if (pageText) out.push(pageText);
  }
  return out.join("\n\n");
}

async function extractEpubText(arrayBuffer: ArrayBuffer): Promise<string> {
  const book = ePub(arrayBuffer);
  await book.ready;

  const spineItems: any[] = (book as any).spine?.spineItems ?? [];
  const sections: string[] = [];

  for (const item of spineItems) {
    // item.load returns HTML for that section
    const html = await item.load(book.load.bind(book));
    const text = extractReadableTextFromHtml(html);
    if (text) sections.push(text);
    item.unload();
  }

  return sections.join("\n\n");
}

function extractReadableTextFromHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const reader = new Readability(doc);
  const article = reader.parse();

  // fallback: plain body text
  const text =
    article?.textContent?.trim() ||
    doc.body?.textContent?.replace(/\s+/g, " ").trim() ||
    "";

  return text;
}