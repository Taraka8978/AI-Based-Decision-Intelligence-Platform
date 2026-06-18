'use client';

import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line
} from 'recharts';

interface EDASummaryProps {
  eda: {
    statistics: Record<string, any>;
    correlation: Record<string, Record<string, number>>;
    distributions: Record<string, any>;
    trends: {
      primary_date_column?: string;
      frequency?: string;
      data?: any[];
    };
  };
}

export default function EDASummary({ eda }: EDASummaryProps) {
  const { statistics, correlation, distributions, trends } = eda;

  const columns = Object.keys(distributions);
  const numericCols = Object.keys(statistics).filter(col => 'mean' in statistics[col]);
  
  const [selectedCol, setSelectedCol] = useState(columns[0] || '');
  const [selectedTrendCol, setSelectedTrendCol] = useState(numericCols[0] || 'record_count');

  // Format correlation cell color
  const getCorrelationColor = (val: number): string => {
    const absVal = Math.abs(val);
    if (val > 0) {
      return `rgba(37, 99, 235, ${absVal})`; // Blue scale
    } else {
      return `rgba(244, 63, 94, ${absVal})`; // Rose scale
    }
  };

  // Get current distribution data for charts
  const getChartData = () => {
    if (!selectedCol || !distributions[selectedCol]) return [];
    
    const dist = distributions[selectedCol];
    if (dist.type === 'numeric' && dist.histogram) {
      return dist.histogram.map((bin: any) => ({
        name: `${bin.bin_start.toFixed(1)} - ${bin.bin_end.toFixed(1)}`,
        Count: bin.count
      }));
    } else if (dist.type === 'categorical' && dist.frequencies) {
      return dist.frequencies.map((freq: any) => ({
        name: freq.category,
        Count: freq.count,
        Percentage: freq.percentage
      }));
    }
    return [];
  };

  const chartData = getChartData();
  const currentDistType = selectedCol ? distributions[selectedCol]?.type : '';

  return (
    <div className="space-y-6">
      {/* Descriptive Statistics */}
      <div className="glass-panel rounded-xl border border-secondary-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-secondary-200">
          <h4 className="text-sm font-bold text-secondary-900">Numerical Descriptive Statistics</h4>
        </div>
        <div className="overflow-x-auto">
          {numericCols.length > 0 ? (
            <table className="min-w-full divide-y divide-secondary-200 text-left text-sm">
              <thead className="bg-secondary-50 text-secondary-500 text-xs font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3">Metric Variable</th>
                  <th className="px-6 py-3">Mean</th>
                  <th className="px-6 py-3">Median</th>
                  <th className="px-6 py-3">Min</th>
                  <th className="px-6 py-3">Max</th>
                  <th className="px-6 py-3">Std Dev</th>
                  <th className="px-6 py-3">Variance</th>
                  <th className="px-6 py-3">IQR (Q1 - Q3)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-100 text-secondary-700 bg-white">
                {numericCols.map(col => {
                  const stats = statistics[col];
                  return (
                    <tr key={col} className="hover:bg-slate-50/50">
                      <td className="px-6 py-3 font-semibold text-secondary-900">{col}</td>
                      <td className="px-6 py-3">{stats.mean.toFixed(2)}</td>
                      <td className="px-6 py-3">{stats.median.toFixed(2)}</td>
                      <td className="px-6 py-3">{stats.min.toFixed(2)}</td>
                      <td className="px-6 py-3">{stats.max.toFixed(2)}</td>
                      <td className="px-6 py-3">{stats.std.toFixed(2)}</td>
                      <td className="px-6 py-3">{stats.variance.toFixed(2)}</td>
                      <td className="px-6 py-3">
                        {stats.q1.toFixed(2)} – {stats.q3.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="p-6 text-center text-secondary-500">
              No numerical metrics found for summary statistics.
            </div>
          )}
        </div>
      </div>

      {/* Distribution Charts */}
      {columns.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white lg:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-secondary-200 pb-3 mb-5">
              <h4 className="text-sm font-bold text-secondary-900 mb-2 sm:mb-0">Variable Distribution Analysis</h4>
              <select
                value={selectedCol}
                onChange={(e) => setSelectedCol(e.target.value)}
                className="rounded-lg border border-secondary-300 bg-white px-3 py-1 text-sm text-secondary-700 focus:outline-none focus:ring-1 focus:ring-primary-500"
              >
                {columns.map(col => (
                  <option key={col} value={col}>
                    {col} ({distributions[col].type})
                  </option>
                ))}
              </select>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="name" 
                    stroke="#94a3b8" 
                    fontSize={10} 
                    tickLine={false} 
                    angle={chartData.length > 5 ? -15 : 0}
                    textAnchor="end"
                  />
                  <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px' }}
                    labelClassName="font-bold text-secondary-900 text-xs"
                    itemStyle={{ fontSize: '11px', color: '#2563eb' }}
                  />
                  <Bar 
                    dataKey="Count" 
                    fill={currentDistType === 'numeric' ? '#2563eb' : '#06b6d4'} 
                    radius={[4, 4, 0, 0]} 
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Categorical frequencies or top counts */}
          <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white flex flex-col justify-between">
            <div>
              <h4 className="text-sm font-bold text-secondary-900 mb-4">Variable Summary Profile</h4>
              {selectedCol && distributions[selectedCol]?.type === 'categorical' && (
                <div className="space-y-3">
                  <span className="text-xs font-semibold text-secondary-400 uppercase tracking-wider block">Top Categories</span>
                  <div className="divide-y divide-secondary-100">
                    {distributions[selectedCol].frequencies?.map((item: any, idx: number) => (
                      <div key={idx} className="py-2.5 flex items-center justify-between text-sm">
                        <span className="font-medium text-secondary-800 truncate max-w-[150px]">{item.category}</span>
                        <div className="flex items-center space-x-3">
                          <span className="text-secondary-500">{item.count.toLocaleString()}</span>
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-secondary-600">
                            {item.percentage}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedCol && distributions[selectedCol]?.type === 'numeric' && statistics[selectedCol] && (
                <div className="space-y-4">
                  <span className="text-xs font-semibold text-secondary-400 uppercase tracking-wider block">Key Metrics</span>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <span className="text-xs text-secondary-500 block">Average (Mean)</span>
                      <span className="text-lg font-bold text-secondary-900">{statistics[selectedCol].mean.toFixed(2)}</span>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <span className="text-xs text-secondary-500 block">Median</span>
                      <span className="text-lg font-bold text-secondary-900">{statistics[selectedCol].median.toFixed(2)}</span>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <span className="text-xs text-secondary-500 block">Min</span>
                      <span className="text-lg font-bold text-secondary-900">{statistics[selectedCol].min.toFixed(2)}</span>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <span className="text-xs text-secondary-500 block">Max</span>
                      <span className="text-lg font-bold text-secondary-900">{statistics[selectedCol].max.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            <div className="mt-4 pt-3 border-t border-secondary-100 text-xs text-secondary-500">
              Variable type: <span className="font-semibold text-secondary-800 capitalize">{selectedCol ? distributions[selectedCol]?.type : 'N/A'}</span>
            </div>
          </div>
        </div>
      )}

      {/* Correlation Matrix */}
      {correlation && Object.keys(correlation).length > 1 && (
        <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white">
          <h4 className="text-sm font-bold text-secondary-900 mb-2">Correlation Matrix</h4>
          <p className="text-xs text-secondary-500 mb-5">
            Statistical relationship between numerical parameters. Cell values range from -1 (rose, negative correlation) to +1 (blue, positive correlation).
          </p>

          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse border border-secondary-200 text-xs text-center">
              <thead>
                <tr className="bg-secondary-50">
                  <th className="border border-secondary-200 p-2 font-bold text-secondary-600 text-left">Feature</th>
                  {Object.keys(correlation).map(col => (
                    <th key={col} className="border border-secondary-200 p-2 font-bold text-secondary-600 truncate max-w-[80px]" title={col}>
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Object.keys(correlation).map(col => (
                  <tr key={col}>
                    <td className="border border-secondary-200 p-2 font-semibold text-secondary-900 text-left whitespace-nowrap">
                      {col}
                    </td>
                    {Object.keys(correlation).map(other => {
                      const val = correlation[col][other];
                      return (
                        <td
                          key={other}
                          className="border border-secondary-200 p-2 font-medium"
                          style={{ backgroundColor: getCorrelationColor(val) }}
                          title={`Correlation between ${col} and ${other}: ${val.toFixed(3)}`}
                        >
                          <span className={Math.abs(val) > 0.5 ? 'text-white font-bold' : 'text-secondary-800'}>
                            {val.toFixed(2)}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Time series Trends */}
      {trends && trends.data && trends.data.length > 0 && (
        <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-secondary-200 pb-3 mb-5">
            <div>
              <h4 className="text-sm font-bold text-secondary-900">Historical Time Series Trends</h4>
              <p className="text-xs text-secondary-500 mt-0.5">
                Aggregations indexed by primary date column <b>{trends.primary_date_column}</b>.
              </p>
            </div>
            <div className="mt-2 sm:mt-0 flex items-center space-x-2">
              <span className="text-xs text-secondary-500">Metric:</span>
              <select
                value={selectedTrendCol}
                onChange={(e) => setSelectedTrendCol(e.target.value)}
                className="rounded-lg border border-secondary-300 bg-white px-3 py-1 text-xs text-secondary-700 focus:outline-none focus:ring-1 focus:ring-primary-500"
              >
                <option value="record_count">Record Counts (Volume)</option>
                {numericCols.map(col => (
                  <option key={col} value={col}>Average {col}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends.data} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={10} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                <Tooltip 
                  contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px' }}
                  labelClassName="font-bold text-secondary-900 text-xs"
                  itemStyle={{ fontSize: '11px', color: '#2563eb' }}
                />
                <Line 
                  type="monotone" 
                  dataKey={selectedTrendCol} 
                  stroke="#2563eb" 
                  strokeWidth={2.5}
                  dot={{ r: 3, strokeWidth: 1 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
