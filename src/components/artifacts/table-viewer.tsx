'use client';

import { useState } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, Search } from 'lucide-react';
import type { TableContent } from '@/types/artifacts';

interface TableViewerProps {
  content: TableContent;
}

export function TableViewer({ content }: TableViewerProps) {
  const [sortColumn, setSortColumn] = useState<number | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [filter, setFilter] = useState('');

  const headers = content?.headers || [];
  const rows = content?.rows || [];

  // Filter rows
  const filteredRows = filter
    ? rows.filter(row =>
        row.some(cell =>
          String(cell).toLowerCase().includes(filter.toLowerCase())
        )
      )
    : rows;

  // Sort rows
  const sortedRows = sortColumn !== null
    ? [...filteredRows].sort((a, b) => {
        const aVal = a[sortColumn];
        const bVal = b[sortColumn];

        // Handle numbers
        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
        }

        // Handle strings
        const aStr = String(aVal);
        const bStr = String(bVal);
        return sortDirection === 'asc'
          ? aStr.localeCompare(bStr)
          : bStr.localeCompare(aStr);
      })
    : filteredRows;

  const handleSort = (columnIndex: number) => {
    if (sortColumn === columnIndex) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(columnIndex);
      setSortDirection('asc');
    }
  };

  const getSortIcon = (columnIndex: number) => {
    if (sortColumn !== columnIndex) {
      return <ArrowUpDown className="w-3 h-3 opacity-30" />;
    }
    return sortDirection === 'asc'
      ? <ArrowUp className="w-3 h-3" />
      : <ArrowDown className="w-3 h-3" />;
  };

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      {(content.filterable || content.sortable) && (
        <div className="flex items-center gap-4 px-4 py-3 border-b border-divider">
          {content.filterable && (
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-gray-light" />
              <input
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter results..."
                className="w-full pl-9 pr-3 py-1.5 border border-divider rounded-lg text-sm placeholder:text-brand-gray-light focus:outline-none focus:ring-2 focus:ring-brand-accent/20 focus:border-brand-accent"
              />
            </div>
          )}
          <span className="text-xs text-brand-gray-medium">
            {sortedRows.length} results
            {filter && ` (filtered from ${rows.length})`}
          </span>
        </div>
      )}

      {/* Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 z-10">
            <tr>
              {headers.map((header, index) => (
                <th
                  key={index}
                  onClick={() => content.sortable && handleSort(index)}
                  className={`bg-brand-navy text-white text-xs font-semibold text-left px-4 py-3 border-b border-brand-navy-light ${
                    content.sortable ? 'cursor-pointer hover:bg-brand-navy-light' : ''
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {header}
                    {content.sortable && getSortIcon(index)}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedRows.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className="hover:bg-brand-gray-bg transition-colors"
              >
                {row.map((cell, cellIndex) => {
                  const isNumber = typeof cell === 'number';
                  const isNegative = isNumber && cell < 0;
                  const isUrl = typeof cell === 'string' && cell.startsWith('http');

                  return (
                    <td
                      key={cellIndex}
                      className={`text-sm px-4 py-3 border-b border-divider ${
                        isNegative ? 'text-brand-error' : 'text-ink'
                      } ${isNumber ? 'text-right font-mono' : 'text-left'}`}
                    >
                      {isUrl ? (
                        <a
                          href={cell}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-brand-accent hover:underline"
                        >
                          Link
                        </a>
                      ) : isNumber ? (
                        formatTableNumber(cell)
                      ) : (
                        String(cell)
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        {sortedRows.length === 0 && (
          <div className="flex items-center justify-center h-32 text-brand-gray-medium text-sm">
            {filter ? 'No matching results' : 'No data available'}
          </div>
        )}
      </div>
    </div>
  );
}

function formatTableNumber(num: number): string {
  if (Math.abs(num) >= 1e9) {
    return `$${(num / 1e9).toFixed(1)}B`;
  }
  if (Math.abs(num) >= 1e6) {
    return `$${(num / 1e6).toFixed(1)}M`;
  }
  if (Math.abs(num) >= 1e3) {
    return `$${(num / 1e3).toFixed(0)}K`;
  }
  return num.toLocaleString();
}
