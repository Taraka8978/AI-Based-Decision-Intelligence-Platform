'use client';

import React from 'react';

interface QualityColumn {
  type: string;
  missing_count: number;
  missing_percentage: number;
  outliers: {
    iqr_count: number;
    iqr_percentage: number;
    z_score_count: number;
    z_score_percentage: number;
  };
}

interface DataQualityReportProps {
  report: {
    summary: {
      total_rows: number;
      total_columns: number;
      overall_missing_cells: number;
      overall_missing_percentage: number;
      duplicate_rows: number;
      duplicate_percentage: number;
    };
    columns: Record<string, QualityColumn>;
    missing_heatmap: any[];
  };
}

export default function DataQualityReport({ report }: DataQualityReportProps) {
  const { summary, columns, missing_heatmap } = report;

  // Group columns by type
  const columnsList = Object.keys(columns);
  const numericCols = columnsList.filter(col => columns[col].type === 'numeric');
  const categoricalCols = columnsList.filter(col => columns[col].type === 'categorical');
  const dateCols = columnsList.filter(col => columns[col].type === 'datetime');

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white">
          <h4 className="text-sm font-semibold text-secondary-500 uppercase tracking-wider mb-2">Completeness Summary</h4>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-secondary-900">
              {(100 - summary.overall_missing_percentage).toFixed(2)}%
            </span>
            <span className="text-xs text-secondary-500 font-medium">cells complete</span>
          </div>
          <p className="mt-3 text-xs text-secondary-500">
            Out of {(summary.total_rows * summary.total_columns).toLocaleString()} total cells, {summary.overall_missing_cells.toLocaleString()} are null/empty.
          </p>
        </div>

        <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white">
          <h4 className="text-sm font-semibold text-secondary-500 uppercase tracking-wider mb-2">Deduplication Summary</h4>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-secondary-900">
              {summary.duplicate_percentage}%
            </span>
            <span className="text-xs text-secondary-500 font-medium">duplicate rows</span>
          </div>
          <p className="mt-3 text-xs text-secondary-500">
            {summary.duplicate_rows.toLocaleString()} duplicate records detected. Removing duplicates is recommended before running prediction tasks.
          </p>
        </div>

        <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white">
          <h4 className="text-sm font-semibold text-secondary-500 uppercase tracking-wider mb-2">Variables Profiler</h4>
          <div className="flex items-center space-x-4 mt-2">
            <div>
              <span className="text-xl font-bold text-primary-600 block">{numericCols.length}</span>
              <span className="text-xs text-secondary-500">Numeric</span>
            </div>
            <div className="border-r border-secondary-200 h-8"></div>
            <div>
              <span className="text-xl font-bold text-accent-500 block">{categoricalCols.length}</span>
              <span className="text-xs text-secondary-500">Categorical</span>
            </div>
            <div className="border-r border-secondary-200 h-8"></div>
            <div>
              <span className="text-xl font-bold text-success-500 block">{dateCols.length}</span>
              <span className="text-xs text-secondary-500">Datetime</span>
            </div>
          </div>
          <p className="mt-3 text-xs text-secondary-500">
            Auto-detected based on value distributions.
          </p>
        </div>
      </div>

      {/* Missing Values Heatmap */}
      {missing_heatmap && missing_heatmap.length > 0 && (
        <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white">
          <h4 className="text-sm font-bold text-secondary-900 mb-2">Data Density Matrix (Sampled)</h4>
          <p className="text-xs text-secondary-500 mb-4 font-sans">
            Visual map of data distribution across {missing_heatmap.length} sampled rows. Green blocks represent populated cells; red blocks represent missing (null) values.
          </p>

          <div className="overflow-x-auto pb-2">
            <div className="flex flex-col space-y-1" style={{ minWidth: 'fit-content' }}>
              {/* Header column labels */}
              <div className="flex space-x-1 mb-1">
                <div className="w-12 text-right text-[9px] font-semibold text-secondary-400 mr-2 uppercase">Row</div>
                {columnsList.map(col => (
                  <div 
                    key={col} 
                    className="w-8 text-[9px] font-semibold text-secondary-500 truncate" 
                    title={col}
                  >
                    {col}
                  </div>
                ))}
              </div>

              {/* Rows */}
              {missing_heatmap.map((row, rIdx) => (
                <div key={rIdx} className="flex space-x-1 items-center">
                  <div className="w-12 text-right text-[9px] font-mono text-secondary-400 mr-2">#{row.row_index}</div>
                  {columnsList.map(col => {
                    const isMissing = row[col] === 1;
                    return (
                      <div
                        key={col}
                        title={`Row #${row.row_index}, Column '${col}': ${isMissing ? 'Missing' : 'Populated'}`}
                        className={`w-8 h-4 rounded-sm transition-colors ${
                          isMissing 
                            ? 'bg-error-500 border border-error-500/45' 
                            : 'bg-emerald-500/10 border border-emerald-500/25'
                        }`}
                      ></div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          
          <div className="mt-3 flex items-center space-x-4 text-xs">
            <div className="flex items-center space-x-1.5">
              <div className="w-3 h-3 rounded-sm bg-emerald-500/15 border border-emerald-500/30"></div>
              <span className="text-secondary-600 font-medium">Populated Cell</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <div className="w-3 h-3 rounded-sm bg-error-500"></div>
              <span className="text-secondary-600 font-medium">Missing (Null) Cell</span>
            </div>
          </div>
        </div>
      )}

      {/* Field Quality Table */}
      <div className="glass-panel rounded-xl border border-secondary-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-secondary-200">
          <h4 className="text-sm font-bold text-secondary-900">Fields Assessment Details</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-secondary-200 text-left text-sm">
            <thead className="bg-secondary-50 text-secondary-500 text-xs font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3">Field Name</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Missing Count</th>
                <th className="px-6 py-3">Missing Rate</th>
                <th className="px-6 py-3">Outliers (IQR)</th>
                <th className="px-6 py-3">Outliers (Z-Score)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-secondary-100 text-secondary-700 bg-white">
              {columnsList.map(col => {
                const details = columns[col];
                const isNumeric = details.type === 'numeric';
                
                return (
                  <tr key={col} className="hover:bg-slate-50/50">
                    <td className="px-6 py-3 font-semibold text-secondary-900">{col}</td>
                    <td className="px-6 py-3">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                        details.type === 'numeric'
                          ? 'bg-blue-50 text-blue-700'
                          : details.type === 'datetime'
                          ? 'bg-success-50 text-success-700'
                          : 'bg-accent-500/10 text-cyan-800'
                      }`}>
                        {details.type}
                      </span>
                    </td>
                    <td className="px-6 py-3">{details.missing_count.toLocaleString()}</td>
                    <td className="px-6 py-3">
                      <div className="flex items-center space-x-2">
                        <span>{details.missing_percentage}%</span>
                        {details.missing_count > 0 && (
                          <div className="w-12 bg-secondary-200 rounded-full h-1.5">
                            <div 
                              className="bg-error-500 h-1.5 rounded-full" 
                              style={{ width: `${Math.min(100, details.missing_percentage)}%` }}
                            ></div>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-3">
                      {isNumeric ? (
                        <span className={details.outliers.iqr_count > 0 ? 'text-warning-500 font-semibold' : ''}>
                          {details.outliers.iqr_count.toLocaleString()} ({details.outliers.iqr_percentage}%)
                        </span>
                      ) : (
                        <span className="text-secondary-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-3">
                      {isNumeric ? (
                        <span className={details.outliers.z_score_count > 0 ? 'text-warning-500 font-semibold' : ''}>
                          {details.outliers.z_score_count.toLocaleString()} ({details.outliers.z_score_percentage}%)
                        </span>
                      ) : (
                        <span className="text-secondary-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
