import type { SheetData } from './templates';

export interface ExcelImportResult {
  success: boolean;
  sheets: SheetData[];
  fileName: string;
  error?: string;
}

/**
 * Import CSV file and convert to sheet data format.
 * XLS/XLSX parsing is intentionally disabled for the MVP because the xlsx
 * package has unresolved security advisories.
 */
export async function importExcelFile(file: File): Promise<ExcelImportResult> {
  return new Promise((resolve) => {
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      resolve({
        success: false,
        sheets: [],
        fileName: file.name,
        error: 'Only CSV import is enabled in this MVP. Excel parsing is disabled until a safe parser is selected.',
      });
      return;
    }

    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        if (!data) {
          resolve({ success: false, sheets: [], fileName: file.name, error: 'Failed to read file' });
          return;
        }

        const text = String(data);
        const jsonData = parseCSV(text);
        const sheets: SheetData[] = [{
          name: file.name.replace(/\.csv$/i, '') || 'Imported CSV',
          data: jsonData,
          columnWidths: calculateColumnWidths(jsonData),
        }];

        resolve({
          success: true,
          sheets,
          fileName: file.name,
        });
      } catch (error) {
        console.error('Excel import error:', error);
        resolve({
          success: false,
          sheets: [],
          fileName: file.name,
          error: error instanceof Error ? error.message : 'Failed to parse Excel file',
        });
      }
    };

    reader.onerror = () => {
      resolve({
        success: false,
        sheets: [],
        fileName: file.name,
        error: 'Failed to read file',
      });
    };

    reader.readAsText(file);
  });
}

/**
 * Export sheet data to CSV file. Kept as exportToExcel for legacy callers.
 */
export function exportToExcel(sheets: SheetData[], fileName: string): void {
  const firstSheet = sheets[0] || { name: 'Sheet1', data: [] };
  exportToCSV(firstSheet, fileName);
}

/**
 * Export sheet data to CSV (first sheet only)
 */
export function exportToCSV(sheet: SheetData, fileName: string): void {
  const csv = sheet.data.map((row) => row.map(formatCSVCell).join(',')).join('\n');
  
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${fileName}.csv`;
  link.click();
}

/**
 * Calculate optimal column widths based on content
 */
function calculateColumnWidths(data: (string | number | null)[][]): number[] {
  if (data.length === 0) return [];
  
  const numCols = Math.max(...data.map(row => row.length));
  const widths: number[] = [];
  
  for (let col = 0; col < numCols; col++) {
    let maxWidth = 80; // Minimum width
    
    for (let row = 0; row < Math.min(data.length, 100); row++) {
      const cell = data[row]?.[col];
      if (cell !== null && cell !== undefined) {
        const str = String(cell);
        // Rough estimate: 8px per character + padding
        const estimatedWidth = Math.min(str.length * 8 + 24, 400);
        maxWidth = Math.max(maxWidth, estimatedWidth);
      }
    }
    
    widths.push(maxWidth);
  }
  
  return widths;
}

/**
 * Check if a string looks like a formula
 */
export function isFormula(value: string): boolean {
  return typeof value === 'string' && value.startsWith('=');
}

/**
 * Extract cell references from a formula
 */
export function extractCellReferences(formula: string): string[] {
  const regex = /[A-Z]+[0-9]+/g;
  return formula.match(regex) || [];
}

/**
 * Validate Excel file type
 */
export function isValidExcelFile(file: File): boolean {
  return file.type === 'text/csv' || file.name.toLowerCase().endsWith('.csv');
}

/**
 * Get file extension
 */
export function getFileExtension(fileName: string): string {
  return fileName.slice(((fileName.lastIndexOf('.') - 1) >>> 0) + 2).toLowerCase();
}

function parseCSV(text: string): (string | number | null)[][] {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => line.split(',').map((cell) => cell.trim()));
}

function formatCSVCell(cell: string | number | null): string {
  const value = cell === null || cell === undefined ? '' : String(cell);
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
