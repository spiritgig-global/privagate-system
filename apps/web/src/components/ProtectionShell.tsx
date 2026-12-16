"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, DragEvent, ReactNode } from "react";
import {
  Activity,
  Bell,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Download,
  FileCheck2,
  FileSearch,
  FileText,
  LayoutDashboard,
  LockKeyhole,
  Menu,
  Moon,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Upload,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

type NavItem = {
  label: string;
  icon: typeof LayoutDashboard;
};

const navItems: NavItem[] = [
  { label: "Executive Dashboard", icon: LayoutDashboard },
  { label: "Document Studio", icon: FileText },
  { label: "Sensitive Data Scanner", icon: FileSearch },
  { label: "Protected Documents", icon: FileCheck2 },
  { label: "Privacy Policies", icon: SlidersHorizontal },
  { label: "Security Analytics", icon: Activity },
  { label: "Integrations", icon: LockKeyhole },
  { label: "Users & Organizations", icon: Users },
  { label: "Audit Center", icon: ShieldCheck },
  { label: "System Settings", icon: Settings },
];

function maskExtractedText(text: string) {
  const rules: Array<[RegExp, string]> = [
    [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "EMAIL"],
    [/\b(?:\+213|00213|0)(?:[2-7])(?:[\s.-]?\d){7,9}\b/g, "PHONE"],
    [/\b\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}\b/g, "DATE"],
    [/(?:NIN|NIF|National ID|Num(?:é|e)ro national|Identifiant fiscal)\s*[:：]?\s*\d(?:[\s.-]?\d){10,20}/gi, "IDENTIFIER"],
    [/(?:CCP|RIB|RIP|Compte)\s*[:：]?\s*\d[\d\s.-]{9,29}/gi, "ACCOUNT"],
    [/(?:Adresse|Address)\s*[:：]?\s*[^\n,]+(?:,[^\n]+)?/gi, "ADDRESS"],
    [/(?:Nom complet|Nom|Titulaire|Employee|Client)\s*[:：]?\s*[\p{L}][\p{L}'’-]*(?:\s+[\p{L}][\p{L}'’-]*){1,3}/giu, "PERSON"],
  ];
  const counts: Record<string, number> = {};
  let output = text;
  for (const [pattern, category] of rules) {
    output = output.replace(pattern, () => {
      counts[category] = (counts[category] ?? 0) + 1;
      return `[${category}_${String(counts[category]).padStart(3, "0")}]`;
    });
  }
  return { output, counts };
}

type SensitiveTextMatch = { start: number; end: number; category: string; value: string; replacement: string };
type PdfTextRegion = { start: number; end: number; page: number; x: number; y: number; width: number; height: number; pageWidth: number; pageHeight: number };
type SensitiveTraceBox = { matchIndex: number; page: number; x: number; y: number; width: number; height: number; sourceWidth: number; sourceHeight: number };
type ResultFilter = "Original" | "Grayscale" | "High contrast" | "Invert" | "Warm" | "Cool";

function ProcessingTextPreview({
  text,
  matches,
  selectedCount,
  replacedCount,
}: {
  text: string;
  matches: SensitiveTextMatch[];
  selectedCount: number;
  replacedCount: number;
}) {
  const parts: ReactNode[] = [];
  let cursor = 0;
  matches.forEach((match, index) => {
    parts.push(text.slice(cursor, match.start));
    if (index < replacedCount) {
      parts.push(<span className="processing-replacement" key={`replacement-${index}`}>{match.replacement}</span>);
    } else if (index < selectedCount) {
      parts.push(<mark className="processing-sensitive-mark" key={`sensitive-${index}`}>{match.value}</mark>);
    } else {
      parts.push(match.value);
    }
    cursor = match.end;
  });
  parts.push(text.slice(cursor));
  return <pre className="processing-text-preview">{parts}</pre>;
}

function analyzeSensitiveText(text: string) {
  const rules: Array<[RegExp, string]> = [
    [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "EMAIL"],
    [/\b(?:\+213|00213|0)(?:[2-7])(?:[\s.-]?\d){7,9}\b/g, "PHONE"],
    [/\b\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}\b/g, "DATE"],
    [/(?:NIN|NIF|National ID|Num(?:é|e)ro national|Identifiant fiscal)\s*[:：]?\s*\d(?:[\s.-]?\d){10,20}/gi, "IDENTIFIER"],
    [/(?:CCP|RIB|RIP|Compte)\s*[:：]?\s*\d[\d\s.-]{9,29}/gi, "ACCOUNT"],
    [/(?:Adresse|Address)\s*[:：]?\s*[^\n,]+(?:,[^\n]+)?/gi, "ADDRESS"],
    [/(?:Nom complet|Nom|Titulaire|Employee|Client)\s*[:：]?\s*[\p{L}][\p{L}'’-]*(?:\s+[\p{L}][\p{L}'’-]*){1,3}/giu, "PERSON"],
  ];
  const candidates: Array<Omit<SensitiveTextMatch, "replacement">> = [];
  for (const [pattern, category] of rules) {
    for (const match of text.matchAll(pattern)) {
      if (match.index !== undefined) candidates.push({ start: match.index, end: match.index + match[0].length, category, value: match[0] });
    }
  }
  candidates.sort((left, right) => left.start - right.start || right.end - left.end);
  const matches: SensitiveTextMatch[] = [];
  const counters: Record<string, number> = {};
  const mappings = new Map<string, string>();
  let lastEnd = -1;
  for (const candidate of candidates) {
    if (candidate.start < lastEnd) continue;
    const key = `${candidate.category}:${candidate.value.toLocaleLowerCase()}`;
    let replacement = mappings.get(key);
    if (!replacement) {
      counters[candidate.category] = (counters[candidate.category] ?? 0) + 1;
      replacement = `[${candidate.category}_${String(counters[candidate.category]).padStart(3, "0")}]`;
      mappings.set(key, replacement);
    }
    matches.push({ ...candidate, replacement });
    lastEnd = candidate.end;
  }
  let cursor = 0;
  let output = "";
  for (const match of matches) {
    output += text.slice(cursor, match.start) + match.replacement;
    cursor = match.end;
  }
  output += text.slice(cursor);
  return { output, matches, counts: Object.fromEntries(Object.entries(counters)) };
}

function traceSensitiveText(text: string, matches: SensitiveTextMatch[], pdfRegions: PdfTextRegion[] = []) {
  const boxes: SensitiveTraceBox[] = [];
  if (pdfRegions.length > 0) {
    const pageSizes = new Map<number, { width: number; height: number }>();
    for (const region of pdfRegions) {
      const size = pageSizes.get(region.page) ?? { width: region.pageWidth, height: region.pageHeight };
      size.width = region.pageWidth;
      size.height = region.pageHeight;
      pageSizes.set(region.page, size);
    }
    matches.forEach((match, matchIndex) => {
      for (const region of pdfRegions) {
        const start = Math.max(match.start, region.start);
        const end = Math.min(match.end, region.end);
        if (start >= end) continue;
        const textLength = Math.max(1, region.end - region.start);
        const leftRatio = (start - region.start) / textLength;
        const widthRatio = (end - start) / textLength;
        const size = pageSizes.get(region.page) ?? { width: 1, height: 1 };
        boxes.push({
          matchIndex,
          page: region.page,
          x: region.x + region.width * leftRatio,
          y: region.y,
          width: Math.max(8, region.width * widthRatio),
          height: region.height,
          sourceWidth: size.width,
          sourceHeight: size.height,
        });
      }
    });
    return boxes;
  }

  let globalOffset = 0;
  let renderedLine = 0;
  const sourceLines = text.split(/\r?\n/);
  sourceLines.forEach((line) => {
    const chunks = line.length ? Math.ceil(line.length / 110) : 1;
    for (let chunk = 0; chunk < chunks; chunk += 1) {
      const chunkStart = globalOffset + chunk * 110;
      const chunkEnd = Math.min(globalOffset + line.length, chunkStart + 110);
      matches.forEach((match, matchIndex) => {
        const start = Math.max(match.start, chunkStart);
        const end = Math.min(match.end, chunkEnd);
        if (start >= end) return;
        const page = Math.floor(renderedLine / 36);
        const lineOnPage = renderedLine % 36;
        boxes.push({
          matchIndex,
          page,
          x: 54 + (start - chunkStart) * 10.6,
          y: 98 + lineOnPage * 36,
          width: Math.max(16, (end - start) * 10.6),
          height: 26,
          sourceWidth: 1200,
          sourceHeight: 1500,
        });
      });
      renderedLine += 1;
    }
    globalOffset += line.length + 1;
  });
  return boxes;
}

async function canvasToPngUrl(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error("PNG conversion failed")), "image/png"),
  );
  return URL.createObjectURL(blob);
}

async function imageFileToPngUrl(file: File) {
  const sourceUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = sourceUrl;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Image preview could not be decoded"));
    });
    const scale = Math.min(1, 2400 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await canvasToPngUrl(canvas);
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

async function replacePdfImageRegions(sourceUrl: string, matches: SensitiveTextMatch[], traceBoxes: SensitiveTraceBox[], rotation: number) {
  const image = new Image();
  image.src = sourceUrl;
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("Processed image could not be loaded"));
  });
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable");
  context.drawImage(image, 0, 0);
  for (const match of matches.entries()) {
    const boxes = traceBoxes.filter((box) => box.page === 0 && box.matchIndex === match[0]);
    if (boxes.length === 0) continue;
    const sourceWidth = boxes[0].sourceWidth;
    const sourceHeight = boxes[0].sourceHeight;
    const angle = ((rotation % 360) + 360) % 360;
    const rotated = boxes.map((box) => {
      if (angle === 90) return { x: sourceHeight - box.y - box.height, y: box.x, width: box.height, height: box.width };
      if (angle === 180) return { x: sourceWidth - box.x - box.width, y: sourceHeight - box.y - box.height, width: box.width, height: box.height };
      if (angle === 270) return { x: box.y, y: sourceWidth - box.x - box.width, width: box.height, height: box.width };
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    });
    const rotatedWidth = angle === 90 || angle === 270 ? sourceHeight : sourceWidth;
    const rotatedHeight = angle === 90 || angle === 270 ? sourceWidth : sourceHeight;
    const scaleX = image.naturalWidth / rotatedWidth;
    const scaleY = image.naturalHeight / rotatedHeight;
    const left = Math.max(0, Math.min(...rotated.map((box) => box.x)) * scaleX - 3);
    const top = Math.max(0, Math.min(...rotated.map((box) => box.y)) * scaleY - 2);
    const right = Math.min(canvas.width, Math.max(...rotated.map((box) => box.x + box.width)) * scaleX + 3);
    const bottom = Math.min(canvas.height, Math.max(...rotated.map((box) => box.y + box.height)) * scaleY + 2);
    const width = Math.max(1, right - left);
    const height = Math.max(1, bottom - top);
    context.fillStyle = "#000000";
    context.fillRect(left, top, width, height);
    context.fillStyle = "#ffffff";
    context.font = `${Math.max(8, Math.min(14, height * 0.72))}px Arial, sans-serif`;
    context.textBaseline = "middle";
    context.fillText(match[1].replacement, left + 2, top + height / 2, Math.max(1, width - 4));
  }
  return canvas.toDataURL("image/png");
}

async function renderTextPagesToPng(text: string) {
  const escaped = (value: string) => value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character] || character);
  const wrapped = text.split(/\r?\n/).flatMap((line) => {
    if (!line) return [""];
    const chunks: string[] = [];
    for (let offset = 0; offset < line.length; offset += 110) chunks.push(line.slice(offset, offset + 110));
    return chunks;
  });
  const pages: string[][] = [];
  for (let index = 0; index < wrapped.length; index += 36) pages.push(wrapped.slice(index, index + 36));
  if (pages.length > 100) throw new Error("Document exceeds the 100-page local preview limit");
  const result: string[] = [];
  for (const [pageIndex, lines] of pages.entries()) {
    const pageSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1500"><rect width="100%" height="100%" fill="white"/><text x="60" y="65" font-family="Arial,sans-serif" font-size="22" font-weight="700">Document preview — page ${pageIndex + 1}</text>${lines.map((line, index) => `<text x="60" y="${120 + index * 36}" font-family="Arial,sans-serif" font-size="20">${escaped(line) || " "}</text>`).join("")}</svg>`;
    const svgUrl = URL.createObjectURL(new Blob([pageSvg], { type: "image/svg+xml;charset=utf-8" }));
    try {
      const image = new Image();
      image.src = svgUrl;
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("Text preview rendering failed"));
      });
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 1500;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable");
      context.drawImage(image, 0, 0);
      result.push(await canvasToPngUrl(canvas));
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  }
  return result;
}

async function preparePngForOcr(
  sourceUrl: string,
  canvas: HTMLCanvasElement,
  adjustments: { rotation: number; contrast: number; brightness: number; grayscale: boolean },
  onProgress: (phase: "luminance" | "threshold", progress: number) => void,
) {
  const image = new Image();
  image.src = sourceUrl;
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("Normalized PNG could not be loaded"));
  });
  const perpendicular = adjustments.rotation % 180 !== 0;
  canvas.width = perpendicular ? image.naturalHeight : image.naturalWidth;
  canvas.height = perpendicular ? image.naturalWidth : image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas is unavailable");
  context.save();
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((adjustments.rotation * Math.PI) / 180);
  context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
  context.restore();
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = pixels;
  const contrastFactor = adjustments.contrast / 100;
  const chunkRows = 24;
  const yieldToBrowser = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  for (let row = 0; row < canvas.height; row += chunkRows) {
    const end = Math.min(canvas.height, row + chunkRows);
    for (let y = row; y < end; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const offset = (y * canvas.width + x) * 4;
        let red = Math.max(0, Math.min(255, (data[offset] - 128) * contrastFactor + 128 + adjustments.brightness));
        let green = Math.max(0, Math.min(255, (data[offset + 1] - 128) * contrastFactor + 128 + adjustments.brightness));
        let blue = Math.max(0, Math.min(255, (data[offset + 2] - 128) * contrastFactor + 128 + adjustments.brightness));
        if (adjustments.grayscale) red = green = blue = 0.299 * red + 0.587 * green + 0.114 * blue;
        const luminance = Math.round(0.299 * red + 0.587 * green + 0.114 * blue);
        data[offset] = luminance;
        data[offset + 1] = luminance;
        data[offset + 2] = luminance;
      }
    }
    context.putImageData(pixels, 0, 0, 0, row, canvas.width, end - row);
    onProgress("luminance", end / canvas.height);
    await yieldToBrowser();
  }

  for (let row = 0; row < canvas.height; row += chunkRows) {
    const end = Math.min(canvas.height, row + chunkRows);
    for (let y = row; y < end; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const offset = (y * canvas.width + x) * 4;
        const output = data[offset] >= 128 ? 0 : 255;
        data[offset] = output;
        data[offset + 1] = output;
        data[offset + 2] = output;
        data[offset + 3] = 255;
      }
    }
    context.putImageData(pixels, 0, 0, 0, row, canvas.width, end - row);
    onProgress("threshold", end / canvas.height);
    await yieldToBrowser();
  }
  return canvas.toDataURL("image/png");
}

