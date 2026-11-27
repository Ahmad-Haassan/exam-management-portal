import PDFDocument from "pdfkit";
import QRCode from "qrcode";

export async function withPdf(build: (doc: PDFKit.PDFDocument) => void): Promise<Uint8Array> {
  const doc = new PDFDocument({ size: "A4", margin: 48, bufferPages: true });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Uint8Array>((resolve, reject) => {
    doc.on("end", () => resolve(Uint8Array.from(Buffer.concat(chunks))));
    doc.on("error", reject);
  });
  build(doc);
  doc.end();
  return done;
}

export const pdfResponse = (bytes: Uint8Array, filename: string) =>
  new Response(bytes as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });

export async function qrBuffer(text: string, width = 90) {
  const url = await QRCode.toDataURL(text, { margin: 1, width: 300 });
  return Buffer.from(url.split(",")[1]!, "base64");
}
