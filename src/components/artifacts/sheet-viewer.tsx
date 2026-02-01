'use client';

import { useState, useRef, useCallback } from 'react';
import { Upload, Download, FileSpreadsheet, Plus, X, Wand2 } from 'lucide-react';
import type { SheetContent } from '@/types/artifacts';
import { importExcelFile, exportToExcel, isValidExcelFile } from '@/lib/spreadsheet/excel-import';
import { listTemplates, getTemplate, type TemplateType, type SheetData } from '@/lib/spreadsheet/templates';

interface SheetViewerProps {
  content: SheetContent;
  onContentChange?: (content: SheetContent) => void;
  readOnly?: boolean;
}

export function SheetViewer({ content, onContentChange, readOnly = false }: SheetViewerProps) {
  const sheets = content?.sheets || [];
  const [activeSheet, setActiveSheet] = useState(0);
  const [isImporting, setIsImporting] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentSheet = sheets[activeSheet];
  const data = currentSheet?.data || [];
  const columnWidths = currentSheet?.columnWidths || data[0]?.map(() => 120) || [];

  // Handle file import
  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isValidExcelFile(file)) {
      setImportError('Please upload a valid Excel (.xlsx, .xls) or CSV file');
      return;
    }

    setIsImporting(true);
    setImportError(null);

    const result = await importExcelFile(file);
    
    if (result.success) {
      onContentChange?.({
        sheets: result.sheets,
        fileName: result.fileName,
      });
      setActiveSheet(0);
    } else {
      setImportError(result.error || 'Failed to import file');
    }

    setIsImporting(false);
    
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [onContentChange]);

  // Handle template selection
  const handleTemplateSelect = useCallback((templateId: TemplateType) => {
    const template = getTemplate(templateId);
    onContentChange?.({
      sheets: template.sheets,
      templateId: templateId,
    });
    setActiveSheet(0);
    setShowTemplates(false);
  }, [onContentChange]);

  // Export to Excel
  const handleExport = useCallback(() => {
    exportToExcel(sheets, content.fileName || 'spreadsheet');
  }, [sheets, content.fileName]);

  // Add new sheet
  const handleAddSheet = useCallback(() => {
    const newSheet: SheetData = {
      name: `Sheet${sheets.length + 1}`,
      data: Array(10).fill(Array(8).fill('')),
      columnWidths: Array(8).fill(120),
    };
    
    onContentChange?.({
      ...content,
      sheets: [...sheets, newSheet],
    });
    setActiveSheet(sheets.length);
  }, [sheets, content, onContentChange]);

  // Delete current sheet
  const handleDeleteSheet = useCallback(() => {
    if (sheets.length <= 1) return;
    
    const newSheets = sheets.filter((_, i) => i !== activeSheet);
    onContentChange?.({
      ...content,
      sheets: newSheets,
    });
    setActiveSheet(Math.min(activeSheet, newSheets.length - 1));
  }, [sheets, activeSheet, content, onContentChange]);

  // Check if this is a new/empty spreadsheet
  const isEmpty = sheets.length === 0 || (sheets.length === 1 && data.length === 0);

  if (isEmpty && !readOnly) {
    return (
      <div className="flex flex-col h-full">
        {/* Toolbar */}
        <div className="flex items-center justify-between px-4 py-2 bg-brand-gray-bg border-b border-divider">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-ink">Spreadsheet</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept=".xlsx,.xls,.csv"
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-brand-gray-medium hover:text-brand-gray-dark hover:bg-white rounded-lg transition-colors disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              {isImporting ? 'Importing...' : 'Import Excel'}
            </button>
          </div>
        </div>

        {/* Empty state with templates */}
        <div className="flex-1 overflow-auto p-6">
          <div className="max-w-4xl mx-auto">
            <h3 className="text-lg font-semibold text-ink mb-2">Start with a template</h3>
            <p className="text-sm text-brand-gray-medium mb-6">
              Choose a pre-built template or import your own Excel file
            </p>

            {importError && (
              <div className="mb-4 p-3 bg-brand-error/10 text-brand-error rounded-lg text-sm">
                {importError}
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {listTemplates().map((template) => (
                <button
                  key={template.id}
                  onClick={() => handleTemplateSelect(template.id)}
                  className="flex flex-col items-start p-4 bg-white border border-divider rounded-xl hover:border-brand-heat hover:shadow-sm transition-all text-left"
                >
                  <span className="text-3xl mb-3">{template.icon}</span>
                  <span className="font-medium text-ink text-sm">{template.name}</span>
                  <span className="text-xs text-brand-gray-medium mt-1 line-clamp-2">
                    {template.description}
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-8 p-4 bg-paper rounded-xl">
              <div className="flex items-start gap-3">
                <Wand2 className="w-5 h-5 text-brand-heat mt-0.5" />
                <div>
                  <h4 className="font-medium text-ink text-sm">AI-Powered Spreadsheet Assistant</h4>
                  <p className="text-xs text-brand-gray-medium mt-1">
                    Import any Excel file and ask the AI to modify it. Try: 
                    "Add a growth projection column" or "Calculate the runway for 18 months"
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      {!readOnly && (
        <div className="flex items-center justify-between px-4 py-2 bg-brand-gray-bg border-b border-divider">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-brand-heat" />
            <span className="text-sm font-medium text-ink">
              {content.fileName || 'Spreadsheet'}
            </span>
            {content.templateId && (
              <span className="text-[10px] px-1.5 py-0.5 bg-brand-heat/10 text-brand-heat rounded">
                Template
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept=".xlsx,.xls,.csv"
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-brand-gray-medium hover:text-brand-gray-dark hover:bg-white rounded-lg transition-colors disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              Import
            </button>
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-brand-gray-medium hover:text-brand-gray-dark hover:bg-white rounded-lg transition-colors"
            >
              <Download className="w-4 h-4" />
              Export
            </button>
          </div>
        </div>
      )}

      {/* Sheet tabs */}
      <div className="flex items-center gap-1 px-2 py-1 bg-brand-gray-bg border-b border-divider">
        {sheets.map((sheet, index) => (
          <button
            key={index}
            onClick={() => setActiveSheet(index)}
            className={`px-3 py-1.5 text-xs font-medium rounded-t transition-colors flex items-center gap-2 ${
              index === activeSheet
                ? 'bg-white text-brand-heat border-t border-l border-r border-divider'
                : 'text-brand-gray-medium hover:text-brand-gray-dark hover:bg-white/50'
            }`}
          >
            {sheet.name}
            {!readOnly && sheets.length > 1 && index === activeSheet && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteSheet();
                }}
                className="ml-1 p-0.5 hover:bg-brand-gray-bg rounded"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </button>
        ))}
        {!readOnly && (
          <button
            onClick={handleAddSheet}
            className="p-1.5 text-brand-gray-medium hover:text-brand-heat hover:bg-white/50 rounded transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Spreadsheet grid */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 z-10">
            <tr>
              {/* Row number header */}
              <th className="w-10 min-w-[40px] bg-brand-gray-bg border-b border-r border-divider text-[10px] text-brand-gray-light font-normal"></th>
              {/* Column headers */}
              {data[0]?.map((_, colIndex) => (
                <th
                  key={colIndex}
                  className="bg-brand-gray-bg border-b border-r border-divider text-[10px] text-brand-gray-medium font-medium px-2 py-1"
                  style={{ minWidth: columnWidths[colIndex] || 120 }}
                >
                  {String.fromCharCode(65 + colIndex)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {/* Row number */}
                <td className="bg-brand-gray-bg border-b border-r border-divider text-[10px] text-brand-gray-light text-center py-1">
                  {rowIndex + 1}
                </td>
                {/* Data cells */}
                {row.map((cell, colIndex) => {
                  const isNumber = typeof cell === 'number';
                  const isHeader = rowIndex === 0;
                  const isFormula = typeof cell === 'string' && cell.startsWith('=');
                  const isNegative = isNumber && cell < 0;
                  const isSectionHeader = typeof cell === 'string' && 
                    (cell === cell.toUpperCase()) && 
                    cell.length > 2 && 
                    !isFormula;

                  return (
                    <td
                      key={colIndex}
                      className={`border-b border-r border-divider text-xs px-2 py-1.5 whitespace-nowrap ${
                        isSectionHeader
                          ? 'bg-graphite text-white font-semibold'
                          : isHeader
                          ? 'bg-brand-heat text-white font-semibold'
                          : isFormula
                          ? 'bg-blue-50 text-blue-700 font-mono'
                          : isNegative
                          ? 'text-brand-error'
                          : 'text-ink'
                      } ${isNumber ? 'text-right font-mono' : 'text-left'}`}
                      style={{ minWidth: columnWidths[colIndex] || 120 }}
                      title={isFormula ? cell : undefined}
                    >
                      {cell === null || cell === undefined ? '' :
                        isNumber ? formatNumber(cell) : 
                        isFormula ? cell :
                        String(cell)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-brand-gray-bg border-t border-divider text-[10px] text-brand-gray-light">
        <span>{data.length} rows × {data[0]?.length || 0} columns</span>
        {currentSheet?.name && <span>Sheet: {currentSheet.name}</span>}
      </div>
    </div>
  );
}

function formatNumber(num: number): string {
  if (Math.abs(num) >= 1e9) {
    return `$${(num / 1e9).toFixed(1)}B`;
  }
  if (Math.abs(num) >= 1e6) {
    return `$${(num / 1e6).toFixed(1)}M`;
  }
  if (Math.abs(num) >= 1e3) {
    return `$${(num / 1e3).toFixed(0)}K`;
  }
  if (Number.isInteger(num)) {
    return num.toLocaleString();
  }
  // Check if it looks like a percentage (between -1 and 1 but not 0)
  if (num !== 0 && Math.abs(num) < 1) {
    return `${(num * 100).toFixed(1)}%`;
  }
  return num.toLocaleString(undefined, { maximumFractionDigits: 2 });
}
