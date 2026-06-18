'use client';

import React, { useState } from 'react';

interface InsightCardsProps {
  datasetId: number;
  insightsData: {
    insights: {
      key_findings: string[];
      opportunities: string[];
      risks: string[];
      business_observations: string;
    };
    recommendations: Array<{
      recommendation: string;
      rationale: string;
      impact: 'High' | 'Medium' | 'Low';
    }>;
  };
}

export default function InsightCards({ datasetId, insightsData }: InsightCardsProps) {
  const { insights, recommendations } = insightsData;
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [downloadingExcel, setDownloadingExcel] = useState(false);

  // Secure JS-based File Downloader
  const handleDownload = async (type: 'pdf' | 'excel') => {
    const isPdf = type === 'pdf';
    const setLoader = isPdf ? setDownloadingPdf : setDownloadingExcel;
    setLoader(true);
    
    const token = localStorage.getItem('di_token');
    const url = `http://127.0.0.1:8000/api/datasets/${datasetId}/report/${type}`;
    
    try {
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) throw new Error('Download failed');
      
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = isPdf ? `DI_Report_Dataset_${datasetId}.pdf` : `DI_Clean_Dataset_${datasetId}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      alert(`Failed to download report: ${err}`);
    } finally {
      setLoader(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Downloader Header Buttons */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between glass-panel p-4 rounded-xl border border-secondary-200 bg-white gap-3">
        <div>
          <h4 className="text-sm font-bold text-secondary-900">Executive Report Center</h4>
          <p className="text-xs text-secondary-500">Download formatted summary reports of this dataset analysis.</p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => handleDownload('excel')}
            disabled={downloadingExcel}
            className="flex items-center justify-center rounded-lg border border-secondary-300 bg-white px-3.5 py-2 text-xs font-bold text-secondary-700 hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50"
          >
            {downloadingExcel ? (
              <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-secondary-500 border-t-transparent mr-1.5"></div>
            ) : (
              <svg className="h-4 w-4 mr-1.5 text-secondary-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            )}
            Clean Excel
          </button>
          
          <button
            onClick={() => handleDownload('pdf')}
            disabled={downloadingPdf}
            className="flex items-center justify-center rounded-lg bg-primary-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-primary-700 transition-colors shadow-sm disabled:opacity-50"
          >
            {downloadingPdf ? (
              <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent mr-1.5"></div>
            ) : (
              <svg className="h-4 w-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            )}
            Download PDF Report
          </button>
        </div>
      </div>

      {/* Grid of Key Findings, Risks, Opportunities */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Findings Card */}
        <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white">
          <div className="flex items-center space-x-2 border-b border-secondary-100 pb-3 mb-4 text-primary-600">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h4 className="text-sm font-bold text-secondary-900">Key Findings</h4>
          </div>
          <ul className="space-y-3">
            {insights.key_findings.map((item, idx) => (
              <li key={idx} className="text-xs text-secondary-600 flex items-start space-x-2">
                <span className="text-primary-500 font-extrabold mt-0.5">•</span>
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Opportunities Card */}
        <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white">
          <div className="flex items-center space-x-2 border-b border-secondary-100 pb-3 mb-4 text-success-500">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            <h4 className="text-sm font-bold text-secondary-900">Opportunities</h4>
          </div>
          <ul className="space-y-3">
            {insights.opportunities.map((item, idx) => (
              <li key={idx} className="text-xs text-secondary-600 flex items-start space-x-2">
                <span className="text-success-500 font-extrabold mt-0.5">•</span>
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Risks Card */}
        <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white">
          <div className="flex items-center space-x-2 border-b border-secondary-100 pb-3 mb-4 text-error-500">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <h4 className="text-sm font-bold text-secondary-900">Risks Warning</h4>
          </div>
          <ul className="space-y-3">
            {insights.risks.map((item, idx) => (
              <li key={idx} className="text-xs text-secondary-600 flex items-start space-x-2">
                <span className="text-error-500 font-extrabold mt-0.5">•</span>
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Narrative Observations */}
      <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white">
        <h4 className="text-sm font-bold text-secondary-900 border-b border-secondary-200 pb-2.5 mb-3">Overall Analyst Observation</h4>
        <p className="text-xs text-secondary-600 leading-relaxed whitespace-pre-line font-sans">
          {insights.business_observations}
        </p>
      </div>

      {/* Recommendations Checklist */}
      <div className="glass-panel rounded-xl border border-secondary-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-secondary-200">
          <h4 className="text-sm font-bold text-secondary-900">Business Recommendations</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-secondary-200 text-left text-sm">
            <thead className="bg-secondary-50 text-secondary-500 text-xs font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3">Strategic Action</th>
                <th className="px-6 py-3">Data Rationale</th>
                <th className="px-6 py-3 text-center">Impact Level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-secondary-100 text-secondary-700 bg-white">
              {recommendations.map((rec, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50">
                  <td className="px-6 py-4 font-bold text-secondary-900">{rec.recommendation}</td>
                  <td className="px-6 py-4 text-xs leading-relaxed max-w-sm">{rec.rationale}</td>
                  <td className="px-6 py-4 text-center">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      rec.impact === 'High'
                        ? 'bg-error-500/10 text-error-500'
                        : rec.impact === 'Medium'
                        ? 'bg-warning-500/10 text-warning-500'
                        : 'bg-primary-50 text-primary-600'
                    }`}>
                      {rec.impact}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
