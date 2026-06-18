'use client';

import React, { useState, useRef } from 'react';
import { api } from '@/lib/api';

interface DatasetUploadProps {
  onUploadSuccess: (dataset: any) => void;
}

export default function DatasetUpload({ onUploadSuccess }: DatasetUploadProps) {
  const [activeTab, setActiveTab] = useState<'file' | 'paste'>('file');
  const [datasetName, setDatasetName] = useState('');
  const [pastedData, setPastedData] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
      if (!datasetName) {
        setDatasetName(e.dataTransfer.files[0].name.split('.')[0]);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      if (!datasetName) {
        setDatasetName(e.target.files[0].name.split('.')[0]);
      }
    }
  };

  const handleUpload = async () => {
    setError('');
    setLoading(true);

    try {
      let result;
      if (activeTab === 'file') {
        if (!file) {
          setError('Please select a file to upload.');
          setLoading(false);
          return;
        }
        result = await api.datasets.upload(file, datasetName || undefined);
      } else {
        if (!pastedData.trim()) {
          setError('Please paste some data to parse.');
          setLoading(false);
          return;
        }
        result = await api.datasets.paste(pastedData, datasetName || 'Pasted Table');
      }

      onUploadSuccess(result);
      
      // Reset state
      setFile(null);
      setPastedData('');
      setDatasetName('');
    } catch (err: any) {
      setError(err.message || 'Failed to ingest data. Ensure the structure is valid.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto glass-panel p-6 rounded-xl border border-secondary-200">
      <h3 className="text-lg font-bold text-secondary-900 mb-2">Ingest Business Data</h3>
      <p className="text-sm text-secondary-500 mb-6">
        Upload files (CSV, TSV, Excel, JSON, PDF, TXT) or paste raw text. The platform will automatically clean, structure, and profile it.
      </p>

      {/* Tabs */}
      <div className="flex border-b border-secondary-200 mb-6">
        <button
          onClick={() => { setActiveTab('file'); setError(''); }}
          className={`pb-3 text-sm font-semibold border-b-2 px-4 ${
            activeTab === 'file'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-secondary-500 hover:text-secondary-700'
          }`}
        >
          Upload Data File
        </button>
        <button
          onClick={() => { setActiveTab('paste'); setError(''); }}
          className={`pb-3 text-sm font-semibold border-b-2 px-4 ${
            activeTab === 'paste'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-secondary-500 hover:text-secondary-700'
          }`}
        >
          Paste Raw Text / Table
        </button>
      </div>

      {error && (
        <div className="mb-6 rounded-lg bg-error-500/10 p-4 border border-error-500/20 text-sm text-error-500 font-medium">
          {error}
        </div>
      )}

      <div className="space-y-5">
        {/* Dataset Name Input */}
        <div>
          <label htmlFor="ds-name-input" className="block text-xs font-semibold uppercase tracking-wider text-secondary-500 mb-1">
            Dataset Name (Optional)
          </label>
          <input
            id="ds-name-input"
            type="text"
            value={datasetName}
            onChange={(e) => setDatasetName(e.target.value)}
            placeholder={activeTab === 'file' ? 'Extracting from file name...' : 'e.g. Q2 Sales Summary'}
            disabled={loading}
            className="block w-full rounded-lg border border-secondary-300 bg-white px-3 py-2 text-secondary-900 placeholder-secondary-400 focus:border-primary-500 focus:outline-none sm:text-sm"
          />
        </div>

        {/* Ingestion Type Area */}
        {activeTab === 'file' ? (
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              dragOver
                ? 'border-primary-500 bg-primary-500/5'
                : 'border-secondary-300 hover:border-primary-400 hover:bg-slate-50'
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              className="hidden"
              disabled={loading}
            />
            
            <div className="flex flex-col items-center justify-center space-y-3">
              <svg className="h-10 w-10 text-secondary-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              {file ? (
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-secondary-900">{file.name}</p>
                  <p className="text-xs text-secondary-500">{(file.size / 1024).toFixed(1)} KB - Click to replace</p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-secondary-700">Drag & drop your file here, or browse</p>
                  <p className="text-xs text-secondary-500">Supports CSV, XLSX, JSON, TSV, TXT, PDF</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div>
            <label htmlFor="pasted-data-input" className="block text-xs font-semibold uppercase tracking-wider text-secondary-500 mb-1">
              Raw Data / Copy-Paste Content
            </label>
            <textarea
              id="pasted-data-input"
              rows={8}
              value={pastedData}
              onChange={(e) => setPastedData(e.target.value)}
              placeholder="Paste any data here. For example:&#10;- A copy-pasted table from an email or webpage&#10;- Semi-structured customer transaction logs&#10;- An invoice details summary&#10;Gemini will automatically structure this into a clean data table."
              disabled={loading}
              className="block w-full rounded-lg border border-secondary-300 bg-white px-3 py-2 text-secondary-900 placeholder-secondary-400 focus:border-primary-500 focus:outline-none sm:text-sm font-mono"
            />
          </div>
        )}

        {/* Submit Button */}
        <div className="flex justify-end pt-3">
          <button
            onClick={handleUpload}
            disabled={loading || (activeTab === 'file' ? !file : !pastedData.trim())}
            className="flex items-center justify-center rounded-lg bg-primary-600 px-5 py-2 text-sm font-semibold text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:opacity-50 transition-colors"
          >
            {loading ? (
              <>
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2"></div>
                Analyzing Data...
              </>
            ) : (
              'Ingest and Process Data'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
