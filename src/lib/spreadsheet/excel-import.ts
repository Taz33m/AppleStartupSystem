import * as XLSX from 'xlsx';
import type { SheetData } from './templates';

export interface ExcelImportResult {
  success: boolean;
  sheets: SheetData[];
  fileName: string;
  error?: string;
}

/**
 * Import Excel/CSV file and convert to sheet data format
 */
export async function importExcelFile(file: File): Promise<ExcelImportResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        if (!data) {
          resolve({ success: false, sheets: [], fileName: file.name, error: 'Failed to read file' });
          return;
        }

        // Parse workbook
        const workbook = XLSX.read(data, { type: 'binary' });
        
        const sheets: SheetData[] = workbook.SheetNames.map(sheetName => {
          const worksheet = workbook.Sheets[sheetName];
          
          // Convert to JSON array (preserving raw values)
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
            header: 1,
            defval: '',
            raw: false,
          }) as (string | number | null)[][];
          
          // Auto-calculate column widths based on content
          const columnWidths = calculateColumnWidths(jsonData);
          
          return {
            name: sheetName,
            data: jsonData,
            columnWidths,
          };
        });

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

    reader.readAsBinaryString(file);
  });
}

/**
 * Export sheet data to Excel file
 */
export function exportToExcel(sheets: SheetData[], fileName: string): void {
  const workbook = XLSX.utils.book_new();
  
  sheets.forEach(sheet => {
    const worksheet = XLSX.utils.aoa_to_sheet(sheet.data);
    
    // Apply column widths if available
    if (sheet.columnWidths) {
      worksheet['!cols'] = sheet.columnWidths.map(width => ({ wpx: width }));
    }
    
    XLSX.utils.book_append_sheet(workbook, worksheet, sheet.name);
  });
  
  XLSX.writeFile(workbook, `${fileName}.xlsx`);
}

/**
 * Export sheet data to CSV (first sheet only)
 */
export function exportToCSV(sheet: SheetData, fileName: string): void {
  const worksheet = XLSX.utils.aoa_to_sheet(sheet.data);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  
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
  const validTypes = [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'text/csv',
    'application/vnd.ms-excel.sheet.macroEnabled.12',
  ];
  
  const validExtensions = ['.xlsx', '.xls', '.csv'];
  
  return validTypes.includes(file.type) || 
         validExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
}

/**
 * Get file extension
 */
export function getFileExtension(fileName: string): string {
  return fileName.slice(((fileName.lastIndexOf('.') - 1) >>> 0) + 2).toLowerCase();
}
