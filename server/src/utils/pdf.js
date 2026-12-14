import dotenv from 'dotenv';

dotenv.config();

export async function generatePdf(reportType, data) {
  const baseUrl = process.env.PDF_SERVICE_URL || 'http://localhost:5001';
  const response = await fetch(`${baseUrl}/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: reportType, data })
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`PDF service error (${response.status}): ${body}`);
  }
  return Buffer.from(await response.arrayBuffer());
}