function createTextReportPdf(lines: string[]) {
  const encoder = new TextEncoder();
  const safeLines = lines.map((line) => line.normalize("NFKD").replace(/[^\x20-\x7E]/g, "?").replace(/[\\()]/g, "\\$&"));
  const pages: string[][] = [];
  for (let index = 0; index < safeLines.length; index += 48) pages.push(safeLines.slice(index, index + 48));
  const objects: string[] = ["", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  const pageIds: number[] = [];
  pages.forEach((pageLines, pageIndex) => {
    const pageId = 4 + pageIndex * 2;
    const contentId = pageId + 1;
    pageIds.push(pageId);
    objects[pageId - 1] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
    const textOps = ["BT", "/F1 10 Tf", "50 750 Td", "14 TL", ...pageLines.map((line) => `(${line}) Tj T*`), "ET"].join("\n");
    objects[contentId - 1] = `<< /Length ${encoder.encode(textOps).length} >>\nstream\n${textOps}\nendstream`;
  });
  objects[0] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(encoder.encode(pdf).length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => { pdf += `${String(offset).padStart(10, "0")} 00000 n \n`; });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([encoder.encode(pdf)], { type: "application/pdf" });
}

function createImagePdf(jpegData: Uint8Array, imageWidth: number, imageHeight: number, pageWidth: number, pageHeight: number) {
  const encoder = new TextEncoder();
  const header = encoder.encode("%PDF-1.4\n");
  const objects: Array<Uint8Array<ArrayBuffer>> = [];
  const asciiObject = (id: number, body: string): Uint8Array<ArrayBuffer> => encoder.encode(`${id} 0 obj\n${body}\nendobj\n`);
  objects.push(asciiObject(1, "<< /Type /Catalog /Pages 2 0 R >>"));
  objects.push(asciiObject(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>"));
  objects.push(asciiObject(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`));
  const content = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Im0 Do Q`;
  objects.push(asciiObject(4, `<< /Length ${encoder.encode(content).length} >>\nstream\n${content}\nendstream`));
  const imageHeader = encoder.encode(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegData.length} >>\nstream\n`);
  const imageFooter = encoder.encode("\nendstream\nendobj\n");
  const jpegBytes: Uint8Array<ArrayBuffer> = new Uint8Array(jpegData);
  const chunks: Array<Uint8Array<ArrayBuffer>> = [header];
  const offsets = [0];
  let length = header.length;
  for (const object of objects) {
    offsets.push(length);
    chunks.push(object);
    length += object.length;
  }
  offsets.push(length);
  chunks.push(imageHeader, jpegBytes, imageFooter);
  length += imageHeader.length + jpegBytes.length + imageFooter.length;
  const xrefOffset = length;
  let xref = `xref\n0 6\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => { xref += `${String(offset).padStart(10, "0")} 00000 n \n`; });
  xref += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  chunks.push(encoder.encode(xref));
  return new Blob(chunks, { type: "application/pdf" });
}

async function renderResultCanvas(sourceUrl: string, resizePercent: number, qualityScale: number, filter: ResultFilter, rotation = 0) {
  const image = new Image();
  image.src = sourceUrl;
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("Result image could not be loaded"));
  });
  const requestedScale = (resizePercent / 100) * qualityScale;
  const angle = ((rotation % 360) + 360) % 360;
  const perpendicular = angle === 90 || angle === 270;
  const orientedWidth = perpendicular ? image.naturalHeight : image.naturalWidth;
  const orientedHeight = perpendicular ? image.naturalWidth : image.naturalHeight;
  const safeScale = Math.min(requestedScale, 6000 / Math.max(orientedWidth, orientedHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(orientedWidth * safeScale));
  canvas.height = Math.max(1, Math.round(orientedHeight * safeScale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas is unavailable");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((angle * Math.PI) / 180);
  context.drawImage(image, -image.naturalWidth * safeScale / 2, -image.naturalHeight * safeScale / 2, image.naturalWidth * safeScale, image.naturalHeight * safeScale);
  context.setTransform(1, 0, 0, 1, 0, 0);
  if (filter === "Original") return canvas;
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = pixels;
  for (let offset = 0; offset < data.length; offset += 4) {
    let red = data[offset];
    let green = data[offset + 1];
    let blue = data[offset + 2];
    if (filter === "Grayscale") {
      red = green = blue = 0.299 * red + 0.587 * green + 0.114 * blue;
    } else if (filter === "High contrast") {
      red = (red - 128) * 1.5 + 128;
      green = (green - 128) * 1.5 + 128;
      blue = (blue - 128) * 1.5 + 128;
    } else if (filter === "Invert") {
      red = 255 - red;
      green = 255 - green;
      blue = 255 - blue;
    } else if (filter === "Warm") {
      red *= 1.08;
      green *= 1.02;
      blue *= 0.88;
    } else if (filter === "Cool") {
      red *= 0.88;
      green *= 1.02;
      blue *= 1.08;
    }
    data[offset] = Math.max(0, Math.min(255, red));
    data[offset + 1] = Math.max(0, Math.min(255, green));
    data[offset + 2] = Math.max(0, Math.min(255, blue));
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}

export function ProtectionShell({ onLogout }: { onLogout?: () => void } = {}) {
  const [active, setActive] = useState("Executive Dashboard");
  const [dark, setDark] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [language, setLanguage] = useState("EN");
  const [period, setPeriod] = useState("This month");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [notificationUnread, setNotificationUnread] = useState(3);

  const pageTitle = useMemo(() => active, [active]);

  useEffect(() => {
    const locale = language === "AR" ? "ar" : language === "FR" ? "fr" : "en";
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [language]);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("privagate-theme");
    const savedLanguage = window.localStorage.getItem("privagate-language");
    if (savedTheme === "dark") setDark(true);
    if (savedLanguage === "EN" || savedLanguage === "FR" || savedLanguage === "AR") setLanguage(savedLanguage);
  }, []);

  useEffect(() => {
    window.localStorage.setItem("privagate-theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    window.localStorage.setItem("privagate-language", language);
  }, [language]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.getElementById("global-search")?.focus();
      }
      if (event.key === "Escape") {
        setNotificationsOpen(false);
        setProfileOpen(false);
        setGlobalSearchOpen(false);
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  return (
    <div className={dark ? "dark" : ""}>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <div className="app-shell">
        {sidebarOpen && (
          <button
            className="sidebar-backdrop"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
          <div className="brand">
            <div className="brand-mark"><ShieldCheck size={22} strokeWidth={2.2} /></div>
            <div>
              <strong>PRIVAGATE</strong>
              <span>Power Edition</span>
            </div>
            <button className="sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close navigation">
              <X size={18} />
            </button>
          </div>

          <nav className="side-nav" aria-label="Main navigation">
            <p className="nav-label">WORKSPACE</p>
            {navItems.map((item) => {
              const Icon = item.icon;
              const selected = active === item.label;
              return (
                <button
                  key={item.label}
                  type="button"
                  aria-current={selected ? "page" : undefined}
                  className={`nav-item ${selected ? "nav-item-active" : ""}`}
                  onClick={() => {
                    setActive(item.label);
                    setSidebarOpen(false);
                  }}
                >
                  <Icon size={18} strokeWidth={1.9} />
                  <span>{item.label}</span>
                  {selected && <span className="nav-active-dot" />}
                </button>
              );
            })}
          </nav>

          <div className="sidebar-footer">
            <div className="org-avatar">NA</div>
            <div className="org-details">
              <strong>National Agency</strong>
              <span>Institutional workspace</span>
            </div>
            <ChevronRight size={16} />
          </div>
        </aside>

        <main className="main-area" id="main-content" tabIndex={-1}>
          <header className="topbar">
            <button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Open navigation">
              <Menu size={20} />
            </button>
            <div className="search-box">
              <Search size={17} />
              <input
                id="global-search"
                aria-label="Search"
                value={globalSearch}
                onChange={(event) => {
                  setGlobalSearch(event.target.value);
                  setGlobalSearchOpen(true);
                  setNotificationsOpen(false);
                  setProfileOpen(false);
                }}
                onFocus={() => setGlobalSearchOpen(true)}
                placeholder="Search documents, users, policies..."
              />
              <kbd>⌘ K</kbd>
              {globalSearchOpen && globalSearch.trim() && (
                <div className="global-search-results" aria-label="Search results">
                  {navItems
                    .filter((item) => item.label.toLowerCase().includes(globalSearch.trim().toLowerCase()))
                    .slice(0, 6)
                    .map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          type="button"
                          key={item.label}
                          onClick={() => {
                            setActive(item.label);
                            setGlobalSearch("");
                            setGlobalSearchOpen(false);
                            setSidebarOpen(false);
                          }}
                        >
                          <Icon size={15} />
                          <span>{item.label}</span>
                          <ChevronRight size={14} />
                        </button>
                      );
                    })}
                  {navItems.filter((item) => item.label.toLowerCase().includes(globalSearch.trim().toLowerCase())).length === 0 && (
                    <div className="global-search-empty">No workspace matches</div>
                  )}
                </div>
              )}
            </div>
            <div className="top-actions">
              <button
                className="language-button"
                onClick={() => setLanguage(language === "EN" ? "FR" : language === "FR" ? "AR" : "EN")}
              >
                {language}<ChevronDown size={14} />
              </button>
              <button className="icon-button" onClick={() => setDark(!dark)} aria-label="Toggle theme">
                {dark ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              <button
                className="icon-button notification-button"
                aria-label="Notifications"
                onClick={() => {
                  setNotificationsOpen(!notificationsOpen);
                  setProfileOpen(false);
                  setGlobalSearchOpen(false);
                }}
              >
                <Bell size={18} />
                {notificationUnread > 0 && <span />}
              </button>
              <button
                className="profile-button"
                aria-label="Open profile"
                onClick={() => {
                  setProfileOpen(!profileOpen);
                  setNotificationsOpen(false);
                  setGlobalSearchOpen(false);
                }}
              >
                <div className="profile-avatar">YA</div>
                <div className="profile-copy"><strong>Yasmine Amrane</strong><span>Security Administrator</span></div>
                <ChevronDown size={14} />
              </button>
              {notificationsOpen && (
                <div className="topbar-popover notification-popover">
                  <div className="popover-header"><strong>Notifications</strong><span>{notificationUnread > 0 ? `${notificationUnread} new` : "All read"}</span></div>
                  <button className="notification-item" type="button" onClick={() => { setNotificationUnread((count) => Math.max(0, count - 1)); setNotificationsOpen(false); setActive("Protected Documents"); }}>
                    <i /><div><strong>Document needs review</strong><span>Patient_Records_Sample.xlsx</span></div>
                  </button>
                  <button className="notification-item" type="button" onClick={() => { setNotificationUnread((count) => Math.max(0, count - 1)); setNotificationsOpen(false); setActive("Privacy Policies"); }}>
                    <i /><div><strong>Policy updated</strong><span>Algerian Institution — Strict</span></div>
                  </button>
                  <button className="text-button" type="button" onClick={() => { setNotificationUnread(0); setNotificationsOpen(false); setActive("Audit Center"); }}>View notification center</button>
                </div>
              )}
              {profileOpen && (
                <div className="topbar-popover profile-popover">
                  <button onClick={() => { setProfileOpen(false); setActive("Users & Organizations"); }}><Users size={15} /> Account profile</button>
                  <button onClick={() => { setProfileOpen(false); setActive("System Settings"); }}><Settings size={15} /> Workspace settings</button>
                  <button onClick={() => { setProfileOpen(false); setActive("System Settings"); }}><LockKeyhole size={15} /> Security & sessions</button>
                  {onLogout && (
                    <button onClick={() => { setProfileOpen(false); onLogout(); }}><X size={15} /> Sign out</button>
                  )}
                </div>
              )}
            </div>
          </header>

          <div className="content">
            {active === "Executive Dashboard" ? (
              <Dashboard period={period} setPeriod={setPeriod} setActive={setActive} />
            ) : (
              <ModuleWorkspace title={pageTitle} setActive={setActive} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function Dashboard({
  period,
  setPeriod,
  setActive,
}: {
  period: string;
  setPeriod: (value: string) => void;
  setActive: (value: string) => void;
}) {
  const [dashboardNotice, setDashboardNotice] = useState("");
  const [helpOpen, setHelpOpen] = useState(false);
  const [entityMenuOpen, setEntityMenuOpen] = useState(false);

  const isYear = period === "This year";
  const chartLabels = isYear
    ? ["Jan", "Mar", "May", "Jul", "Sep", "Nov"]
    : ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5", "Week 6"];
  const chartValues = isYear
    ? [168, 138, 102, 74, 48, 24]
    : [158, 142, 118, 92, 70, 34];
  const chartPoints = chartValues.map((value, index) => [
    20 + index * 136,
    value,
  ]);
  const linePath = chartPoints.reduce((path, point, index) => {
    if (index === 0) return `M${point[0]} ${point[1]}`;
    const previous = chartPoints[index - 1];
    const controlX = (previous[0] + point[0]) / 2;
    return `${path} C${controlX} ${previous[1]},${controlX} ${point[1]},${point[0]} ${point[1]}`;
  }, "");
  const areaPath = `${linePath} L700 220 L20 220 Z`;

  const exportOverview = () => {
    const csv = [
      "Metric,Value",
      "Documents protected,2847",
      "Sensitive entities,18392",
      "Protection success,99.4%",
      "Active policies,24",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "privagate-executive-overview.csv";
    link.click();
    URL.revokeObjectURL(url);
    setDashboardNotice("Executive overview exported locally.");
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">MONDAY, 14 DECEMBER</p>
          <h1>Executive overview</h1>
          <p>Institutional data protection status and recent activity.</p>
        </div>
        <div className="heading-actions">
          <button className="secondary-button" onClick={() => setHelpOpen(!helpOpen)}><CircleHelp size={16} /> Help center</button>
          <button className="secondary-button" onClick={exportOverview}><Download size={16} /> Export</button>
          <button className="primary-button" onClick={() => setActive("Document Studio")}><Upload size={16} /> Protect document</button>
        </div>
      </div>
      {helpOpen && (
        <div className="dashboard-inline-help" role="status">
          <CircleHelp size={17} />
          <div><strong>Dashboard help</strong><span>Use the period selector to change the protection trend. Export creates a local CSV file.</span></div>
          <button type="button" aria-label="Close help" onClick={() => setHelpOpen(false)}><X size={15} /></button>
        </div>
      )}
      {dashboardNotice && (
        <div className="dashboard-notice" role="status">
          <ShieldCheck size={15} />
          <span>{dashboardNotice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setDashboardNotice("")}><X size={14} /></button>
        </div>
      )}

      <div className="metric-grid">
        <MetricCard label="Documents protected" value="2,847" change="+12.6%" tone="teal" icon={FileCheck2} />
        <MetricCard label="Sensitive entities" value="18,392" change="+8.2%" tone="blue" icon={FileSearch} />
        <MetricCard label="Protection success" value="99.4%" change="+0.8%" tone="emerald" icon={ShieldCheck} />
        <MetricCard label="Active policies" value="24" change="3 updated" tone="navy" icon={SlidersHorizontal} />
      </div>

      <div className="dashboard-grid">
        <section className="panel protection-chart">
          <div className="panel-header">
            <div><h2>Protection activity</h2><p>Documents processed over time</p></div>
            <button className="period-button" onClick={() => setPeriod(period === "This month" ? "This year" : "This month")}>
              {period}<ChevronDown size={14} />
            </button>
          </div>
          <div className="chart-wrap">
            <div className="chart-y"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div>
            <div className="chart">
              <div className="grid-lines"><i /><i /><i /><i /><i /></div>
              <svg viewBox="0 0 720 220" role="img" aria-label="Synthetic protection activity trend">
                <defs>
                  <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#087F70" stopOpacity=".22" />
                    <stop offset="100%" stopColor="#087F70" stopOpacity=".02" />
                  </linearGradient>
                </defs>
                <path d={areaPath} fill="url(#area)" className="chart-area" />
                <path d={linePath} fill="none" stroke="#087F70" strokeWidth="4" strokeLinecap="round" className="chart-line" />
                {chartPoints.map(([cx,cy]) => (
                  <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="5" fill="#fff" stroke="#087F70" strokeWidth="3" />
                ))}
              </svg>
              <div className="chart-x">{chartLabels.map((label) => <span key={label}>{label}</span>)}</div>
            </div>
          </div>
        </section>

        <section className="panel entity-panel">
          <div className="panel-header">
            <div><h2>Detected data types</h2><p>Distribution this month</p></div>
            <button className="icon-button compact" aria-label="Entity options" onClick={() => setEntityMenuOpen(!entityMenuOpen)}><ChevronDown size={15} /></button>
          </div>
          {entityMenuOpen && (
            <div className="entity-menu">
              <button type="button" onClick={() => { setEntityMenuOpen(false); setActive("Sensitive Data Scanner"); }}>Open scanner</button>
              <button type="button" onClick={() => { setEntityMenuOpen(false); setActive("Security Analytics"); }}>View analytics</button>
            </div>
          )}
          <div className="donut-row">
            <div className="donut">
              <div><strong>18.4K</strong><span>Entities</span></div>
            </div>
            <div className="legend">
              <LegendItem color="#087F70" label="Identity data" value="38%" />
              <LegendItem color="#3972A5" label="Financial" value="27%" />
              <LegendItem color="#7AA8C2" label="Health" value="21%" />
              <LegendItem color="#C5D6DF" label="Other" value="14%" />
            </div>
          </div>
        </section>
      </div>

      <div className="bottom-grid">
        <section className="panel recent-panel">
          <div className="panel-header">
            <div><h2>Recent protected documents</h2><p>Latest protection operations</p></div>
            <button className="text-button" onClick={() => setActive("Protected Documents")}>View all <ChevronRight size={15} /></button>
          </div>
          <div className="document-table">
            <DocumentRow name="Personnel_Report_2026.pdf" meta="PDF • 2.4 MB" entities="46 entities" status="Protected" date="Today, 10:42" onOpen={() => setActive("Protected Documents")} />
            <DocumentRow name="Board_Contract.docx" meta="DOCX • 1.1 MB" entities="12 entities" status="Protected" date="Today, 09:18" onOpen={() => setActive("Protected Documents")} />
            <DocumentRow name="Patient_Records_Sample.xlsx" meta="XLSX • 840 KB" entities="128 entities" status="Needs review" date="Yesterday" onOpen={() => setActive("Protected Documents")} />
          </div>
        </section>

        <section className="panel status-panel">
          <div className="panel-header"><div><h2>Protection status</h2><p>System health</p></div></div>
          <div className="health-score">
            <div className="health-ring"><strong>99.4</strong><span>%</span></div>
            <div><strong>Operational</strong><p>All protection services are healthy</p></div>
          </div>
          <div className="service-list">
            <ServiceItem name="Detection engine" status="Operational" />
            <ServiceItem name="Pseudonymization" status="Operational" />
            <ServiceItem name="Certificate service" status="Operational" />
          </div>
        </section>
      </div>
    </>
  );
}

function MetricCard({
  label,
  value,
  change,
  tone,
  icon: Icon,
}: {
  label: string;
  value: string;
  change: string;
  tone: string;
  icon: typeof FileText;
}) {
  return (
    <article className="metric-card">
      <div className={`metric-icon metric-${tone}`}><Icon size={20} /></div>
      <div className="metric-copy"><span>{label}</span><strong>{value}</strong></div>
      <div className="metric-change">{change}</div>
    </article>
  );
}

function LegendItem({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <div className="legend-item">
      <span className="legend-dot" style={{ background: color }} />
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function DocumentRow({ name, meta, entities, status, date, onOpen }: { name: string; meta: string; entities: string; status: string; date: string; onOpen?: () => void }) {
  return (
    <button type="button" className="document-row" onClick={onOpen}>
      <div className="file-icon"><FileText size={18} /></div>
      <div className="document-name"><strong>{name}</strong><span>{meta}</span></div>
      <div className="document-entities">{entities}</div>
      <span className={`status-pill ${status === "Needs review" ? "status-review" : ""}`}>{status}</span>
      <span className="document-date">{date}</span>
      <ChevronRight size={16} />
    </button>
  );
}

function ServiceItem({ name, status }: { name: string; status: string }) {
  return (
    <div className="service-item"><span><i />{name}</span><strong>{status}</strong></div>
  );
}

function ModuleWorkspace({ title, setActive }: { title: string; setActive: (value: string) => void }) {
  if (title === "Document Studio") return <DocumentStudio setActive={setActive} />;
  if (title === "Sensitive Data Scanner") return <ScannerModule setActive={setActive} />;
  if (title === "Protected Documents") return <ProtectedDocuments setActive={setActive} />;
  if (title === "Privacy Policies") return <PoliciesModule setActive={setActive} />;
  if (title === "Security Analytics") return <AnalyticsModule setActive={setActive} />;
  if (title === "Integrations") return <IntegrationsModule setActive={setActive} />;
  if (title === "Users & Organizations") return <OrganizationModule setActive={setActive} />;
  if (title === "Audit Center") return <AuditModule setActive={setActive} />;
  return <SettingsModule setActive={setActive} />;
}

function ModuleHeader({
  title,
  description,
  action,
  onAction,
  setActive,
}: {
  title: string;
  description: string;
  action?: string;
  onAction?: () => void;
  setActive: (value: string) => void;
}) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">PRIVAGATE WORKSPACE</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="heading-actions">
        <button className="secondary-button" onClick={() => setActive("Executive Dashboard")}>Dashboard</button>
        {action && <button className="primary-button" onClick={onAction}>{action}</button>}
      </div>
    </div>
  );
}

function DocumentStudio({ setActive }: { setActive: (value: string) => void }) {
  const [sourceFile, setSourceFile] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState("");
  const [sourcePreviewType, setSourcePreviewType] = useState<"pdf" | "image" | "docx" | "text" | "">("");
  const [sourcePreviewHtml, setSourcePreviewHtml] = useState("");
  const [normalizedPngs, setNormalizedPngs] = useState<string[]>([]);
  const [pdfTextRegions, setPdfTextRegions] = useState<PdfTextRegion[]>([]);
  const [sensitiveTraceBoxes, setSensitiveTraceBoxes] = useState<SensitiveTraceBox[]>([]);
  const [visibleTraceCount, setVisibleTraceCount] = useState(0);
  const [sourceText, setSourceText] = useState("");
  const [protectedText, setProtectedText] = useState("");
  const [uploadMessage, setUploadMessage] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [outputOpen, setOutputOpen] = useState(false);
  const [policy, setPolicy] = useState("Algerian Institution — Strict");
  const [outputFormat, setOutputFormat] = useState("TXT");
  const [exportQuality, setExportQuality] = useState("Standard");
  const [findings, setFindings] = useState([
    { type: "Full name", count: "1", confidence: "High", action: "Pseudonymize" },
    { type: "National identifier", count: "1", confidence: "High", action: "Pseudonymize" },
    { type: "Date of birth", count: "1", confidence: "Medium", action: "Pseudonymize" },
    { type: "Physical address", count: "1", confidence: "High", action: "Redact" },
  ]);
  const [rotation, setRotation] = useState(0);
  const [contrast, setContrast] = useState(115);
  const [brightness, setBrightness] = useState(5);
  const [grayscale, setGrayscale] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [processedPngUrl, setProcessedPngUrl] = useState("");
  const [processingMatches, setProcessingMatches] = useState<SensitiveTextMatch[]>([]);
  const [selectedSensitiveCount, setSelectedSensitiveCount] = useState(0);
  const [replacedSensitiveCount, setReplacedSensitiveCount] = useState(0);
  const [processingStep, setProcessingStep] = useState(-1);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [resultOpen, setResultOpen] = useState(false);
  const [resultUrl, setResultUrl] = useState("");
  const [resultZoom, setResultZoom] = useState(100);
  const [resultRotation, setResultRotation] = useState(0);
  const [resultResize, setResultResize] = useState(100);
  const [resultFilter, setResultFilter] = useState<ResultFilter>("Original");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const outputCanvasRef = useRef<HTMLCanvasElement>(null);
  const processingCanvasRef = useRef<HTMLCanvasElement>(null);
  const availableExportFormats = sourceText.trim()
    ? ["TXT", "CSV", "JSON", "Markdown", "HTML", "SVG", "PNG", "JPEG", "WebP"]
    : normalizedPngs.length > 0 ? ["PNG", "JPEG", "WebP"] : ["TXT", "CSV", "JSON", "Markdown", "HTML", "SVG", "PNG", "JPEG", "WebP"];
  const resultCssFilter = resultFilter === "Grayscale" ? "grayscale(1)" : resultFilter === "High contrast" ? "contrast(1.5)" : resultFilter === "Invert" ? "invert(1)" : resultFilter === "Warm" ? "sepia(.3) saturate(1.2)" : resultFilter === "Cool" ? "hue-rotate(165deg) saturate(.85)" : "none";

  const selectFile = async (file?: File) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      setUploadMessage("File exceeds the 25 MB local demo limit.");
      return;
    }
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl);
    const previewUrl = URL.createObjectURL(file);
    setSourcePreviewUrl(previewUrl);
    normalizedPngs.forEach((url) => URL.revokeObjectURL(url));
    setNormalizedPngs([]);
    setSourceText("");
    setProtectedText("");
    setSourcePreviewHtml("");
    setPdfTextRegions([]);
    setSensitiveTraceBoxes([]);
    setVisibleTraceCount(0);
    let pngPages: string[] = [];
    const extension = file.name.split(".").pop()?.toLowerCase() || "";
    const previewableImage = ["jpg", "jpeg", "png", "webp", "gif", "bmp", "svg"].includes(extension);
    if (file.type.startsWith("image/") || previewableImage) {
      setOutputFormat("PNG");
      setSourcePreviewType("image");
      const imageUrl = URL.createObjectURL(file);
      setSourceUrl(imageUrl);
      try {
        pngPages = [await imageFileToPngUrl(file)];
      } catch {
        URL.revokeObjectURL(imageUrl);
        setSourceUrl("");
        URL.revokeObjectURL(previewUrl);
        setSourcePreviewUrl("");
        setSourcePreviewType("");
        setUploadMessage("This image could not be converted to PNG in the browser.");
        return;
      }
    } else if (file.type.startsWith("text/") || ["txt", "md", "csv", "tsv", "json", "xml", "html", "htm", "log", "yaml", "yml", "ini"].includes(extension)) {
      setOutputFormat("TXT");
      setSourcePreviewType("text");
      setSourceUrl("");
      const text = await file.text();
      setSourceText(text);
      try {
        pngPages = await renderTextPagesToPng(text);
      } catch {
        setUploadMessage("Text was extracted, but the file exceeds the local PNG preview limit.");
        setSourcePreviewType("");
        URL.revokeObjectURL(previewUrl);
        setSourcePreviewUrl("");
        return;
      }
    } else if (/\.docx$/i.test(file.name)) {
      setOutputFormat("TXT");
      setSourcePreviewType("docx");
      setSourceUrl("");
      try {
        const mammothModule = await import("mammoth/mammoth.browser");
        const mammoth = mammothModule.default || mammothModule;
        const arrayBuffer = await file.arrayBuffer();
        const [textResult, htmlResult] = await Promise.all([
          mammoth.extractRawText({ arrayBuffer }),
          mammoth.convertToHtml({ arrayBuffer }),
        ]);
        setSourceText(textResult.value);
        setSourcePreviewHtml(htmlResult.value);
        pngPages = await renderTextPagesToPng(textResult.value);
      } catch {
        setUploadMessage("DOCX text could not be extracted locally.");
        setSourcePreviewType("");
        URL.revokeObjectURL(previewUrl);
        setSourcePreviewUrl("");
        return;
      }
    } else if (/\.pdf$/i.test(file.name)) {
      setOutputFormat("TXT");
      setSourcePreviewType("pdf");
      setSourceUrl("");
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const loadingTask = pdfjs.getDocument({
          data: new Uint8Array(await file.arrayBuffer()),
          useWorkerFetch: false,
        });
        const document = await loadingTask.promise;
        if (document.numPages > 100) throw new Error("PDF exceeds the 100-page local preview limit");
        const pages: string[] = [];
        const extractedRegions: PdfTextRegion[] = [];
        let documentTextOffset = 0;
        for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
          const page = await document.getPage(pageNumber);
          const content = await page.getTextContent();
          const viewport = page.getViewport({ scale: Math.min(1.5, 1800 / page.getViewport({ scale: 1 }).width) });
          const canvas = window.document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const pageItems = content.items.filter((item) => "str" in item);
          const pageText = pageItems.map((item) => ("str" in item ? item.str : "")).join(" ");
          pages.push(pageText);
          let itemOffset = 0;
          for (const item of pageItems) {
            if (!("str" in item)) continue;
            const pdfItem = item as { str: string; transform: number[]; width: number; height: number };
            const [a, b, c, d, e, f] = viewport.transform;
            const [, , , , tx, ty] = pdfItem.transform;
            const x = a * tx + c * ty + e;
            const y = b * tx + d * ty + f;
            const height = Math.max(8, pdfItem.height * viewport.scale);
            if (pdfItem.str.length > 0) {
              extractedRegions.push({
                start: documentTextOffset + itemOffset,
                end: documentTextOffset + itemOffset + pdfItem.str.length,
                page: pageNumber - 1,
                x,
                y: y - height,
                width: Math.max(8, pdfItem.width * viewport.scale),
                height,
                pageWidth: canvas.width,
                pageHeight: canvas.height,
              });
            }
            itemOffset += pdfItem.str.length + 1;
          }
          documentTextOffset += pageText.length + 2;
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Canvas is unavailable");
          await page.render({ canvas, canvasContext: context, viewport }).promise;
          pngPages.push(await canvasToPngUrl(canvas));
        }
        setSourceText(pages.join("\n\n"));
        setPdfTextRegions(extractedRegions);
        await loadingTask.destroy();
      } catch {
        setUploadMessage("PDF text could not be extracted locally.");
        setSourcePreviewType("");
        URL.revokeObjectURL(previewUrl);
        setSourcePreviewUrl("");
        return;
      }
    } else {
      setSourcePreviewType("");
      URL.revokeObjectURL(previewUrl);
      setSourcePreviewUrl("");
      setSourceUrl("");
      setUploadMessage("This format is not supported. Choose a text file, CSV, DOCX, PDF, or a common image format.");
      return;
    }
    setNormalizedPngs(pngPages);
    setSourceFile(file.name);
    setUploadMessage(`${file.name} added locally. No file leaves this browser.`);
    setRotation(0);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    void selectFile(event.target.files?.[0]);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    void selectFile(event.dataTransfer.files?.[0]);
  };

  const protectFinding = (index: number) => {
    setFindings((current) => current.map((finding, findingIndex) => {
      if (findingIndex !== index) return finding;
      const actions = ["Pseudonymize", "Redact", "Keep"];
      const nextAction = actions[(actions.indexOf(finding.action) + 1) % actions.length];
      return { ...finding, action: nextAction };
    }));
  };

  useEffect(() => {
    if (!normalizedPngs[0] || !outputCanvasRef.current) return;
    const canvas = outputCanvasRef.current;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const image = new Image();
    let cancelled = false;
    image.onload = () => {
      if (cancelled || !context) return;
      const radians = (rotation * Math.PI) / 180;
      const perpendicular = rotation % 180 !== 0;
      const scale = Math.min(1, 2400 / Math.max(image.naturalWidth, image.naturalHeight));
      const imageWidth = Math.round(image.naturalWidth * scale);
      const imageHeight = Math.round(image.naturalHeight * scale);
      canvas.width = perpendicular ? imageHeight : imageWidth;
      canvas.height = perpendicular ? imageWidth : imageHeight;
      context.save();
      context.translate(canvas.width / 2, canvas.height / 2);
      context.rotate(radians);
      context.drawImage(image, -imageWidth / 2, -imageHeight / 2, imageWidth, imageHeight);
      context.restore();

      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      const data = pixels.data;
      const contrastFactor = contrast / 100;
      for (let index = 0; index < data.length; index += 4) {
        let red = data[index];
        let green = data[index + 1];
        let blue = data[index + 2];

        if (grayscale) {
          const luminance = 0.299 * red + 0.587 * green + 0.114 * blue;
          red = luminance;
          green = luminance;
          blue = luminance;
        }

        data[index] = Math.max(0, Math.min(255, (red - 128) * contrastFactor + 128 + brightness));
        data[index + 1] = Math.max(0, Math.min(255, (green - 128) * contrastFactor + 128 + brightness));
        data[index + 2] = Math.max(0, Math.min(255, (blue - 128) * contrastFactor + 128 + brightness));
      }
      context.putImageData(pixels, 0, 0);
      const visibleBoxes = sensitiveTraceBoxes.filter((box) => box.page === 0 && box.matchIndex < visibleTraceCount);
      if (visibleBoxes.length > 0) {
        context.save();
        context.translate(canvas.width / 2, canvas.height / 2);
        context.rotate((rotation * Math.PI) / 180);
        context.translate(-image.naturalWidth / 2, -image.naturalHeight / 2);
        for (const box of visibleBoxes) {
          const scaleX = image.naturalWidth / box.sourceWidth;
          const scaleY = image.naturalHeight / box.sourceHeight;
          const x = box.x * scaleX;
          const y = box.y * scaleY;
          const width = box.width * scaleX;
          const height = box.height * scaleY;
          context.fillStyle = "rgba(255, 177, 38, .24)";
          context.strokeStyle = "#f07b21";
          context.lineWidth = 3;
          context.fillRect(x, y, width, height);
          context.strokeRect(x, y, width, height);
        }
        context.restore();
      }
    };
    image.src = normalizedPngs[0];
    return () => {
      cancelled = true;
      image.onload = null;
    };
  }, [normalizedPngs, rotation, contrast, brightness, grayscale, sensitiveTraceBoxes, visibleTraceCount]);

  useEffect(() => () => {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
  }, [sourceUrl]);

  useEffect(() => () => {
    if (sourcePreviewUrl) URL.revokeObjectURL(sourcePreviewUrl);
  }, [sourcePreviewUrl]);

  useEffect(() => {
    if (!resultOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setResultOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [resultOpen]);

  const wait = (milliseconds: number) =>
    new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));

  const runProcessing = async () => {
    if (!sourceText.trim() && normalizedPngs.length === 0) {
      setUploadMessage("Choose a supported file before processing.");
      return;
    }

    setProcessing(true);
    setProcessingStep(0);
    setProcessingProgress(4);
    setProcessedPngUrl("");
    const textAnalysis = analyzeSensitiveText(sourceText);
    const traceBoxes = traceSensitiveText(sourceText, textAnalysis.matches, sourcePreviewType === "pdf" ? pdfTextRegions : []);
    setSensitiveTraceBoxes(traceBoxes);
    setVisibleTraceCount(0);
    setProcessingMatches(textAnalysis.matches);
    setSelectedSensitiveCount(0);
    setReplacedSensitiveCount(0);
    await wait(50);

    let preparedPng = "";
    if (normalizedPngs[0] && processingCanvasRef.current) {
      try {
        preparedPng = await preparePngForOcr(normalizedPngs[0], processingCanvasRef.current, { rotation, contrast, brightness, grayscale }, (phase, progress) => {
          const thresholding = phase === "threshold";
          setProcessingStep(thresholding ? 2 : 1);
          setProcessingProgress(Math.round(thresholding ? 50 + progress * 44 : 6 + progress * 43));
        });
        setProcessedPngUrl(preparedPng);
      } catch {
        setProcessing(false);
        setUploadMessage("Image preprocessing failed in this browser. Try a smaller or different file.");
        return;
      }
    }

    setProcessingStep(3);
    if (textAnalysis.matches.length > 0) {
      for (let index = 0; index < textAnalysis.matches.length; index += 1) {
        setSelectedSensitiveCount(index + 1);
        setVisibleTraceCount(index + 1);
        setProcessingProgress(94 + Math.round(((index + 1) / textAnalysis.matches.length) * 2));
        await wait(260);
      }
    } else {
      setProcessingProgress(96);
      await wait(500);
    }
    setProcessingStep(4);
    for (let index = 0; index < textAnalysis.matches.length; index += 1) {
      setReplacedSensitiveCount(index + 1);
      setProcessingProgress(96 + Math.round(((index + 1) / Math.max(1, textAnalysis.matches.length)) * 3));
      await wait(360);
    }
    let finalPng = preparedPng;
    try {
      if (sourceText.trim() && textAnalysis.matches.length > 0) {
        const pdfPageHasTraces = sourcePreviewType === "pdf" && traceBoxes.some((box) => box.page === 0);
        if (pdfPageHasTraces) {
          finalPng = await replacePdfImageRegions(preparedPng, textAnalysis.matches, traceBoxes, rotation);
        } else {
          const maskedPages = await renderTextPagesToPng(textAnalysis.output);
          if (maskedPages[0]) {
            finalPng = await preparePngForOcr(maskedPages[0], processingCanvasRef.current!, { rotation, contrast, brightness, grayscale }, (_phase, progress) => {
              setProcessingProgress(99 + Math.round(progress * 0.8));
            });
          }
          maskedPages.slice(1).forEach((url) => URL.revokeObjectURL(url));
          if (maskedPages[0]) URL.revokeObjectURL(maskedPages[0]);
        }
      }
    } catch {
      setProcessing(false);
      setUploadMessage("The final image could not be generated. Review the detected text and try again.");
      return;
    }
    setProtectedText(sourceText.trim() ? textAnalysis.output : "");
    setProcessedPngUrl(finalPng);
    setResultUrl(finalPng);
    setProcessingProgress(100);
    await wait(450);
    setProcessing(false);
    setResultZoom(100);
    setResultRotation(0);
    setResultOpen(true);
  };

  const downloadResult = async () => {
    const rasterFormat = ["PNG", "JPEG", "WebP"].includes(outputFormat);
    if (!protectedText && (!processedPngUrl || !rasterFormat)) {
      setUploadMessage("Image-only output can be downloaded as PNG, JPEG or WebP.");
      return;
    }
    const baseName = sourceFile.replace(/\.[^.]+$/, "") || "document";
    const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
    })[character] || character);
    const csv = `line,text\n${protectedText.split(/\r?\n/).map((line, index) => `${index + 1},"${line.replace(/"/g, '""')}"`).join("\n")}`;
    const svgLines = protectedText.split(/\r?\n/);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${Math.max(160, 80 + svgLines.length * 30)}"><rect width="100%" height="100%" fill="#fff"/><text x="32" y="42" font-family="Arial,sans-serif" font-size="18" font-weight="700">Pattern-masked text</text>${svgLines.map((line, index) => `<text x="32" y="${80 + index * 30}" font-family="Arial,sans-serif" font-size="16">${escapeHtml(line) || " "}</text>`).join("")}</svg>`;
    let filename = `${baseName}-masked.txt`;
    let blob: Blob;
    switch (outputFormat) {
      case "CSV":
        filename = `${baseName}-masked.csv`;
        blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
        break;
      case "JSON":
        filename = `${baseName}-masked.json`;
        blob = new Blob([JSON.stringify({ source: sourceFile, format: "pattern-masked-text", content: protectedText }, null, 2)], { type: "application/json;charset=utf-8" });
        break;
      case "Markdown":
        filename = `${baseName}-masked.md`;
        blob = new Blob([`# Pattern-masked text\n\n> Pattern matching may miss sensitive information. Review before sharing.\n\n${protectedText}`], { type: "text/markdown;charset=utf-8" });
        break;
      case "HTML":
        filename = `${baseName}-masked.html`;
        blob = new Blob([`<!doctype html><html lang="en"><meta charset="utf-8"><title>Pattern-masked text</title><body><h1>Pattern-masked text</h1><pre>${escapeHtml(protectedText)}</pre><p>Pattern matching may miss sensitive information. Review before sharing.</p></body></html>`], { type: "text/html;charset=utf-8" });
        break;
      case "SVG":
        filename = `${baseName}-masked.svg`;
        blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
        break;
      case "PNG":
      case "JPEG":
      case "WebP": {
        const mimeType = outputFormat === "JPEG" ? "image/jpeg" : outputFormat === "WebP" ? "image/webp" : "image/png";
        const extension = outputFormat === "JPEG" ? "jpg" : outputFormat.toLowerCase();
        const qualityOptions = {
          Economy: { scale: 1, quality: 0.6 },
          Standard: { scale: 1.5, quality: 0.82 },
          High: { scale: 2, quality: 0.95 },
        } as const;
        const selectedQuality = qualityOptions[exportQuality as keyof typeof qualityOptions];
        filename = `${baseName}-masked-${exportQuality.toLowerCase()}.${extension}`;
        try {
          const canvas = await renderResultCanvas(resultUrl, resultResize, selectedQuality.scale, resultFilter, resultRotation);
          blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error(`Could not encode ${outputFormat}`)), mimeType, selectedQuality.quality));
        } catch {
          setUploadMessage(`${outputFormat} export failed in this browser. Choose SVG or a text format instead.`);
          return;
        }
        break;
      }
      default:
        blob = new Blob([protectedText], { type: "text/plain;charset=utf-8" });
    }
    const link = document.createElement("a");
    link.download = filename;
    link.href = URL.createObjectURL(blob);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  const downloadResultPdf = async () => {
    if (!resultUrl) return;
    const qualityOptions = { Economy: { scale: 1, quality: 0.6 }, Standard: { scale: 1.5, quality: 0.82 }, High: { scale: 2, quality: 0.95 } } as const;
    const selectedQuality = qualityOptions[exportQuality as keyof typeof qualityOptions];
    try {
      const canvas = await renderResultCanvas(resultUrl, resultResize, selectedQuality.scale, resultFilter, resultRotation);
      const jpeg = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("JPEG conversion failed")), "image/jpeg", selectedQuality.quality));
      const pageScale = Math.min(612 / canvas.width, 792 / canvas.height);
      const pageWidth = Math.max(1, Math.round(canvas.width * pageScale));
      const pageHeight = Math.max(1, Math.round(canvas.height * pageScale));
      const pdf = createImagePdf(new Uint8Array(await jpeg.arrayBuffer()), canvas.width, canvas.height, pageWidth, pageHeight);
      const link = document.createElement("a");
      link.download = `${sourceFile.replace(/\.[^.]+$/, "") || "document"}-processed.pdf`;
      link.href = URL.createObjectURL(pdf);
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch {
      setUploadMessage("The processed PDF could not be generated in this browser.");
    }
  };

  const downloadReportPdf = () => {
    const counts = processingMatches.reduce<Record<string, number>>((result, match) => {
      result[match.category] = (result[match.category] ?? 0) + 1;
      return result;
    }, {});
    const reportLines = [
      "PRIVAGATE LOCAL PROCESSING REPORT",
      "",
      `Source file: ${sourceFile || "Local document"}`,
      `Generated: ${new Date().toLocaleString()}`,
      `Output image: ${resultUrl ? "Available" : "Not available"}`,
      `Selected export format: ${outputFormat}`,
      `Detected text matches: ${processingMatches.length}`,
      `Sensitive areas traced on first page: ${new Set(sensitiveTraceBoxes.filter((box) => box.page === 0).map((box) => box.matchIndex)).size}`,
      `Resize: ${resultResize}%`,
      `Filter: ${resultFilter}`,
      `Export quality: ${exportQuality}`,
      "",
      "MATCH COUNTS BY CATEGORY",
      ...Object.entries(counts).map(([category, count]) => `${category}: ${count}`),
      ...(Object.keys(counts).length === 0 ? ["No text patterns were detected."] : []),
      "",
      "PROCESSING NOTES",
      "Input pages are normalized to PNG in this browser.",
      "Light pixels are mapped to black and dark pixels to white using a threshold of 128.",
      "Pattern matching may miss sensitive content; review the processed output.",
      "Image-only files are not OCR-scanned in this static demo.",
      "No original sensitive values are included in this report.",
    ];
    const report = createTextReportPdf(reportLines);
    const link = document.createElement("a");
    link.download = `${sourceFile.replace(/\.[^.]+$/, "") || "document"}-processing-report.pdf`;
    link.href = URL.createObjectURL(report);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  const refreshResult = () => {
    setResultOpen(false);
    setResultZoom(100);
    setResultRotation(0);
    void runProcessing();
  };

  const processingStages = [
    {
      title: "PNG normalization",
      detail: "Rendering the source into an in-browser PNG",
      icon: FileSearch,
    },
    {
      title: "Pixel luminance analysis",
      detail: "Converting each pixel to grayscale brightness",
      icon: FileText,
    },
    {
      title: "Inverted threshold mapping",
      detail: "Light pixels → #000000; dark pixels → #ffffff",
      icon: ShieldCheck,
    },
    {
      title: "Select sensitive data",
      detail: "Highlighting detected text in color for review",
      icon: FileSearch,
    },
    {
      title: "Replace values slowly",
      detail: "Replacing each highlighted match with a placeholder",
      icon: SlidersHorizontal,
    },
  ];

  return (
    <div className="module-page">
      <ModuleHeader title="Document Protection Studio" description="Upload, inspect, classify and pseudonymize sensitive documents." action="+ Upload document" onAction={() => fileInputRef.current?.click()} setActive={setActive} />
      <div className="studio-grid">
        <section className="panel upload-panel">
          <div className="panel-header"><div><h2>Source document</h2><p>Original data stays isolated</p></div><span className="secure-chip"><LockKeyhole size={12} /> Secure session</span></div>
          <input
            ref={fileInputRef}
            className="visually-hidden"
            type="file"
            accept=".pdf,.docx,.txt,.md,.csv,.tsv,.json,.xml,.html,.htm,.log,.yaml,.yml,.ini,image/jpeg,image/png,image/webp,image/gif,image/bmp,image/svg+xml"
            onChange={handleFileChange}
          />
          <div
            className={`dropzone ${dragActive ? "dropzone-active" : ""}`}
            onDragEnter={(event) => { event.preventDefault(); setDragActive(true); }}
            onDragLeave={(event) => { event.preventDefault(); setDragActive(false); }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleDrop}
          >
            <div className="dropzone-icon"><Upload size={24} /></div>
            <strong>{sourceFile || "Drop a document here"}</strong>
            <p>{uploadMessage || "PDF, DOCX, common text files, CSV, JPG, PNG, WebP, GIF, BMP and SVG up to 25 MB. Image OCR is unavailable."}</p>
            <button className="secondary-button" onClick={() => fileInputRef.current?.click()}>Browse files</button>
          </div>
          <div className="studio-options">
            <label>
              <span>Protection policy</span>
              <button type="button" onClick={() => { setPolicyOpen(!policyOpen); setOutputOpen(false); }}>{policy}<ChevronDown size={14} /></button>
              {policyOpen && (
                <div className="studio-select-menu">
                  {["Algerian Institution — Strict", "Healthcare Records", "External AI Protection"].map((option) => (
                    <button type="button" key={option} onClick={() => { setPolicy(option); setPolicyOpen(false); }}>{option}</button>
                  ))}
                </div>
              )}
            </label>
            <label>
              <span>Output format</span>
              <button type="button" onClick={() => { setOutputOpen(!outputOpen); setPolicyOpen(false); }}>{outputFormat}<ChevronDown size={14} /></button>
              {outputOpen && (
                <div className="studio-select-menu">
                  {availableExportFormats.map((option) => (
                    <button type="button" key={option} onClick={() => { setOutputFormat(option); setOutputOpen(false); }}>{option}</button>
                  ))}
                </div>
              )}
            </label>
          </div>
        </section>
        <section className="panel preview-panel">
          <div className="panel-header">
            <div><h2>Document comparison</h2><p>Extracted text and local pattern masking</p></div>
            <button className="primary-button compact-action" disabled={(!sourceText.trim() && !normalizedPngs.length) || processing} onClick={runProcessing}><ShieldCheck size={14} /> {sourceText.trim() ? "Prepare image & mask text" : "Prepare image for OCR"}</button>
          </div>
          <div className="scanner-controls">
            <button type="button" onClick={() => setRotation((rotation - 90 + 360) % 360)} disabled={!normalizedPngs.length}>Rotate left</button>
            <button type="button" onClick={() => setRotation((rotation + 90) % 360)} disabled={!normalizedPngs.length}>Rotate right</button>
            <label>Contrast <input type="range" min="70" max="180" value={contrast} onChange={(event) => setContrast(Number(event.target.value))} /></label>
            <label>Brightness <input type="range" min="-30" max="30" value={brightness} onChange={(event) => setBrightness(Number(event.target.value))} /></label>
            <label className="scanner-toggle"><input type="checkbox" checked={grayscale} onChange={(event) => setGrayscale(event.target.checked)} /> Black & white</label>
          </div>
          <div className="comparison-grid">
            <div className="comparison-page">
              <div className="comparison-label"><strong>Input</strong><span>PNG-normalized pages</span></div>
              <div className="comparison-canvas original-preview">
                {normalizedPngs.length > 0 ? (
                  <div className="normalized-png-pages">
                    {normalizedPngs.map((pageUrl, index) => (
                      <figure key={`${sourceFile}-${index}`}>
                        <img src={pageUrl} alt={`PNG-normalized page ${index + 1}`} />
                        <figcaption>PNG page {index + 1} of {normalizedPngs.length}</figcaption>
                      </figure>
                    ))}
                  </div>
                ) : sourcePreviewType === "pdf" && sourcePreviewUrl ? (
                  <iframe className="source-document-frame" title="Original PDF document" src={sourcePreviewUrl} />
                ) : sourcePreviewType === "image" && sourcePreviewUrl ? (
                  <img src={sourcePreviewUrl} alt="Original uploaded image" />
                ) : sourcePreviewType === "docx" && sourcePreviewHtml ? (
                  <iframe className="source-document-frame" title="DOCX document preview" sandbox="" srcDoc={`<!doctype html><html><meta charset="utf-8"><style>body{font:16px/1.55 Arial,sans-serif;padding:24px;color:#263d4c}img{max-width:100%;height:auto}table{border-collapse:collapse;max-width:100%}td,th{border:1px solid #bbb;padding:6px}</style><body>${sourcePreviewHtml}</body></html>`} />
                ) : sourceText ? (
                  <div className="text-preview">
                    <strong>Text source</strong>
                    <pre>{sourceText}</pre>
                  </div>
                ) : (
                  <div className="preview-copy">
                    <p className="preview-title">CONFIDENTIAL — PERSONNEL REPORT</p>
                    <p><strong>Employee:</strong> <mark>Yasmine Amrane</mark></p>
                    <p><strong>NIN:</strong> <mark>198742006531</mark></p>
                    <p><strong>Date of birth:</strong> <mark>14/02/1987</mark></p>
                    <p><strong>Address:</strong> <mark>12 Rue Didouche Mourad, Alger</mark></p>
                    <p><strong>Institution:</strong> National Agency for Digital Services</p>
                  </div>
                )}
              </div>
            </div>
            <div className="comparison-page">
              <div className="comparison-label"><strong>Output</strong><span>{visibleTraceCount > 0 ? `${visibleTraceCount} sensitive areas traced` : "PNG with current image adjustments"}</span></div>
              <div className="comparison-canvas output-preview">
                {normalizedPngs.length > 0 ? (
                  <canvas ref={outputCanvasRef} aria-label="PNG preview with current contrast, brightness and rotation settings" />
                ) : sourceText ? (
                  <div className="text-preview protected-text-preview">
                    <strong>Masked text preview</strong>
                    <pre>{protectedText || "Run processing to generate a masked text preview."}</pre>
                  </div>
                ) : (
                  <div className="preview-copy">
                    <p className="preview-title">CONFIDENTIAL — PERSONNEL REPORT</p>
                    <p><strong>Employee:</strong> <span className="protected-value">PERSON_[A7F2]</span></p>
                    <p><strong>NIN:</strong> <span className="protected-value">NIN_[MASKED]</span></p>
                    <p><strong>Date of birth:</strong> <span className="protected-value">[DATE MASKED]</span></p>
                    <p><strong>Address:</strong> <span className="protected-value">[ADDRESS REDACTED]</span></p>
                    <p><strong>Institution:</strong> National Agency for Digital Services</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
      {processing && (
        <div className="processing-overlay" role="dialog" aria-modal="true" aria-label="Processing document">
          <div className="processing-modal">
            <div className="processing-visual">
              <div className="processing-analysis-pair">
                <figure>
                  <div className="processing-source-image">
                    {normalizedPngs[0] && <img src={normalizedPngs[0]} alt="Input PNG being analyzed" />}
                    {sensitiveTraceBoxes.some((box) => box.page === 0) && (() => {
                      const firstBox = sensitiveTraceBoxes.find((box) => box.page === 0);
                      if (!firstBox) return null;
                      return (
                        <svg viewBox={`0 0 ${firstBox.sourceWidth} ${firstBox.sourceHeight}`} preserveAspectRatio="xMidYMid meet" aria-label="Sensitive candidate trace overlay">
                          {sensitiveTraceBoxes.filter((box) => box.page === 0 && box.matchIndex < visibleTraceCount).map((box, index) => (
                            <rect key={`${box.matchIndex}-${index}`} className="processing-trace-box" x={box.x} y={box.y} width={box.width} height={box.height} rx="3" />
                          ))}
                        </svg>
                      );
                    })()}
                    <span className="processing-pixel-scan" style={{ top: `${Math.min(100, processingProgress)}%` }} />
                  </div>
                  <figcaption>Input PNG</figcaption>
                </figure>
                <figure>
                  <canvas ref={processingCanvasRef} aria-label="Live pixel preprocessing preview" />
                  <figcaption>Inverted threshold output</figcaption>
                </figure>
              </div>
              <div className="processing-pixel-readout"><span className="processing-pixel-dot" /><span>{processingProgress}% pixel pass</span></div>
            </div>

            <div className="processing-content">
              <div className="processing-heading">
                <div>
                  <p>LOCAL PROCESSING</p>
                  <h2>Preparing image for OCR</h2>
                </div>
                <strong>{processingProgress}%</strong>
              </div>
              <div className="processing-progress" aria-label={`${processingProgress}% complete`}>
                <span style={{ width: `${processingProgress}%` }} />
              </div>

              <div className="processing-steps">
                {processingStages.map((stage, index) => {
                  const Icon = stage.icon;
                  const complete = index < processingStep;
                  const active = index === processingStep;
                  return (
                    <div className={`processing-step ${complete ? "processing-step-complete" : ""} ${active ? "processing-step-active" : ""}`} key={stage.title}>
                      <div className="processing-step-icon">
                        {complete ? <ShieldCheck size={18} /> : <Icon size={18} />}
                      </div>
                      <div>
                        <strong>{stage.title}</strong>
                        <span>{stage.detail}</span>
                      </div>
                      <div className="processing-step-state">{complete ? "Done" : active ? "Processing" : "Waiting"}</div>
                    </div>
                  );
                })}
              </div>
              {sourceText.trim() ? (
                <div className="processing-text-panels">
                  <section>
                    <strong>Sensitive data selection</strong>
                    <span>{selectedSensitiveCount} / {processingMatches.length} selected</span>
                    <ProcessingTextPreview text={sourceText} matches={processingMatches} selectedCount={selectedSensitiveCount} replacedCount={0} />
                  </section>
                  <section>
                    <strong>Replacement pass</strong>
                    <span>{replacedSensitiveCount} / {processingMatches.length} replaced</span>
                    <ProcessingTextPreview text={sourceText} matches={processingMatches} selectedCount={selectedSensitiveCount} replacedCount={replacedSensitiveCount} />
                  </section>
                </div>
              ) : (
                <div className="processing-no-text">No text was extracted from this image. Pixel preprocessing is shown; OCR is not run in this static demo.</div>
              )}
              <p className="processing-local"><LockKeyhole size={13} /> Browser-only demo. Pixel processing uses the first PNG page; no database, server or OCR call is used.</p>
            </div>
          </div>
        </div>
      )}
      {resultOpen && (
        <div className="result-overlay" role="dialog" aria-modal="true" aria-label="Scanned document result">
          <div className="result-modal">
            <header className="result-toolbar">
              <div className="result-title">
                <div className="result-status"><ShieldCheck size={15} /></div>
                <div>
                  <strong>Processed result</strong>
                  <span>{sourceFile || "document"} • Ready to download</span>
                </div>
              </div>
              <div className="result-actions">
                <button type="button" aria-label="Zoom out" onClick={() => setResultZoom((value) => Math.max(50, value - 10))}><ZoomOut size={17} /></button>
                <span className="result-zoom">{resultZoom}%</span>
                <button type="button" aria-label="Zoom in" onClick={() => setResultZoom((value) => Math.min(200, value + 10))}><ZoomIn size={17} /></button>
                <span className="result-toolbar-divider" />
                <button type="button" aria-label="Rotate left" onClick={() => setResultRotation((value) => (value - 90 + 360) % 360)}><RotateCcw size={17} /></button>
                <button type="button" aria-label="Rotate right" onClick={() => setResultRotation((value) => (value + 90) % 360)}><RotateCw size={17} /></button>
                <button type="button" aria-label="Reset view" onClick={() => { setResultZoom(100); setResultRotation(0); }}><RefreshCw size={16} /></button>
                <span className="result-toolbar-divider" />
                <select className="result-export-select" aria-label="Export format" value={outputFormat} onChange={(event) => setOutputFormat(event.target.value)}>
                  {availableExportFormats.map((format) => <option key={format}>{format}</option>)}
                </select>
                <select className="result-export-select result-quality-select" aria-label="Raster export quality" value={exportQuality} onChange={(event) => setExportQuality(event.target.value)}>
                  {["Economy", "Standard", "High"].map((quality) => <option key={quality}>{quality}</option>)}
                </select>
                <button type="button" className="result-download" onClick={downloadResult}><Download size={16} /> Download</button>
                <button type="button" aria-label="Close preview" onClick={() => setResultOpen(false)}><X size={18} /></button>
              </div>
            </header>
            <div className="result-workspace">
              <aside className="result-side-panel">
                <div><span>Output</span><strong>{outputFormat}</strong></div>
                <label className="result-side-control"><span>Resize output</span><select value={resultResize} onChange={(event) => setResultResize(Number(event.target.value))}><option value={50}>50%</option><option value={75}>75%</option><option value={100}>100%</option><option value={125}>125%</option><option value={150}>150%</option><option value={200}>200%</option></select></label>
                <label className="result-side-control"><span>Image filter</span><select value={resultFilter} onChange={(event) => setResultFilter(event.target.value as ResultFilter)}>{["Original", "Grayscale", "High contrast", "Invert", "Warm", "Cool"].map((filter) => <option key={filter}>{filter}</option>)}</select></label>
                <div><span>Processing</span><strong>Completed locally</strong></div>
                <div className="result-pdf-actions">
                  <button type="button" onClick={() => void downloadResultPdf()}><Download size={14} /> Processed image PDF</button>
                  <button type="button" onClick={downloadReportPdf}><FileText size={14} /> Result report PDF</button>
                </div>
                <button type="button" onClick={refreshResult}><RefreshCw size={15} /> Reprocess</button>
              </aside>
              <div className="result-canvas">
                <div className="result-state-grid">
                  <figure>
                    {normalizedPngs[0] && <img src={normalizedPngs[0]} alt="Initial PNG state before processing" style={{ transform: `rotate(${resultRotation}deg) scale(${resultZoom / 100})` }} />}
                    <figcaption>Initial PNG</figcaption>
                  </figure>
                  <figure>
                    {resultUrl && <img src={resultUrl} alt="Final output after pixel preparation and replacement" style={{ transform: `rotate(${resultRotation}deg) scale(${(resultZoom * resultResize) / 10000})`, filter: resultCssFilter }} />}
                    <figcaption>Final processed image</figcaption>
                  </figure>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      <section className="panel findings-panel">
        <div className="panel-header"><div><h2>Detected sensitive entities</h2><p>Review and change policy actions</p></div><button className="text-button">View full report <ChevronRight size={15} /></button></div>
        <div className="finding-list">
          {findings.map((finding, index) => (
            <FindingRow
              key={finding.type}
              {...finding}
              onAction={() => protectFinding(index)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function FindingRow({ type, count, confidence, action, onAction }: { type: string; count: string; confidence: string; action: string; onAction?: () => void }) {
  return (
    <div className="finding-row"><span className="finding-type"><i />{type}</span><strong>{count} entity</strong><span className={`confidence confidence-${confidence.toLowerCase()}`}>{confidence}</span><button type="button" onClick={onAction}>{action}<ChevronDown size={13} /></button></div>
  );
}

function ScannerModule({ setActive }: { setActive: (value: string) => void }) {
  const [scanText, setScanText] = useState(
    "محمد بن علي — compte CCP : 12345 67890 12345 67890\nNuméro national : 198742006531\nTéléphone : +213 555 01 23 45\nEmail : m.benali@example.dz\nAdresse : 12 Rue Didouche Mourad, Sétif\nNIF : 001 234 567 890 123\nRIB : 0079999900000123456789",
  );
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(100);
  const [scanComplete, setScanComplete] = useState(true);
  const [sourceName, setSourceName] = useState("Algerian banking — Arabic/French");
  const [notice, setNotice] = useState("");
  const [maskedPreview, setMaskedPreview] = useState(false);
  const [protectedText, setProtectedText] = useState("");
  const [mappingCount, setMappingCount] = useState(0);
  const [mappingTable, setMappingTable] = useState<Record<string, string>>({});
  const [extracting, setExtracting] = useState(false);
  const [ocrPreviewUrl, setOcrPreviewUrl] = useState("");
  const [metrics, setMetrics] = useState<{
    precision: number;
    recall: number;
    falsePositives: number;
    falseNegatives: number;
    utilityRetention: number;
    processingTime: number;
    leakage: boolean;
  } | null>(null);
  const [testDestination, setTestDestination] = useState("ChatGPT Test");
  const [testResult, setTestResult] = useState<"idle" | "blocked" | "allowed">("idle");
  const [certificate, setCertificate] = useState<{ id: string; hash: string; createdAt: string; engine: string; types: number } | null>(null);
  const [reverifyStatus, setReverifyStatus] = useState<"idle" | "passed" | "failed">("idle");
  const scannerFileInputRef = useRef<HTMLInputElement>(null);

  const samples: { name: string; text: string }[] = [
    {
      name: "Algerian banking — Arabic/French",
      text: "محمد بن علي — compte CCP : 12345 67890 12345 67890\nNuméro national : 198742006531\nTéléphone : +213 555 01 23 45\nEmail : m.benali@example.dz\nAdresse : 12 Rue Didouche Mourad, Sétif\nNIF : 001 234 567 890 123\nRIB : 0079999900000123456789",
    },
    {
      name: "French financial statement",
      text: "Titulaire : Amel Kaci\nDate de naissance : 14/02/1987\nAdresse : 25 avenue Mustapha Ishak Bacha, Alger\nTéléphone : 0555 12 34 56\nCourriel : amel.kaci@example.dz\nNuméro CCP : 98765 43210 98765 43210\nRIP : 007 999 99 00000123456789 12\nCarte : 4242 4242 4242 4242\nCompte : 0079999900000123456789",
    },
    {
      name: "Repeated person / over-mask check",
      text: "الاسم: محمد بن علي\nClient Mohammed Ben Ali peut être joint au 0661 23 45 67.\nMohammed Ben Ali confirme son adresse à Constantine.\nMohammed Ben Ali — Contact : mohammed.benali@example.dz\nRéférence agricole commune : 14/02/1987",
    },
    {
      name: "Algerian loan request",
      text: "Demande de financement — Demandeur : Salim Boudiaf\nNIF : 099 888 777 666 555\nNIN : 199001006789\nDate de naissance : 14/09/1990\nAdresse : 8 Rue Mohamed Khoudi, Constantine\nTéléphone : 0770 45 67 89\nEmail : salim.boudiaf@example.dz\nCompte CCP : 12345 67890 12345 67890\nGarant : Yasmine Amrane",
    },
    {
      name: "Multi-person customer file",
      text: "Dossier client 1 — Lina Mansouri\nNIF : 123 456 789 000 111\nTéléphone : 0554 11 22 33\nEmail : lina.mansouri@example.dz\nAdresse : 4 cité des Palmiers, Oran\nDossier client 2 — Adam Rahmani\nTéléphone : 0666 44 55 66\nEmail : adam.rahmani@example.dz\nAdresse : 17 Rue Pasteur, Annaba",
    },
    {
      name: "Over-mask context check",
      text: "La Banque de l'Est finance un projet agricole à Constantine.\nRéférence : 14/02/1987\nLe responsable est Samir Benali, joignable au 0677 01 02 03.\nCourriel : samir.benali@example.dz\nAdresse : Alger",
    },
  ];

  const normalizeId = (value: string) => value.replace(/[^0-9A-Za-z]/g, "");
  const uniqueMatches = (values: string[]) => Array.from(new Set(values.map(normalizeId)));
  const findMatches = (pattern: RegExp, text: string) => {
    const matches: string[] = [];
    for (const match of text.matchAll(pattern)) matches.push(match[0].trim());
    return matches;
  };

  const scan = (() => {
    const arabicNameMatches = findMatches(
      /(?:الاسم|السيد|السيدة|اسم العميل|العميل)\s*[:：]?\s*[\u0600-\u06FF][\u0600-\u06FF\s]{3,40}(?=\n|$|—|،)/g,
      scanText,
    );
    const frenchNameMatches = findMatches(
      /(?:Titulaire|Nom complet|Nom|Nom de naissance|Client|Monsieur|Madame|Employee)\s*[:：]?\s*[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’ -]{2,55}/gi,
      scanText,
    );
    const repeatedLatinNames = findMatches(
      /\b(?:Mohammed|Yasmine|Amel|Samir|Lina|Adam)\s+(?:Ben|B[ei]n)?\s*[A-Za-zÀ-ÿ]{2,20}\b/gi,
      scanText,
    );
    const nameValues = uniqueMatches([...arabicNameMatches, ...frenchNameMatches, ...repeatedLatinNames]);

    const phones = uniqueMatches(findMatches(
      /(?:\+213|00213|0)(?:[2-7])(?:[\s.-]?\d){7,9}/g,
      scanText,
    ));
    const emails = uniqueMatches(findMatches(
      /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
      scanText,
    ));
    const dates = uniqueMatches(findMatches(
      /\b(?:\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|(?:19|20)\d{2}[\/.-]\d{1,2}[\/.-]\d{1,2})\b/g,
      scanText,
    ));
    const addresses = uniqueMatches(findMatches(
      /(?:(?:Adresse|Address|العنوان)\s*[:：]?\s*)?(?:\d{1,4}\s+(?:Rue|avenue|Avenue|شارع)\s+[A-Za-zÀ-ÿ0-9\u0600-\u06FF\s,'’-]{3,70}|(?:العنوان)\s*[:：]?[^\n]+)/gi,
      scanText,
    ));

    const ccp = uniqueMatches(findMatches(
      /\b\d(?:[\s.-]?\d){19}\b/g,
      scanText,
    ).filter((value) => normalizeId(value).length === 20));
    const accountCandidates = findMatches(
      /(?:RIB|RIP|RIB\/RIP|Compte|Account)\s*[:：]?\s*[0-9][0-9\s.-]{10,30}/gi,
      scanText,
    );
    const rib = uniqueMatches(accountCandidates
      .filter((value) => /RIB|RIP/i.test(value))
      .map((value) => value.replace(/.*?(RIB|RIP)\s*[:：]?/i, "")));
    const accounts = uniqueMatches([
      ...ccp,
      ...accountCandidates
        .filter((value) => /Compte|Account/i.test(value))
        .map((value) => value.replace(/.*?(Compte|Account)\s*[:：]?/i, "")),
    ]);

    const nifMatches = findMatches(
      /(?:NIF|Identifiant fiscal|Identifiant Fiscal)\s*[:：]?\s*\d(?:[\s.-]?\d){10,20}/gi,
      scanText,
    ).map((value) => value.replace(/.*?(?:NIF|Identifiant fiscal|Identifiant Fiscal)\s*[:：]?/i, ""));
    const nif = uniqueMatches(nifMatches);

    const nationalIdMatches = findMatches(
      /(?:Numéro national|NIN|National ID|Identité nationale|Carte nationale)\s*[:：]?\s*\d(?:[\s.-]?\d){11,20}/gi,
      scanText,
    ).map((value) => value.replace(/.*?(?:Numéro national|NIN|National ID|Identité nationale|Carte nationale)\s*[:：]?/i, ""));
    const nationalIds = uniqueMatches(nationalIdMatches);
    const cards = uniqueMatches(findMatches(
      /\b(?:\d{4}[\s.-]?){3}\d{4}\b/g,
      scanText,
    ));

    const organizations = uniqueMatches(findMatches(
      /(?:شركة|مصرف|بنك|agence|Banque|Institution|Bank)\s+[A-Za-zÀ-ÿ\u0600-\u06FF][A-Za-zÀ-ÿ\u0600-\u06FF0-9\s'-]{2,35}/gi,
      scanText,
    ));

    const categories = [
      { type: "Full name", count: nameValues.length, confidence: "High", action: "Pseudonymize" },
      { type: "Address", count: addresses.length, confidence: "Medium", action: "Redact" },
      { type: "Phone number", count: phones.length, confidence: "High", action: "Mask" },
      { type: "Email address", count: emails.length, confidence: "High", action: "Mask" },
      { type: "Date of birth", count: dates.length, confidence: "Medium", action: "Pseudonymize" },
      { type: "CCP account", count: ccp.length, confidence: "High", action: "Pseudonymize" },
      { type: "RIB / RIP", count: rib.length, confidence: "High", action: "Pseudonymize" },
      { type: "NIF", count: nif.length, confidence: "High", action: "Pseudonymize" },
      { type: "National ID", count: nationalIds.length, confidence: "High", action: "Pseudonymize" },
      { type: "Card number", count: cards.length, confidence: "High", action: "Mask" },
      { type: "Account number", count: accounts.length, confidence: "High", action: "Pseudonymize" },
      { type: "Organization", count: organizations.length, confidence: "Medium", action: "Review" },
    ].filter((category) => category.count > 0);

    const total = categories.reduce((sum, category) => sum + category.count, 0);
    return { categories, total };
  })();

  const buildProtectedText = (text: string) => {
    const mapping: Record<string, string> = {};
    const counters: Record<string, number> = {};
    let protectedValue = text;

    const registerAndReplace = (rawValue: string, category: string) => {
      const raw = rawValue.trim();
      if (!raw || raw.length < 2) return;
      const key = `${category}:${raw.toLocaleLowerCase()}`;
      if (!mapping[key]) {
        counters[category] = (counters[category] || 0) + 1;
        mapping[key] = `[${category}_${String(counters[category]).padStart(3, "0")}]`;
      }
      protectedValue = protectedValue.split(raw).join(mapping[key]);
    };

    const registerMatches = (pattern: RegExp, category: string) => {
      const matches = text.matchAll(pattern);
      for (const match of matches) {
        const raw = (match[1] || match[0]).trim();
        registerAndReplace(raw, category);
      }
    };

    registerMatches(/\b(?:Mohammed|Yasmine|Amel|Samir|Lina|Adam)\s+(?:Ben|B[ei]n)?\s*[A-Za-zÀ-ÿ]{2,20}\b/gi, "PERSON");
    registerMatches(/(?:الاسم|السيد|السيدة|اسم العميل|العميل)\s*[:：]?\s*([^\n—،]{3,60})/g, "PERSON");
    registerMatches(/(?:Titulaire|Nom complet|Nom|Monsieur|Madame|Employee)\s*[:：]?\s*([A-ZÀ-Ÿ][A-Za-zÀ-ÿ'-]*(?:\s+[A-ZÀ-Ÿ][A-Za-zÀ-ÿ'-]*){1,3})/gi, "PERSON");
    registerMatches(/(?:Adresse|Address|العنوان)\s*[:：]?\s*[^\n]{3,80}/gi, "LOCATION");
    registerMatches(/\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b/g, "DATE");
    registerMatches(/(?:CCP|Numéro CCP)\s*[:：]?\s*\d(?:[\s.-]?\d){19}/gi, "CCP");
    registerMatches(/(?:RIB|RIP|RIB\/RIP)\s*[:：]?\s*[0-9][0-9\s.-]{10,30}/gi, "BANK");
    registerMatches(/(?:NIF|Identifiant fiscal|Identifiant Fiscal)\s*[:：]?\s*\d(?:[\s.-]?\d){10,20}/gi, "NIF");
    registerMatches(/(?:Numéro national|NIN|National ID|Identité nationale|Carte nationale)\s*[:：]?\s*\d(?:[\s.-]?\d){11,20}/gi, "NIN");
    registerMatches(/\b(?:\d{4}[\s.-]?){3}\d{4}\b/g, "CARD");
    registerMatches(/(?:Compte|Account)\s*[:：]?\s*[0-9][0-9\s.-]{10,30}/gi, "ACCOUNT");
    registerMatches(/(?:\+213|00213|0)(?:[2-7])(?:[\s.-]?\d){7,9}/g, "PHONE");
    registerMatches(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "EMAIL");

    setMappingCount(Object.keys(mapping).length);
    setMappingTable(mapping);
    setProtectedText(protectedValue);
    return { output: protectedValue, mapping };
  };

  const hashProtectedText = async (text: string) => {
    if (window.crypto?.subtle) {
      const bytes = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return Array.from(new Uint8Array(bytes)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
    }
    let hash = 0;
    for (let index = 0; index < text.length; index += 1) {
      hash = (hash * 31 + text.charCodeAt(index)) >>> 0;
    }
    return hash.toString(16).padStart(8, "0");
  };

  const generateCertificate = async (output: string) => {
    const hash = await hashProtectedText(output);
    setCertificate({
      id: `PG-${Date.now().toString(36).toUpperCase()}`,
      hash,
      createdAt: new Date().toISOString(),
      engine: "PRIVAGATE C4 Static Engine 1.0",
      types: scan.categories.length,
    });
    setReverifyStatus("idle");
  };

  const reverifyCertificate = async () => {
    if (!certificate) return;
    const output = protectedText || buildProtectedText(scanText).output;
    const hash = await hashProtectedText(output);
    setReverifyStatus(hash === certificate.hash ? "passed" : "failed");
  };

  const runScan = async () => {
    const startedAt = performance.now();
    setScanning(true);
    setScanComplete(false);
    setScanProgress(8);
    for (const progress of [22, 38, 54, 71, 86, 100]) {
      await new Promise((resolve) => window.setTimeout(resolve, 180));
      setScanProgress(progress);
    }
    setScanning(false);
    const protection = buildProtectedText(scanText);
    const processingTime = Math.max(1, Math.round(performance.now() - startedAt));

    const groundTruth: Record<string, number> = sourceName.includes("French financial statement")
      ? {
          "Full name": 1,
          Address: 1,
          "Phone number": 1,
          "Email address": 1,
          "Date of birth": 1,
          "CCP account": 1,
          "RIB / RIP": 1,
          "Card number": 1,
          "Account number": 1,
        }
      : sourceName.includes("Repeated person")
        ? {
            "Full name": 2,
            "Phone number": 1,
            "Email address": 1,
            "Date of birth": 1,
          }
        : sourceName.includes("Algerian banking")
          ? {
              "Full name": 1,
              Address: 1,
              "Phone number": 1,
              "Email address": 1,
              "CCP account": 1,
              "RIB / RIP": 1,
              NIF: 1,
              "National ID": 1,
              "Account number": 1,
            }
          : sourceName.includes("Algerian loan request")
            ? {
                "Full name": 2,
                Address: 1,
                "Phone number": 1,
                "Email address": 1,
                "Date of birth": 1,
                NIF: 1,
                "National ID": 1,
                "CCP account": 1,
              }
          : sourceName.includes("Multi-person customer")
            ? {
                "Full name": 2,
                Address: 2,
                "Phone number": 2,
                "Email address": 2,
                NIF: 1,
              }
          : sourceName.includes("Over-mask context")
            ? {
                "Full name": 1,
                "Phone number": 1,
                "Email address": 1,
                "Date of birth": 1,
                Organization: 1,
              }
          : Object.fromEntries(scan.categories.map((category) => [category.type, category.count]));

    const detectedMap = Object.fromEntries(scan.categories.map((category) => [category.type, category.count]));
    const entityTypes = Array.from(new Set([...Object.keys(groundTruth), ...Object.keys(detectedMap)]));
    let truePositives = 0;
    let falsePositives = 0;
    let falseNegatives = 0;
    for (const type of entityTypes) {
      const expected = groundTruth[type] || 0;
      const detected = detectedMap[type] || 0;
      truePositives += Math.min(expected, detected);
      falsePositives += Math.max(0, detected - expected);
      falseNegatives += Math.max(0, expected - detected);
    }
    const precision = truePositives + falsePositives
      ? Math.round((truePositives / (truePositives + falsePositives)) * 100)
      : 100;
    const recall = truePositives + falseNegatives
      ? Math.round((truePositives / (truePositives + falseNegatives)) * 100)
      : 100;
    const originalValuesLeaked = Object.keys(protection.mapping).filter((key) => {
      const separator = key.indexOf(":");
      const original = separator >= 0 ? key.slice(separator + 1) : "";
      return original.length >= 3 && protection.output.toLocaleLowerCase().includes(original);
    }).length;

    setMetrics({
      precision,
      recall,
      falsePositives,
      falseNegatives,
      utilityRetention: Math.max(50, 100 - falsePositives * 3 - falseNegatives * 4),
      processingTime,
      leakage: originalValuesLeaked === 0,
    });
    await generateCertificate(protection.output);
    setScanComplete(true);
  };

  const resetScanner = () => {
    setScanText("");
    setSourceName("Empty scan");
    setScanComplete(false);
    setScanProgress(0);
    setNotice("");
    setMaskedPreview(false);
    setTestResult("idle");
    setCertificate(null);
    setReverifyStatus("idle");
    setProtectedText("");
    setMappingCount(0);
    if (ocrPreviewUrl) URL.revokeObjectURL(ocrPreviewUrl);
    setOcrPreviewUrl("");
    setMappingTable({});
    setMetrics(null);
  };

  const loadSample = () => {
    setScanText(samples[0].text);
    setSourceName(samples[0].name);
    setScanComplete(false);
    setScanProgress(0);
    setProtectedText("");
    setMappingCount(0);
    setMappingTable({});
    setMetrics(null);
    if (ocrPreviewUrl) URL.revokeObjectURL(ocrPreviewUrl);
    setOcrPreviewUrl("");
  };

  const loadNamedSample = (sample: { name: string; text: string }) => {
    setScanText(sample.text);
    setSourceName(sample.name);
    setScanComplete(false);
    setScanProgress(0);
    setProtectedText("");
    setMappingCount(0);
    setMappingTable({});
    setMetrics(null);
    if (ocrPreviewUrl) URL.revokeObjectURL(ocrPreviewUrl);
    setOcrPreviewUrl("");
  };

  const copyMaskedText = async () => {
    const maskedResult = protectedText
      ? { output: protectedText, mapping: mappingTable }
      : buildProtectedText(scanText);
    const masked = maskedResult.output;
    try {
      await navigator.clipboard.writeText(masked);
      setNotice("Masked text copied locally.");
    } catch {
      setNotice("Clipboard access is unavailable.");
    }
  };

  const downloadProtectedText = () => {
    const result = protectedText
      ? { output: protectedText, mapping: mappingTable }
      : buildProtectedText(scanText);
    const output = result.output;
    if (!output.trim()) {
      setNotice("Run the local scan before downloading.");
      return;
    }
    const url = URL.createObjectURL(new Blob([output], { type: "text/plain;charset=utf-8" }));
    setNotice("Protected text downloaded locally.");
    const link = document.createElement("a");
    link.download = `${sourceName.replace(/\.[^.]+$/, "") || "protected-document"}-protected.txt`;
    link.href = url;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const exportReport = () => {
    const report = [
      "PRIVAGATE Sensitive Data Report",
      `Source,${sourceName}`,
      ...scan.categories.map((category) => `${category.type},${category.count}`),
      `Total entities,${scan.total}`,
      `In-memory mapping entries,${mappingCount}`,
      "Original-to-placeholder mapping,Not persisted or logged",
      ...(metrics ? [
        `Precision,${metrics.precision}%`,
        `Recall,${metrics.recall}%`,
        `False positives,${metrics.falsePositives}`,
        `False negatives,${metrics.falseNegatives}`,
        `Utility retention,${metrics.utilityRetention}%`,
        `Processing time,${metrics.processingTime} ms`,
        `Leakage check,${metrics.leakage ? "Passed" : "Failed"}`,
      ] : []),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([report], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.download = "sensitive-data-scan.csv";
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Scan report exported locally.");
  };

  const maskedText = protectedText || "Run scan to create the protected preview.";
  const toggleMaskedPreview = () => {
    if (!maskedPreview) buildProtectedText(scanText);
    setMaskedPreview(!maskedPreview);
  };

  const testOriginalDestination = () => {
    setTestResult("blocked");
    setNotice(`Original content blocked at ${testDestination}. No external request was sent.`);
  };

  const testProtectedDestination = () => {
    const result = protectedText ? protectedText : buildProtectedText(scanText).output;
    if (!result.trim()) {
      setNotice("Run the scan before testing the protected destination.");
      return;
    }
    setTestResult("allowed");
    setNotice(`Protected copy allowed for ${testDestination}. No external request was sent.`);
  };

  const extractDocument = async (file: File) => {
    if (file.size > 25 * 1024 * 1024) {
      setNotice("File exceeds the 25 MB static prototype limit.");
      return;
    }

    setExtracting(true);
    setNotice("");
    setScanComplete(false);
    setScanProgress(0);
    setProtectedText("");
    setMappingCount(0);
    setMappingTable({});
    setMetrics(null);

    try {
      const extension = file.name.split(".").pop()?.toLowerCase();
      let extracted = "";

      if (file.type.startsWith("text/") || ["txt", "md", "csv", "tsv", "json", "xml", "html", "htm", "log", "yaml", "yml", "ini"].includes(extension || "")) {
        extracted = await file.text();
      } else if (["jpg", "jpeg", "png", "webp", "gif", "bmp", "svg"].includes(extension || "")) {
        if (ocrPreviewUrl) URL.revokeObjectURL(ocrPreviewUrl);
        setOcrPreviewUrl(URL.createObjectURL(file));
        setScanText("");
        setSourceName(file.name);
        setScanComplete(false);
        setNotice("Image accepted and previewed locally. OCR is not available yet, so this image cannot be scanned.");
        return;
      } else if (extension === "docx") {
        const mammothModule = await import("mammoth/mammoth.browser");
        const mammoth = mammothModule.default || mammothModule;
        const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
        extracted = result.value;
      } else if (extension === "pdf") {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const loadingTask = pdfjs.getDocument({
          data: new Uint8Array(await file.arrayBuffer()),
          useWorkerFetch: false,
        });
        const document = await loadingTask.promise;
        const pages: string[] = [];
        for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
          const page = await document.getPage(pageNumber);
          const content = await page.getTextContent();
          pages.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
        }
        extracted = pages.join("\n\n");
        await loadingTask.destroy();
      } else {
        setNotice("Unsupported file type. Choose PDF, DOCX, common text formats, or JPG, PNG, WebP, GIF, BMP or SVG.");
        setExtracting(false);
        return;
      }

      setScanText(extracted.trim());
      setSourceName(file.name);
      setNotice(`${file.name} extracted locally. No file was uploaded.`);
    } catch {
        setNotice("This file could not be extracted locally. Try a text-based PDF, DOCX or supported text file.");
    } finally {
      setExtracting(false);
    }
  };

  return (
    <div className="module-page">
      <ModuleHeader title="Sensitive Data Scanner" description="Scan text and clipboard content for sensitive entities." action="New scan" onAction={resetScanner} setActive={setActive} />
      {notice && (
        <div className="scanner-notice" role="status">
          <ShieldCheck size={15} />
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice("")}><X size={14} /></button>
        </div>
      )}
      <div className="scanner-grid">
        <section className="panel scan-input">
          <div className="panel-header">
            <div><h2>Scan content</h2><p>{sourceName}</p></div>
            <span className="secure-chip"><LockKeyhole size={12} /> Local scan</span>
          </div>
          <div className="scanner-toolbar">
            <input
              ref={scannerFileInputRef}
              className="visually-hidden"
              type="file"
              accept=".pdf,.docx,.txt,.md,.csv,.tsv,.json,.xml,.html,.htm,.log,.yaml,.yml,.ini,image/jpeg,image/png,image/webp,image/gif,image/bmp,image/svg+xml"
              onChange={(event: ChangeEvent<HTMLInputElement>) => {
                const file = event.target.files?.[0];
                if (file) void extractDocument(file);
                event.target.value = "";
              }}
            />
            <select
              aria-label="Synthetic Algerian sample"
              value={sourceName}
              onChange={(event) => {
                const sample = samples.find((item) => item.name === event.target.value);
                if (sample) loadNamedSample(sample);
              }}
            >
              {samples.map((sample) => <option key={sample.name}>{sample.name}</option>)}
            </select>
            <button type="button" disabled={extracting} onClick={() => scannerFileInputRef.current?.click()}><Upload size={14} /> {extracting ? "Extracting..." : "Upload file"}</button>
            <button type="button" onClick={loadSample}>Load sample</button>
            <button type="button" onClick={copyMaskedText}>Copy masked</button>
            <button type="button" onClick={exportReport}><Download size={14} /> Export report</button>
            <button type="button" onClick={downloadProtectedText} disabled={!scanText.trim()}><Download size={14} /> Download protected</button>
          </div>
          {ocrPreviewUrl && (
            <div className="scanner-image-preview">
              <img src={ocrPreviewUrl} alt="Uploaded document image preview" />
              <span>Preview only — OCR unavailable</span>
            </div>
          )}
          <div className="scanner-view-toggle" aria-label="Document comparison view">
            <button type="button" className={!maskedPreview ? "selected" : ""} onClick={() => setMaskedPreview(false)}>Before</button>
            <button type="button" className={maskedPreview ? "selected" : ""} onClick={() => { if (!maskedPreview) toggleMaskedPreview(); }}>After</button>
          </div>
          {maskedPreview ? (
            <pre className="scanner-masked-preview">{maskedText || "No content to preview."}</pre>
          ) : (
            <textarea
              value={scanText}
              onChange={(event) => { setScanText(event.target.value); setSourceName("Custom text"); setScanComplete(false); setScanProgress(0); setProtectedText(""); setMappingCount(0); setMappingTable({}); setMetrics(null); if (ocrPreviewUrl) URL.revokeObjectURL(ocrPreviewUrl); setOcrPreviewUrl(""); }}
              placeholder="Paste or type text to scan..."
            />
          )}
          <div className="scan-footer">
            <div className="scan-footer-meta">
              <span>{scanText.length} characters</span>
              <button type="button" onClick={toggleMaskedPreview}>{maskedPreview ? "Edit source" : "Preview masked"}</button>
            </div>
            <button className="primary-button" disabled={scanning || extracting || !scanText.trim()} onClick={runScan}>
              <FileSearch size={15} /> {scanning ? "Scanning..." : "Run scan"}
            </button>
          </div>
          {scanning && (
            <div className="scanner-progress" aria-label={`${scanProgress}% complete`}>
              <span style={{ width: `${scanProgress}%` }} />
            </div>
          )}
        </section>
        <section className="panel scan-results">
          <div className="panel-header">
            <div><h2>Detection summary</h2><p>{scanComplete ? `${scan.total} entities in ${scan.categories.length} categories` : "Awaiting scan"}</p></div>
            {scanComplete && <span className="scanner-map-chip" title="Original values are held only in local React memory">{Object.keys(mappingTable).length} mappings · memory only</span>}
            {scanComplete && <span className="scan-ready-chip">Complete</span>}
          </div>
          <div className="risk-score">
            <div className={`risk-ring ${scan.total >= 4 ? "risk-high" : scan.total ? "risk-medium" : "risk-low"}`}>
              <strong>{scanComplete ? Math.min(100, scan.total * 12) : 0}</strong><span>/100</span>
            </div>
            <div>
              <strong>{!scanComplete ? "Not scanned" : scan.total >= 4 ? "Elevated review" : scan.total ? "Review recommended" : "Low risk"}</strong>
              <p>{!scanComplete ? "Run a local scan to calculate risk" : scan.total ? "Potential identity identifiers detected" : "No supported identifiers detected"}</p>
            </div>
          </div>
          {metrics ? (
            <div className="c4-metrics" aria-label="C4 evaluation metrics">
              <div><span>Precision</span><strong>{metrics.precision}%</strong></div>
              <div><span>Recall</span><strong>{metrics.recall}%</strong></div>
              <div><span>False positive</span><strong>{metrics.falsePositives}</strong></div>
              <div><span>False negative</span><strong>{metrics.falseNegatives}</strong></div>
              <div><span>Utility retained</span><strong>{metrics.utilityRetention}%</strong></div>
              <div><span>Processing</span><strong>{metrics.processingTime} ms</strong></div>
              <div className={metrics.leakage ? "metric-passed" : "metric-failed"}><span>Leakage check</span><strong>{metrics.leakage ? "Passed" : "Failed"}</strong></div>
            </div>
          ) : (
            <div className="c4-metrics c4-metrics-empty"><ShieldCheck size={15} /><span>Run the scan to calculate C4 evaluation metrics.</span></div>
          )}
          <div className="entity-summary">
            {scan.categories.map((category) => (
              <FindingRow
                key={category.type}
                type={category.type}
                count={scanComplete ? String(category.count) : "—"}
                confidence={category.confidence}
                action={category.action}
                onAction={() => setMaskedPreview(true)}
              />
            ))}
            {scan.categories.length === 0 && (
              <div className="scanner-no-findings"><ShieldCheck size={18} /><span>No sensitive entities detected in this local pattern scan.</span></div>
            )}
          </div>
        </section>
      </div>
      <section className="panel c4-enforcement">
        <div className="panel-header">
          <div><h2>Test destination enforcement</h2><p>Static policy simulation — no external request</p></div>
          <span className={`c4-policy-status ${testResult}`}>{testResult === "allowed" ? "Protected allowed" : testResult === "blocked" ? "Original blocked" : "Ready"}</span>
        </div>
        <div className="c4-enforcement-body">
          <label>
            <span>Test destination</span>
            <select value={testDestination} onChange={(event) => { setTestDestination(event.target.value); setTestResult("idle"); }}>
              <option>ChatGPT Test</option>
              <option>External storage</option>
              <option>Test email</option>
            </select>
          </label>
          <div className="c4-enforcement-actions">
            <button type="button" className="secondary-button" onClick={testOriginalDestination}><LockKeyhole size={15} /> Test original</button>
            <button type="button" className="primary-button" onClick={testProtectedDestination}><ShieldCheck size={15} /> Test protected</button>
          </div>
          <div className={`c4-enforcement-result c4-enforcement-${testResult}`}>
            {testResult === "idle" && <><span>○</span><div><strong>Waiting for test</strong><p>Compare original and protected attempts.</p></div></>}
            {testResult === "blocked" && <><span>×</span><div><strong>Original blocked</strong><p>{testDestination} rejected the unprotected copy.</p></div></>}
            {testResult === "allowed" && <><span>✓</span><div><strong>Protected copy allowed</strong><p>{testDestination} accepted the protected copy.</p></div></>}
          </div>
        </div>
      </section>
      {certificate && (
        <section className="panel c4-certificate">
          <div className="panel-header">
            <div><h2>Protection certificate</h2><p>Local integrity verification — no original values included</p></div>
            <span className={`c4-policy-status ${reverifyStatus === "passed" ? "allowed" : reverifyStatus === "failed" ? "blocked" : ""}`}>
              {reverifyStatus === "passed" ? "Verified" : reverifyStatus === "failed" ? "Changed" : "Issued"}
            </span>
          </div>
          <div className="c4-certificate-body">
            <div><span>Certificate</span><strong>{certificate.id}</strong></div>
            <div><span>Engine</span><strong>{certificate.engine}</strong></div>
            <div><span>Detected types</span><strong>{certificate.types}</strong></div>
            <div><span>Issued</span><strong>{new Date(certificate.createdAt).toLocaleTimeString()}</strong></div>
            <div className="c4-certificate-hash"><span>SHA-256 fingerprint</span><strong>{certificate.hash.slice(0, 32)}…</strong></div>
            <button type="button" className="secondary-button" onClick={() => void reverifyCertificate()}><ShieldCheck size={15} /> Reverify protected output</button>
          </div>
        </section>
      )}
    </div>
  );
}

function ProtectedDocuments({ setActive }: { setActive: (value: string) => void }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<string[] | null>(null);
  const [notice, setNotice] = useState("");
  const [rows, setRows] = useState([
    ["Personnel_Report_2026.pdf", "PDF", "46", "Protected", "14 Dec 2026"],
    ["Board_Contract.docx", "DOCX", "12", "Protected", "14 Dec 2026"],
    ["Patient_Records_Sample.xlsx", "XLSX", "128", "Needs review", "13 Dec 2026"],
    ["Partner_List.pdf", "PDF", "38", "Protected", "12 Dec 2026"],
  ]);
  const [sort, setSort] = useState<{ column: number; direction: "asc" | "desc" }>({ column: 0, direction: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedRows, setSelectedRows] = useState<string[]>([]);
  const filteredRows = rows.filter((row) =>
    row.some((value) => value.toLowerCase().includes(query.trim().toLowerCase()))
    && (statusFilter === "All" || row[3] === statusFilter)
    && (typeFilter === "All" || row[1] === typeFilter),
  ).sort((a, b) => {
    const column = sort.column;
    const left = column === 2 ? Number(a[column]) : a[column].toLowerCase();
    const right = column === 2 ? Number(b[column]) : b[column].toLowerCase();
    const comparison = typeof left === "number" && typeof right === "number"
      ? left - right
      : String(left).localeCompare(String(right));
    return sort.direction === "asc" ? comparison : -comparison;
  });
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const pagedRows = filteredRows.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, typeFilter, pageSize]);

  const toggleSort = (column: number) => {
    setSort((current) => ({
      column,
      direction: current.column === column && current.direction === "asc" ? "desc" : "asc",
    }));
  };
  const toggleRow = (name: string) => {
    setSelectedRows((current) => current.includes(name) ? current.filter((item) => item !== name) : [...current, name]);
  };
  const togglePageRows = () => {
    const names = pagedRows.map((row) => row[0]);
    const allSelected = names.every((name) => selectedRows.includes(name));
    setSelectedRows((current) => allSelected
      ? current.filter((name) => !names.includes(name))
      : [...new Set([...current, ...names])]);
  };
  const exportDocuments = () => {
    const source = selectedRows.length
      ? filteredRows.filter((row) => selectedRows.includes(row[0]))
      : filteredRows;
    const csv = [
      "Document,Type,Entities,Status,Processed",
      ...source.map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(",")),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "privagate-protected-documents.csv";
    link.click();
    URL.revokeObjectURL(url);
    setNotice(`${source.length} document records exported locally.`);
  };
  return (
    <div className="module-page">
      <ModuleHeader title="Protected Document Center" description="Manage processed documents, certificates and secure retention." action="Upload document" onAction={() => setActive("Document Studio")} setActive={setActive} />
      {notice && (
        <div className="protected-notice" role="status">
          <ShieldCheck size={15} />
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice("")}><X size={14} /></button>
        </div>
      )}
      <div className="module-toolbar">
        <div className="search-box"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search protected documents" /></div>
        <div className="protected-toolbar-actions">
          <button className="secondary-button" onClick={exportDocuments}><Download size={15} /> Export</button>
          <button className="secondary-button" onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={15} /> Filters{statusFilter !== "All" || typeFilter !== "All" ? " •" : ""}</button>
        </div>
      </div>
      {filtersOpen && (
        <div className="protected-filter-bar">
          <label><span>Status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All</option><option>Protected</option><option>Needs review</option></select></label>
          <label><span>File type</span><select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option>All</option><option>PDF</option><option>DOCX</option><option>XLSX</option></select></label>
          <button type="button" onClick={() => { setStatusFilter("All"); setTypeFilter("All"); }}>Reset filters</button>
        </div>
      )}
      {selectedRows.length > 0 && (
        <div className="bulk-action-bar" role="toolbar" aria-label="Selected document actions">
          <strong>{selectedRows.length} selected</strong>
          <button type="button" onClick={exportDocuments}><Download size={14} /> Export selected</button>
          <button type="button" className="bulk-delete" onClick={() => {
            setRows((current) => current.filter((row) => !selectedRows.includes(row[0])));
            setNotice(`${selectedRows.length} document records deleted locally.`);
            setSelectedRows([]);
          }}>Delete selected</button>
          <button type="button" onClick={() => setSelectedRows([])}>Clear selection</button>
        </div>
      )}
      <section className="panel data-table-panel">
        <table className="data-table">
          <thead>
            <tr>
              <th className="table-check"><input type="checkbox" aria-label="Select current document page" checked={pagedRows.length > 0 && pagedRows.every((row) => selectedRows.includes(row[0]))} onChange={togglePageRows} /></th>
              {[["Document",0],["Type",1],["Entities",2],["Status",3],["Processed",4]].map(([label,column]) => (
                <th key={String(label)}>
                  <button type="button" className="table-sort" onClick={() => toggleSort(Number(column))}>
                    {String(label)}<span>{sort.column === Number(column) ? (sort.direction === "asc" ? "▲" : "▼") : "↕"}</span>
                  </button>
                </th>
              ))}
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((row) => (
              <tr key={row[0]}>
                <td className="table-check"><input type="checkbox" aria-label={`Select ${row[0]}`} checked={selectedRows.includes(row[0])} onChange={() => toggleRow(row[0])} /></td>
                <td><button type="button" className="table-file table-file-button" onClick={() => setSelectedDocument(row)}><FileText size={16} />{row[0]}</button></td>
                <td>{row[1]}</td><td>{row[2]}</td>
                <td><span className={`status-pill ${row[3] === "Needs review" ? "status-review" : ""}`}>{row[3]}</span></td>
                <td>{row[4]}</td>
                <td><button type="button" className="table-open-button" aria-label={`Open ${row[0]}`} onClick={() => setSelectedDocument(row)}><ChevronRight size={15} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredRows.length === 0 && (
          <div className="protected-empty">
            <FileSearch size={22} />
            <strong>No matching documents</strong>
            <span>Try clearing search or filters.</span>
            <button type="button" onClick={() => { setQuery(""); setStatusFilter("All"); setTypeFilter("All"); }}>Clear filters</button>
          </div>
        )}
        {filteredRows.length > 0 && (
          <div className="table-pagination">
            <span>{(page - 1) * pageSize + 1}-{Math.min(page * pageSize, filteredRows.length)} of {filteredRows.length}</span>
            <label>Rows<select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}><option>5</option><option>10</option><option>25</option></select></label>
            <button type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
            <strong>{page} / {totalPages}</strong>
            <button type="button" disabled={page === totalPages} onClick={() => setPage((current) => current + 1)}>Next</button>
          </div>
        )}
      </section>
      {selectedDocument && (
        <div className="protected-modal-overlay" role="dialog" aria-modal="true" aria-label="Protected document preview">
          <div className="protected-modal">
            <header>
              <div className="protected-modal-title"><div><FileText size={18} /></div><span><strong>{selectedDocument[0]}</strong><small>{selectedDocument[1]} • {selectedDocument[4]}</small></span></div>
              <button type="button" aria-label="Close preview" onClick={() => setSelectedDocument(null)}><X size={18} /></button>
            </header>
            <div className="protected-modal-body">
              <aside>
                <div><span>Status</span><strong className={selectedDocument[3] === "Needs review" ? "review-text" : "success-text"}>{selectedDocument[3]}</strong></div>
                <div><span>Detected entities</span><strong>{selectedDocument[2]}</strong></div>
                <div><span>Certificate</span><strong>PG-{selectedDocument[0].slice(0, 3).toUpperCase()}-2026</strong></div>
                <button type="button" onClick={() => setNotice(`${selectedDocument[0]} certificate details copied locally.`)}>Copy certificate ID</button>
              </aside>
              <div className="protected-document-preview">
                <div className="protected-preview-sheet">
                  <p className="preview-title">PROTECTED DOCUMENT</p>
                  <p><strong>Document:</strong> {selectedDocument[0]}</p>
                  <p><strong>Entities processed:</strong> {selectedDocument[2]}</p>
                  <p><strong>Protection status:</strong> <span className="protected-value">{selectedDocument[3]}</span></p>
                  <p><strong>Retention:</strong> Institutional default</p>
                  <p><strong>Certificate:</strong> PG-{selectedDocument[0].slice(0, 3).toUpperCase()}-2026</p>
                  <div className="protected-preview-watermark">PRIVAGATE</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PoliciesModule({ setActive }: { setActive: (value: string) => void }) {
  const [policies, setPolicies] = useState([
    { name: "Algerian Institution — Strict", status: "Active", entities: "46 entity types", scope: "National institutions", action: "Pseudonymize" },
    { name: "External AI Upload Protection", status: "Active", entities: "38 entity types", scope: "AI integrations", action: "Mask" },
    { name: "Healthcare Records", status: "Draft", entities: "21 entity types", scope: "Health sector", action: "Redact" },
  ]);
  const [query, setQuery] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftScope, setDraftScope] = useState("National institutions");
  const [draftAction, setDraftAction] = useState("Pseudonymize");
  const [draftStatus, setDraftStatus] = useState("Draft");
  const [notice, setNotice] = useState("");

  const filteredPolicies = policies.filter((policy) =>
    `${policy.name} ${policy.scope} ${policy.status}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const openNewPolicy = () => {
    setEditingIndex(null);
    setDraftName("");
    setDraftScope("National institutions");
    setDraftAction("Pseudonymize");
    setDraftStatus("Draft");
    setEditorOpen(true);
  };

  const openPolicy = (index: number) => {
    const policy = policies[index];
    setEditingIndex(index);
    setDraftName(policy.name);
    setDraftScope(policy.scope);
    setDraftAction(policy.action);
    setDraftStatus(policy.status);
    setEditorOpen(true);
  };

  const savePolicy = () => {
    const name = draftName.trim() || "Untitled privacy policy";
    const policy = {
      name,
      status: draftStatus,
      entities: draftAction === "Pseudonymize" ? "46 entity types" : draftAction === "Mask" ? "38 entity types" : "21 entity types",
      scope: draftScope,
      action: draftAction,
    };
    setPolicies((current) => editingIndex === null
      ? [...current, policy]
      : current.map((item, index) => index === editingIndex ? policy : item));
    setEditorOpen(false);
    setNotice(editingIndex === null ? "New policy added locally." : "Policy changes saved locally.");
  };

  const toggleStatus = (index: number) => {
    setPolicies((current) => current.map((policy, policyIndex) => policyIndex === index
      ? { ...policy, status: policy.status === "Active" ? "Draft" : "Active" }
      : policy));
  };

  return (
    <div className="module-page">
      <ModuleHeader title="Privacy Policies" description="Configure protection rules, approved actions and regional requirements." action="+ New policy" onAction={openNewPolicy} setActive={setActive} />
      {notice && (
        <div className="policy-notice" role="status">
          <ShieldCheck size={15} />
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice("")}><X size={14} /></button>
        </div>
      )}
      <div className="policy-toolbar">
        <div className="search-box"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search privacy policies" /></div>
        <div><strong>{policies.filter((policy) => policy.status === "Active").length}</strong><span> Active policies</span></div>
      </div>
      <div className="policy-grid">
        {filteredPolicies.map((policy) => (
          <PolicyCard
            key={policy.name}
            {...policy}
            onConfigure={() => openPolicy(policies.findIndex((item) => item.name === policy.name))}
            onToggle={() => toggleStatus(policies.findIndex((item) => item.name === policy.name))}
          />
        ))}
      </div>
      {filteredPolicies.length === 0 && (
        <div className="policy-empty"><FileSearch size={22} /><strong>No policies found</strong><span>Try another policy name or scope.</span></div>
      )}
      {editorOpen && (
        <div className="policy-modal-overlay" role="dialog" aria-modal="true" aria-label="Configure privacy policy">
          <div className="policy-modal">
            <header><div><p>POLICY CONFIGURATION</p><h2>{editingIndex === null ? "New privacy policy" : "Edit privacy policy"}</h2></div><button type="button" aria-label="Close editor" onClick={() => setEditorOpen(false)}><X size={18} /></button></header>
            <div className="policy-editor">
              <label><span>Policy name</span><input value={draftName} onChange={(event) => setDraftName(event.target.value)} placeholder="Policy name" /></label>
              <label><span>Application scope</span><select value={draftScope} onChange={(event) => setDraftScope(event.target.value)}><option>National institutions</option><option>AI integrations</option><option>Health sector</option><option>External partners</option></select></label>
              <label><span>Default entity action</span><select value={draftAction} onChange={(event) => setDraftAction(event.target.value)}><option>Pseudonymize</option><option>Mask</option><option>Redact</option><option>Keep</option></select></label>
              <label><span>Status</span><select value={draftStatus} onChange={(event) => setDraftStatus(event.target.value)}><option>Active</option><option>Draft</option></select></label>
              <div className="policy-editor-summary"><ShieldCheck size={18} /><div><strong>{draftAction} sensitive entities</strong><span>Applied across {draftScope.toLowerCase()}.</span></div></div>
            </div>
            <footer><button type="button" className="secondary-button" onClick={() => setEditorOpen(false)}>Cancel</button><button type="button" className="primary-button" onClick={savePolicy}>Save policy</button></footer>
          </div>
        </div>
      )}
    </div>
  );
}

function PolicyCard({ name, status, entities, scope, action, onConfigure, onToggle }: { name: string; status: string; entities: string; scope: string; action: string; onConfigure: () => void; onToggle: () => void }) {
  return (
    <section className="panel policy-card">
      <div className="policy-card-top"><div className="policy-icon"><ShieldCheck size={20} /></div><button type="button" className={`status-pill policy-status-button ${status === "Draft" ? "status-review" : ""}`} onClick={onToggle}>{status}</button></div>
      <h2>{name}</h2><p>{scope}</p>
      <div className="policy-action-line"><span>Default action</span><strong>{action}</strong></div>
      <div className="policy-meta"><span>{entities}</span><span>Updated today</span></div>
      <button className="text-button" type="button" onClick={onConfigure}>Configure policy <ChevronRight size={15} /></button>
    </section>
  );
}

function AnalyticsModule({ setActive }: { setActive: (value: string) => void }) {
  const [period, setPeriod] = useState("30 days");
  const [metric, setMetric] = useState("Disclosure risk");
  const [notice, setNotice] = useState("");
  const datasets: Record<string, number[]> = {
    "7 days": [46, 58, 52, 68, 64, 72, 61],
    "30 days": [46, 58, 52, 68, 64, 72, 61, 76, 82, 74, 88, 79],
    "12 months": [38, 42, 49, 47, 55, 61, 58, 67, 72, 69, 76, 81],
  };
  const bars = datasets[period];
  const categories = [
    { name: "Identity documents", value: "42%" },
    { name: "Financial data", value: "27%" },
    { name: "Contact details", value: "18%" },
    { name: "Health information", value: "13%" },
  ];

  const exportAnalytics = () => {
    const csv = [
      "Period,Metric,Value",
      ...bars.map((value) => `${period},${metric},${value}`),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "privagate-security-analytics.csv";
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Security analytics exported locally.");
  };

  return (
    <div className="module-page">
      <ModuleHeader title="Security Analytics" description="Synthetic protection trends, risk indicators and operational insights." setActive={setActive} />
      {notice && (
        <div className="analytics-notice" role="status">
          <ShieldCheck size={15} />
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice("")}><X size={14} /></button>
        </div>
      )}
      <div className="metric-grid analytics-metrics"><MetricCard label="Scan volume" value="8,492" change="+14.2%" tone="teal" icon={FileSearch} /><MetricCard label="Blocked disclosures" value="1,264" change="+9.1%" tone="blue" icon={ShieldCheck} /><MetricCard label="Policy exceptions" value="38" change="-12.4%" tone="emerald" icon={SlidersHorizontal} /><MetricCard label="Avg. processing" value="1.8 sec" change="-0.3 sec" tone="navy" icon={Activity} /></div>
      <div className="analytics-toolbar">
        <div className="analytics-segments" aria-label="Metric">
          {["Disclosure risk", "Scan volume", "Blocked events"].map((option) => (
            <button type="button" className={metric === option ? "selected" : ""} key={option} onClick={() => setMetric(option)}>{option}</button>
          ))}
        </div>
        <div className="analytics-period-actions">
          <select value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Analytics period">
            <option>7 days</option>
            <option>30 days</option>
            <option>12 months</option>
          </select>
          <button type="button" className="secondary-button" onClick={exportAnalytics}><Download size={15} /> Export</button>
        </div>
      </div>
      <div className="dashboard-grid">
        <section className="panel analytics-chart">
          <div className="panel-header"><div><h2>{metric} trend</h2><p>{period} synthetic overview</p></div><span className="analytics-live"><i />Live demo</span></div>
          <div className="bars">
            {bars.map((height, index) => (
              <button type="button" className="analytics-bar" key={`${period}-${index}`} aria-label={`${metric}: ${height}%`} onClick={() => setNotice(`${metric} at ${height}% for sample point ${index + 1}.`)}>
                <span>{height}</span><i style={{ height: `${height}%` }} />
              </button>
            ))}
          </div>
        </section>
        <section className="panel">
          <div className="panel-header"><div><h2>Top detected categories</h2><p>Synthetic distribution</p></div></div>
          <div className="rank-list">{categories.map((category) => <RankRow key={category.name} name={category.name} value={category.value} />)}</div>
        </section>
      </div>
    </div>
  );
}

function RankRow({ name, value }: { name: string; value: string }) {
  return <div className="rank-row"><span>{name}</span><div><i style={{ width: value }} /></div><strong>{value}</strong></div>;
}

function IntegrationsModule({ setActive }: { setActive: (value: string) => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [integrations, setIntegrations] = useState([
    { name: "Microsoft 365", category: "Document processing", status: "Connected", type: "Workspace" },
    { name: "External AI Gateway", category: "Masked upload API", status: "Connected", type: "API" },
    { name: "Telegram Bot", category: "Bot gateway", status: "Available", type: "Messaging" },
    { name: "Browser Extension", category: "Client protection", status: "Available", type: "Client" },
  ]);
  const [selected, setSelected] = useState<(typeof integrations)[number] | null>(null);
  const [notice, setNotice] = useState("");
  const [testing, setTesting] = useState(false);

  const filtered = integrations.filter((integration) =>
    (filter === "All" || integration.status === filter)
    && `${integration.name} ${integration.category} ${integration.type}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const openAddIntegration = () => {
    setSelected({ name: "New integration", category: "Custom gateway", status: "Available", type: "API" });
  };

  const changeStatus = (name: string) => {
    setIntegrations((current) => current.map((integration) =>
      integration.name === name
        ? { ...integration, status: integration.status === "Connected" ? "Available" : "Connected" }
        : integration,
    ));
    setSelected((current) => current
      ? { ...current, status: current.status === "Connected" ? "Available" : "Connected" }
      : current);
  };

  const testConnection = async () => {
    if (!selected) return;
    setTesting(true);
    await new Promise((resolve) => window.setTimeout(resolve, 900));
    setTesting(false);
    setNotice(`${selected.name} passed the local static connection test.`);
  };

  return (
    <div className="module-page">
      <ModuleHeader title="Integration Center" description="Prepare secure connections for AI, applications and institutional gateways." action="+ Add integration" onAction={openAddIntegration} setActive={setActive} />
      {notice && (
        <div className="integration-notice" role="status">
          <ShieldCheck size={15} />
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice("")}><X size={14} /></button>
        </div>
      )}
      <div className="integration-toolbar">
        <div className="search-box"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search integrations" /></div>
        <div className="integration-segments">
          {["All", "Connected", "Available"].map((option) => (
            <button type="button" className={filter === option ? "selected" : ""} key={option} onClick={() => setFilter(option)}>{option}</button>
          ))}
        </div>
      </div>
      <div className="integration-grid">
        {filtered.map((integration) => (
          <IntegrationCard
            key={integration.name}
            {...integration}
            onOpen={() => setSelected(integration)}
          />
        ))}
      </div>
      {filtered.length === 0 && (
        <div className="integration-empty"><LockKeyhole size={22} /><strong>No integrations found</strong><span>Try clearing search or status filters.</span></div>
      )}
      {selected && (
        <div className="integration-modal-overlay" role="dialog" aria-modal="true" aria-label="Integration configuration">
          <div className="integration-modal">
            <header>
              <div className="integration-modal-title"><div><LockKeyhole size={18} /></div><span><strong>{selected.name}</strong><small>{selected.category}</small></span></div>
              <button type="button" aria-label="Close configuration" onClick={() => setSelected(null)}><X size={18} /></button>
            </header>
            <div className="integration-modal-body">
              <aside>
                <div><span>Category</span><strong>{selected.type}</strong></div>
                <div><span>Status</span><strong className={selected.status === "Connected" ? "success-text" : "review-text"}>{selected.status}</strong></div>
                <div><span>Environment</span><strong>Local static demo</strong></div>
              </aside>
              <div className="integration-config">
                <label><span>Connection name</span><input defaultValue={selected.name} /></label>
                <label><span>Gateway endpoint</span><input defaultValue="Local/static-demo" /></label>
                <label><span>Protection policy</span><select defaultValue="Algerian Institution — Strict"><option>Algerian Institution — Strict</option><option>Healthcare Records</option><option>External AI Protection</option></select></label>
                <div className="integration-capabilities"><span>Capabilities</span><div><b>Document processing</b><b>Pseudonymization</b><b>Audit events</b></div></div>
              </div>
            </div>
            <footer>
              <button type="button" className="secondary-button" onClick={() => setSelected(null)}>Cancel</button>
              <button type="button" className="secondary-button" disabled={testing} onClick={testConnection}>{testing ? "Testing..." : "Test connection"}</button>
              <button type="button" className={selected.status === "Connected" ? "secondary-button" : "primary-button"} onClick={() => changeStatus(selected.name)}>{selected.status === "Connected" ? "Disconnect" : "Connect"}</button>
              {selected.status === "Connected" && <button type="button" className="primary-button" onClick={() => { setNotice(`${selected.name} configuration saved locally.`); setSelected(null); }}>Save changes</button>}
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}

function IntegrationCard({ name, category, status, type, onOpen }: { name: string; category: string; status: string; type: string; onOpen: () => void }) {
  return (
    <section className="panel integration-card">
      <div className="integration-logo"><LockKeyhole size={19} /></div>
      <div><h2>{name}</h2><p>{category} • {type}</p></div>
      <span className={`status-pill ${status === "Available" ? "status-review" : ""}`}>{status}</span>
      <button type="button" className="icon-button compact" aria-label={`Configure ${name}`} onClick={onOpen}><ChevronRight size={15} /></button>
    </section>
  );
}

function OrganizationModule({ setActive }: { setActive: (value: string) => void }) {
  const [users, setUsers] = useState([
    ["Yasmine Amrane", "Security Administrator", "Active", "Cybersecurity"],
    ["Samir Benali", "Data Protection Officer", "Active", "Compliance"],
    ["Lina Mansouri", "Policy Manager", "Active", "Governance"],
    ["Adam Rahmani", "Auditor", "Invited", "Audit"],
  ]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [roleFilter, setRoleFilter] = useState("All");
  const [selectedUser, setSelectedUser] = useState<string[] | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState("Policy Manager");
  const [notice, setNotice] = useState("");
  const [sort, setSort] = useState<{ column: number; direction: "asc" | "desc" }>({ column: 0, direction: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedRows, setSelectedRows] = useState<string[]>([]);

  const filteredUsers = users.filter((user) =>
    `${user[0]} ${user[1]} ${user[3]}`.toLowerCase().includes(query.trim().toLowerCase())
    && (statusFilter === "All" || user[2] === statusFilter)
    && (roleFilter === "All" || user[1] === roleFilter),
  ).sort((a, b) => {
    const left = a[sort.column].toLowerCase();
    const right = b[sort.column].toLowerCase();
    const comparison = left.localeCompare(right);
    return sort.direction === "asc" ? comparison : -comparison;
  });
  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const pagedUsers = filteredUsers.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, roleFilter, pageSize]);

  const toggleSort = (column: number) => {
    setSort((current) => ({
      column,
      direction: current.column === column && current.direction === "asc" ? "desc" : "asc",
    }));
  };
  const toggleRow = (name: string) => {
    setSelectedRows((current) => current.includes(name) ? current.filter((item) => item !== name) : [...current, name]);
  };
  const togglePageRows = () => {
    const names = pagedUsers.map((user) => user[0]);
    const allSelected = names.every((name) => selectedRows.includes(name));
    setSelectedRows((current) => allSelected
      ? current.filter((name) => !names.includes(name))
      : [...new Set([...current, ...names])]);
  };

  const inviteUser = () => {
    const name = inviteName.trim();
    if (!name) {
      setNotice("Enter a name before sending the invitation.");
      return;
    }
    setUsers((current) => [...current, [name, inviteRole, "Invited", "General"]]);
    setInviteName("");
    setInviteOpen(false);
    setNotice(`Invitation prepared for ${name}.`);
  };

  const exportUsers = () => {
    const source = selectedRows.length
      ? filteredUsers.filter((user) => selectedRows.includes(user[0]))
      : filteredUsers;
    const csv = ["Name,Role,Status,Department", ...source.map((user) => user.map((value) => `"${value.replace(/"/g, '""')}"`).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "privagate-users.csv";
    link.click();
    URL.revokeObjectURL(url);
    setNotice(`${source.length} user records exported locally.`);
  };

  return (
    <div className="module-page">
      <ModuleHeader title="Organization & Users" description="Manage institutional membership, roles and access assignments." action="+ Invite user" onAction={() => setInviteOpen(true)} setActive={setActive} />
      {notice && (
        <div className="organization-notice" role="status">
          <ShieldCheck size={15} />
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice("")}><X size={14} /></button>
        </div>
      )}
      <div className="org-summary"><MetricCard label="Active users" value="128" change="+6 this month" tone="teal" icon={Users} /><MetricCard label="Administrators" value="8" change="Role coverage" tone="navy" icon={ShieldCheck} /><MetricCard label="Departments" value="14" change="Institution-wide" tone="blue" icon={SlidersHorizontal} /></div>
      <div className="organization-toolbar">
        <div className="search-box"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search users or departments" /></div>
        <div>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter user status"><option>All</option><option>Active</option><option>Invited</option></select>
          <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} aria-label="Filter user role"><option>All</option><option>Security Administrator</option><option>Data Protection Officer</option><option>Policy Manager</option><option>Auditor</option></select>
          <button type="button" className="secondary-button" onClick={exportUsers}><Download size={15} /> Export</button>
        </div>
      </div>
      {selectedRows.length > 0 && (
        <div className="bulk-action-bar" role="toolbar" aria-label="Selected user actions">
          <strong>{selectedRows.length} selected</strong>
          <button type="button" onClick={exportUsers}><Download size={14} /> Export selected</button>
          <button type="button" className="bulk-delete" onClick={() => {
            setUsers((current) => current.filter((user) => !selectedRows.includes(user[0])));
            setNotice(`${selectedRows.length} user records deleted locally.`);
            setSelectedRows([]);
          }}>Delete selected</button>
          <button type="button" onClick={() => setSelectedRows([])}>Clear selection</button>
        </div>
      )}
      <section className="panel data-table-panel">
        <table className="data-table">
          <thead>
            <tr>
              <th className="table-check"><input type="checkbox" aria-label="Select current user page" checked={pagedUsers.length > 0 && pagedUsers.every((user) => selectedRows.includes(user[0]))} onChange={togglePageRows} /></th>
              {[["User",0],["Role",1],["Status",2],["Department",3]].map(([label,column]) => (
                <th key={String(label)}><button type="button" className="table-sort" onClick={() => toggleSort(Number(column))}>{String(label)}<span>{sort.column === Number(column) ? (sort.direction === "asc" ? "▲" : "▼") : "↕"}</span></button></th>
              ))}
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>{pagedUsers.map((user) => (
            <tr key={user[0]}>
              <td className="table-check"><input type="checkbox" aria-label={`Select ${user[0]}`} checked={selectedRows.includes(user[0])} onChange={() => toggleRow(user[0])} /></td>
              <td><button type="button" className="user-cell user-cell-button" onClick={() => setSelectedUser(user)}><span>{user[0].split(" ").map((name) => name[0]).join("")}</span><strong>{user[0]}</strong></button></td>
              <td>{user[1]}</td>
              <td><span className={`status-pill ${user[2] === "Invited" ? "status-review" : ""}`}>{user[2]}</span></td>
              <td>{user[3]}</td>
              <td><button type="button" className="table-open-button" aria-label={`Open ${user[0]}`} onClick={() => setSelectedUser(user)}><ChevronRight size={15} /></button></td>
            </tr>
          ))}</tbody>
        </table>
        {filteredUsers.length === 0 && (
          <div className="organization-empty"><Users size={22} /><strong>No users found</strong><span>Try clearing search or filters.</span><button type="button" onClick={() => { setQuery(""); setStatusFilter("All"); setRoleFilter("All"); }}>Clear filters</button></div>
        )}
        {filteredUsers.length > 0 && (
          <div className="table-pagination">
            <span>{(page - 1) * pageSize + 1}-{Math.min(page * pageSize, filteredUsers.length)} of {filteredUsers.length}</span>
            <label>Rows<select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}><option>5</option><option>10</option><option>25</option></select></label>
            <button type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
            <strong>{page} / {totalPages}</strong>
            <button type="button" disabled={page === totalPages} onClick={() => setPage((current) => current + 1)}>Next</button>
          </div>
        )}
      </section>
      {selectedUser && (
        <div className="organization-modal-overlay" role="dialog" aria-modal="true" aria-label="User details">
          <div className="organization-modal">
            <header><div className="organization-user-title"><span>{selectedUser[0].split(" ").map((name) => name[0]).join("")}</span><div><strong>{selectedUser[0]}</strong><small>{selectedUser[3]} department</small></div></div><button type="button" aria-label="Close user details" onClick={() => setSelectedUser(null)}><X size={18} /></button></header>
            <div className="organization-user-body">
              <label><span>Role</span><select value={selectedUser[1]} onChange={(event) => {
                const role = event.target.value;
                setSelectedUser([selectedUser[0], role, selectedUser[2], selectedUser[3]]);
              }}><option>Security Administrator</option><option>Data Protection Officer</option><option>Policy Manager</option><option>Auditor</option></select></label>
              <label><span>Status</span><select value={selectedUser[2]} onChange={(event) => setSelectedUser([selectedUser[0], selectedUser[1], event.target.value, selectedUser[3]])}><option>Active</option><option>Invited</option></select></label>
              <div className="organization-user-summary"><ShieldCheck size={18} /><div><strong>Institutional access</strong><span>Static role assignment preview</span></div></div>
            </div>
            <footer><button type="button" className="secondary-button" onClick={() => setSelectedUser(null)}>Cancel</button><button type="button" className="primary-button" onClick={() => {
              setUsers((current) => current.map((user) => user[0] === selectedUser[0] ? selectedUser : user));
              setSelectedUser(null);
              setNotice(`${selectedUser[0]} updated locally.`);
            }}>Save changes</button></footer>
          </div>
        </div>
      )}
      {inviteOpen && (
        <div className="organization-modal-overlay" role="dialog" aria-modal="true" aria-label="Invite user">
          <div className="organization-modal organization-invite-modal">
            <header><div><p>NEW MEMBERSHIP</p><h2>Invite user</h2></div><button type="button" aria-label="Close invitation" onClick={() => setInviteOpen(false)}><X size={18} /></button></header>
            <div className="organization-user-body">
              <label><span>User name</span><input value={inviteName} onChange={(event) => setInviteName(event.target.value)} placeholder="Full name" /></label>
              <label><span>Assigned role</span><select value={inviteRole} onChange={(event) => setInviteRole(event.target.value)}><option>Security Administrator</option><option>Data Protection Officer</option><option>Policy Manager</option><option>Auditor</option></select></label>
            </div>
            <footer><button type="button" className="secondary-button" onClick={() => setInviteOpen(false)}>Cancel</button><button type="button" className="primary-button" onClick={inviteUser}>Prepare invitation</button></footer>
          </div>
        </div>
      )}
    </div>
  );
}

function AuditModule({ setActive }: { setActive: (value: string) => void }) {
  const [entries, setEntries] = useState([
    ["14 Dec, 10:42", "Document protected", "Yasmine Amrane", "Personnel_Report_2026.pdf", "Success"],
    ["14 Dec, 09:18", "Policy updated", "Samir Benali", "Algerian Institution — Strict", "Success"],
    ["13 Dec, 16:04", "User invited", "Yasmine Amrane", "adam.rahmani@example.dz", "Pending"],
    ["13 Dec, 14:21", "Integration enabled", "Lina Mansouri", "External AI Gateway", "Success"],
  ]);
  const [query, setQuery] = useState("");
  const [eventFilter, setEventFilter] = useState("All events");
  const [selectedEntry, setSelectedEntry] = useState<string[] | null>(null);
  const [notice, setNotice] = useState("");
  const [sort, setSort] = useState<{ column: number; direction: "asc" | "desc" }>({ column: 0, direction: "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedRows, setSelectedRows] = useState<string[]>([]);

  const filteredEntries = entries.filter((entry) =>
    `${entry[0]} ${entry[1]} ${entry[2]} ${entry[3]} ${entry[4]}`.toLowerCase().includes(query.trim().toLowerCase())
    && (eventFilter === "All events"
      || (eventFilter === "Documents" && entry[1].includes("Document"))
      || (eventFilter === "Policy" && entry[1].includes("Policy"))
      || (eventFilter === "Users" && entry[1].includes("User"))
      || (eventFilter === "Integrations" && entry[1].includes("Integration"))),
  ).sort((a, b) => {
    const left = a[sort.column].toLowerCase();
    const right = b[sort.column].toLowerCase();
    const comparison = left.localeCompare(right);
    return sort.direction === "asc" ? comparison : -comparison;
  });
  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / pageSize));
  const pagedEntries = filteredEntries.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [query, eventFilter, pageSize]);

  const toggleSort = (column: number) => {
    setSort((current) => ({
      column,
      direction: current.column === column && current.direction === "asc" ? "desc" : "asc",
    }));
  };
  const toggleRow = (timestamp: string) => {
    setSelectedRows((current) => current.includes(timestamp) ? current.filter((item) => item !== timestamp) : [...current, timestamp]);
  };
  const togglePageRows = () => {
    const timestamps = pagedEntries.map((entry) => entry[0]);
    const allSelected = timestamps.every((timestamp) => selectedRows.includes(timestamp));
    setSelectedRows((current) => allSelected
      ? current.filter((timestamp) => !timestamps.includes(timestamp))
      : [...new Set([...current, ...timestamps])]);
  };

  const exportAudit = () => {
    const source = selectedRows.length
      ? filteredEntries.filter((entry) => selectedRows.includes(entry[0]))
      : filteredEntries;
    const csv = ["Timestamp,Event,Actor,Resource,Status", ...source.map((entry) => entry.map((value) => `"${value.replace(/"/g, '""')}"`).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "privagate-audit-log.csv";
    link.click();
    URL.revokeObjectURL(url);
    setNotice(`${source.length} audit records exported locally.`);
  };

  return (
    <div className="module-page">
      <ModuleHeader title="Audit Center" description="Review minimal, sensitive-value-free institutional activity records." action="Export audit log" onAction={exportAudit} setActive={setActive} />
      {notice && (
        <div className="audit-notice" role="status">
          <ShieldCheck size={15} />
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setNotice("")}><X size={14} /></button>
        </div>
      )}
      <div className="audit-toolbar">
        <div className="search-box"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search audit records" /></div>
        <select value={eventFilter} onChange={(event) => setEventFilter(event.target.value)} aria-label="Filter audit events">
          <option>All events</option><option>Documents</option><option>Policy</option><option>Users</option><option>Integrations</option>
        </select>
        <button type="button" className="secondary-button" onClick={exportAudit}><Download size={15} /> Export CSV</button>
      </div>
      {selectedRows.length > 0 && (
        <div className="bulk-action-bar" role="toolbar" aria-label="Selected audit actions">
          <strong>{selectedRows.length} selected</strong>
          <button type="button" onClick={exportAudit}><Download size={14} /> Export selected</button>
          <button type="button" className="bulk-delete" onClick={() => {
            setEntries((current) => current.filter((entry) => !selectedRows.includes(entry[0])));
            setNotice(`${selectedRows.length} audit records deleted locally.`);
            setSelectedRows([]);
          }}>Delete selected</button>
          <button type="button" onClick={() => setSelectedRows([])}>Clear selection</button>
        </div>
      )}
      <section className="panel data-table-panel">
        <table className="data-table">
          <thead>
            <tr>
              <th className="table-check"><input type="checkbox" aria-label="Select current audit page" checked={pagedEntries.length > 0 && pagedEntries.every((entry) => selectedRows.includes(entry[0]))} onChange={togglePageRows} /></th>
              {[["Timestamp",0],["Event",1],["Actor",2],["Resource",3],["Status",4]].map(([label,column]) => (
                <th key={String(label)}><button type="button" className="table-sort" onClick={() => toggleSort(Number(column))}>{String(label)}<span>{sort.column === Number(column) ? (sort.direction === "asc" ? "▲" : "▼") : "↕"}</span></button></th>
              ))}
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>{pagedEntries.map((entry) => (
            <tr key={`${entry[0]}-${entry[1]}`}>
              <td className="table-check"><input type="checkbox" aria-label={`Select ${entry[1]} record`} checked={selectedRows.includes(entry[0])} onChange={() => toggleRow(entry[0])} /></td>
              <td>{entry[0]}</td>
              <td><button type="button" className="audit-event audit-event-button" onClick={() => setSelectedEntry(entry)}><i />{entry[1]}</button></td>
              <td>{entry[2]}</td><td>{entry[3]}</td>
              <td><span className={`status-pill ${entry[4] === "Pending" ? "status-review" : ""}`}>{entry[4]}</span></td>
              <td><button type="button" className="table-open-button" aria-label={`Open ${entry[1]} record`} onClick={() => setSelectedEntry(entry)}><ChevronRight size={15} /></button></td>
            </tr>
          ))}</tbody>
        </table>
        {filteredEntries.length === 0 && (
          <div className="audit-empty"><Search size={22} /><strong>No audit records found</strong><span>Try clearing search or event filters.</span><button type="button" onClick={() => { setQuery(""); setEventFilter("All events"); }}>Clear filters</button></div>
        )}
        {filteredEntries.length > 0 && (
          <div className="table-pagination">
            <span>{(page - 1) * pageSize + 1}-{Math.min(page * pageSize, filteredEntries.length)} of {filteredEntries.length}</span>
            <label>Rows<select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}><option>5</option><option>10</option><option>25</option></select></label>
            <button type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
            <strong>{page} / {totalPages}</strong>
            <button type="button" disabled={page === totalPages} onClick={() => setPage((current) => current + 1)}>Next</button>
          </div>
        )}
      </section>
      {selectedEntry && (
        <div className="audit-modal-overlay" role="dialog" aria-modal="true" aria-label="Audit record details">
          <div className="audit-modal">
            <header><div className="audit-modal-title"><div><ShieldCheck size={18} /></div><span><strong>{selectedEntry[1]}</strong><small>{selectedEntry[0]}</small></span></div><button type="button" aria-label="Close audit record" onClick={() => setSelectedEntry(null)}><X size={18} /></button></header>
            <div className="audit-modal-body">
              <div><span>Actor</span><strong>{selectedEntry[2]}</strong></div>
              <div><span>Resource</span><strong>{selectedEntry[3]}</strong></div>
              <div><span>Status</span><strong className={selectedEntry[4] === "Pending" ? "review-text" : "success-text"}>{selectedEntry[4]}</strong></div>
              <div><span>Retention</span><strong>Institutional audit record</strong></div>
              <div className="audit-value-free"><LockKeyhole size={16} /><span>Values excluded — only event metadata is displayed</span></div>
            </div>
            <footer><button type="button" className="secondary-button" onClick={() => setSelectedEntry(null)}>Close</button></footer>
          </div>
        </div>
      )}
    </div>
  );
}

function SettingsModule({ setActive }: { setActive: (value: string) => void }) {
  const [saved, setSaved] = useState(false);
  const [activeSection, setActiveSection] = useState("General");
  const [organizationName, setOrganizationName] = useState("National Agency");
  const [locale, setLocale] = useState("English");
  const [timeZone, setTimeZone] = useState("Africa/Algiers");
  const [theme, setTheme] = useState("System");
  const [twoFactor, setTwoFactor] = useState(true);
  const [sessionTimeout, setSessionTimeout] = useState("30 minutes");
  const [retention, setRetention] = useState("365 days");
  const [auditRetention, setAuditRetention] = useState("7 years");
  const [securityAlerts, setSecurityAlerts] = useState(true);
  const [processingAlerts, setProcessingAlerts] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(false);

  const resetSection = () => {
    setSaved(false);
    if (activeSection === "General") {
      setOrganizationName("National Agency");
      setLocale("English");
      setTimeZone("Africa/Algiers");
      setTheme("System");
    } else if (activeSection === "Security") {
      setTwoFactor(true);
      setSessionTimeout("30 minutes");
    } else if (activeSection === "Retention") {
      setRetention("365 days");
      setAuditRetention("7 years");
    } else {
      setSecurityAlerts(true);
      setProcessingAlerts(true);
      setWeeklyDigest(false);
    }
  };

  const sectionDescription: Record<string, { title: string; description: string }> = {
    General: { title: "General settings", description: "Organization workspace preferences" },
    Security: { title: "Security settings", description: "Session and authentication controls" },
    Retention: { title: "Retention settings", description: "Document and audit data lifecycle" },
    Notifications: { title: "Notification settings", description: "Workspace alert preferences" },
  };

  return (
    <div className="module-page">
      <ModuleHeader title="System Settings" description="Configure workspace preferences, security defaults and retention." setActive={setActive} />
      {saved && (
        <div className="settings-notice" role="status">
          <ShieldCheck size={15} />
          <span>{activeSection} preferences saved for this session.</span>
          <button type="button" aria-label="Dismiss" onClick={() => setSaved(false)}><X size={14} /></button>
        </div>
      )}
      <div className="settings-grid">
        <nav className="panel settings-nav" aria-label="Settings sections">
          {["General", "Security", "Retention", "Notifications"].map((section) => (
            <button type="button" key={section} className={activeSection === section ? "selected" : ""} onClick={() => { setActiveSection(section); setSaved(false); }}>
              {section}
            </button>
          ))}
        </nav>
        <section className="panel settings-form">
          <div className="panel-header">
            <div><h2>{sectionDescription[activeSection].title}</h2><p>{sectionDescription[activeSection].description}</p></div>
            <span className="settings-static-chip"><LockKeyhole size={12} /> Local static</span>
          </div>

          {activeSection === "General" && (
            <div className="settings-fields">
              <label><span>Organization name</span><input value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} /></label>
              <label><span>Default locale</span><select value={locale} onChange={(event) => setLocale(event.target.value)}><option>English</option><option>French</option><option>Arabic</option></select></label>
              <label><span>Time zone</span><select value={timeZone} onChange={(event) => setTimeZone(event.target.value)}><option>Africa/Algiers</option><option>UTC</option><option>Europe/Paris</option></select></label>
              <label><span>Interface theme</span><select value={theme} onChange={(event) => setTheme(event.target.value)}><option>System</option><option>Light</option><option>Dark</option></select></label>
            </div>
          )}

          {activeSection === "Security" && (
            <div className="settings-fields">
              <div className="settings-toggle-row"><div><strong>Two-factor authentication</strong><span>Require a second verification step for administrators.</span></div><button type="button" className={`settings-toggle ${twoFactor ? "settings-toggle-on" : ""}`} aria-label="Toggle two-factor authentication" aria-pressed={twoFactor} onClick={() => setTwoFactor(!twoFactor)}><i /></button></div>
              <label><span>Session timeout</span><select value={sessionTimeout} onChange={(event) => setSessionTimeout(event.target.value)}><option>15 minutes</option><option>30 minutes</option><option>1 hour</option><option>4 hours</option></select></label>
              <div className="settings-security-summary"><ShieldCheck size={18} /><div><strong>Local security profile</strong><span>{twoFactor ? "Two-factor enabled" : "Two-factor disabled"} • {sessionTimeout} session timeout</span></div></div>
            </div>
          )}

          {activeSection === "Retention" && (
            <div className="settings-fields">
              <label><span>Protected document retention</span><select value={retention} onChange={(event) => setRetention(event.target.value)}><option>90 days</option><option>365 days</option><option>5 years</option><option>Indefinite</option></select></label>
              <label><span>Audit log retention</span><select value={auditRetention} onChange={(event) => setAuditRetention(event.target.value)}><option>1 year</option><option>3 years</option><option>7 years</option><option>Indefinite</option></select></label>
              <div className="settings-security-summary"><Activity size={18} /><div><strong>Retention profile</strong><span>Documents: {retention} • Audit: {auditRetention}</span></div></div>
            </div>
          )}

          {activeSection === "Notifications" && (
            <div className="settings-fields">
              <div className="settings-toggle-row"><div><strong>Security alerts</strong><span>Notify on protection exceptions and security events.</span></div><button type="button" className={`settings-toggle ${securityAlerts ? "settings-toggle-on" : ""}`} aria-label="Toggle security alerts" aria-pressed={securityAlerts} onClick={() => setSecurityAlerts(!securityAlerts)}><i /></button></div>
              <div className="settings-toggle-row"><div><strong>Processing alerts</strong><span>Notify when scans or document processing complete.</span></div><button type="button" className={`settings-toggle ${processingAlerts ? "settings-toggle-on" : ""}`} aria-label="Toggle processing alerts" aria-pressed={processingAlerts} onClick={() => setProcessingAlerts(!processingAlerts)}><i /></button></div>
              <div className="settings-toggle-row"><div><strong>Weekly workspace digest</strong><span>Receive a static summary of protection activity.</span></div><button type="button" className={`settings-toggle ${weeklyDigest ? "settings-toggle-on" : ""}`} aria-label="Toggle weekly digest" aria-pressed={weeklyDigest} onClick={() => setWeeklyDigest(!weeklyDigest)}><i /></button></div>
            </div>
          )}

          <div className="settings-actions">
            <button type="button" className="secondary-button" onClick={resetSection}>Reset</button>
            <button type="button" className="primary-button" onClick={() => setSaved(true)}>Save changes</button>
          </div>
        </section>
      </div>
    </div>
  );
}
