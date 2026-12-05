import fs from 'node:fs';
import path from 'node:path';

export type CsvRow = Record<string, string>;

/**
 * Parses RFC-4180 style CSV text (supporting quoted fields and escaped quotes)
 * into an array of header-keyed objects.
 */
export function parseCsvContent(content: string): CsvRow[] {
  const rows: string[][] = [];
  let currentField = '';
  let currentRow: string[] = [];
  let inQuotes = false;

  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  if (rows.length < 2) {
    return [];
  }

  const headers = rows[0].map((h) => h.trim());
  const records: CsvRow[] = [];

  for (let r = 1; r < rows.length; r += 1) {
    const values = rows[r];
    if (values.length !== headers.length) {
      throw new Error(
        `CSV column count mismatch at data row ${r + 1}: expected ${headers.length}, got ${values.length}`
      );
    }
    const obj: CsvRow = {};
    for (let c = 0; c < headers.length; c += 1) {
      obj[headers[c]] = values[c];
    }
    records.push(obj);
  }

  return records;
}

/**
 * Loads and parses a CSV file relative to the workspace root (or absolute path).
 */
export function loadCsvFile(filePath: string): CsvRow[] {
  const resolved = path.isAbsolute(filePath)
    ? filePath
    : path.resolve(process.cwd(), filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`CSV dataset file not found: ${resolved}`);
  }
  const raw = fs.readFileSync(resolved, 'utf8');
  return parseCsvContent(raw);
}
