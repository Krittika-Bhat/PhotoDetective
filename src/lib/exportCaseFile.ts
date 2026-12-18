import {
  EXPORT_CARD_HEIGHT,
  EXPORT_CARD_WIDTH,
} from "@/components/CaseFileExportCard";

function slugifyFileName(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  return slug ? `case-file-${slug}.png` : "photo-detective-case-file.png";
}

export async function exportCaseFilePng(
  node: HTMLElement,
  caseTitle: string,
): Promise<void> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const { toPng } = await import("html-to-image");

  const dataUrl = await toPng(node, {
    width: EXPORT_CARD_WIDTH,
    height: EXPORT_CARD_HEIGHT,
    pixelRatio: 1.5,
    cacheBust: false,
    backgroundColor: "#EADFC8",
  });

  const link = document.createElement("a");
  link.download = slugifyFileName(caseTitle);
  link.href = dataUrl;
  link.click();
}
