'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { formatBytes } from '@/lib/utils';
import DatasetUpload from '@/components/dataset-upload';
import DashboardKPIs from '@/components/dashboard-kpis';
import DataQualityReport from '@/components/data-quality-report';
import EDASummary from '@/components/eda-summary';
import MLTrainer from '@/components/ml-trainer';
import ChatAssistant from '@/components/chat-assistant';
import InsightCards from '@/components/insight-cards';

type TabType = 'dashboard' | 'quality' | 'eda' | 'predict' | 'chat' | 'insights';

export default function Dashboard() {
  const router = useRouter();
  
  // Auth states
  const [user, setUser] = useState<any>(null);
  
  // Dataset states
  const [datasets, setDatasets] = useState<any[]>([]);
  const [activeDataset, setActiveDataset] = useState<any | null>(null);
  const [previewData, setPreviewData] = useState<any[]>([]);
  
  // Dropdown toggler
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  // Tab states
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  
  // Analytics data states
  const [qualityReport, setQualityReport] = useState<any | null>(null);
  const [edaReport, setEdaReport] = useState<any | null>(null);
  const [insightsData, setInsightsData] = useState<any | null>(null);
  
  // Loading states
  const [loadingDatasets, setLoadingDatasets] = useState(true);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [loadingInsights, setLoadingInsights] = useState(false);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Check Auth on Mount
  useEffect(() => {
    if (!api.auth.isAuthenticated()) {
      router.replace('/login');
    } else {
      setUser(api.auth.getUser());
      loadDatasets();
    }
  }, [router]);

  // Load user datasets
  const loadDatasets = async (selectLatestId?: number) => {
    setLoadingDatasets(true);
    try {
      const res = await api.datasets.list();
      setDatasets(res);
      
      if (res.length > 0) {
        if (selectLatestId) {
          const latest = res.find(d => d.id === selectLatestId);
          if (latest) setActiveDataset(latest);
        } else if (!activeDataset) {
          setActiveDataset(res[0]); // Select first by default
        }
      } else {
        setActiveDataset(null);
      }
    } catch (err) {
      console.error('Failed to load datasets', err);
    } finally {
      setLoadingDatasets(false);
    }
  };

  // Load insights separately in the background
  const loadInsights = async (id: number) => {
    setLoadingInsights(true);
    try {
      const insights = await api.datasets.getInsights(id);
      setInsightsData(insights);
    } catch (err) {
      console.error('Failed to load AI insights', err);
    } finally {
      setLoadingInsights(false);
    }
  };

  // Load all reports for active dataset
  const loadActiveDatasetReports = async (id: number) => {
    setLoadingAnalytics(true);
    setQualityReport(null);
    setEdaReport(null);
    setInsightsData(null);
    setPreviewData([]);

    try {
      const [preview, quality, eda] = await Promise.all([
        api.datasets.preview(id, 100),
        api.datasets.getQuality(id),
        api.datasets.getEDA(id)
      ]);

      setPreviewData(preview);
      setQualityReport(quality);
      setEdaReport(eda);
      
      // Unblock the main UI as fast as possible
      setLoadingAnalytics(false);

      // Trigger AI insights load asynchronously in the background
      loadInsights(id);
    } catch (err) {
      console.error('Failed to load dataset details', err);
      setLoadingAnalytics(false);
    }
  };

  useEffect(() => {
    if (activeDataset) {
      loadActiveDatasetReports(activeDataset.id);
    }
  }, [activeDataset]);

  const handleSignOut = () => {
    api.auth.logout();
    router.push('/login');
  };

  const handleUploadSuccess = (newDataset: any) => {
    loadDatasets(newDataset.id);
    setActiveTab('dashboard');
  };

  const handleDeleteDataset = async (id: number, name: string) => {
    if (!confirm(`Are you sure you want to delete dataset '${name}'? This will remove all trained models and chat sessions.`)) return;
    try {
      await api.datasets.delete(id);
      loadDatasets();
    } catch (err) {
      alert(`Failed to delete: ${err}`);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-secondary-50 font-sans">
      {/* Premium Top Navigation Bar */}
      <header className="sticky top-0 z-50 w-full border-b border-secondary-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-6 h-16 flex items-center justify-between">
          
          {/* Logo & Workspace Dropdown Selector */}
          <div className="flex items-center space-x-6">
            <span className="text-lg font-black text-primary-900 tracking-tight flex items-center shrink-0">
              <svg className="h-6 w-6 text-primary-600 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
              Decision Intel
            </span>

            <div className="h-5 border-r border-secondary-200"></div>

            {/* Custom Vercel-style Dataset Dropdown Selector */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setShowDropdown(!showDropdown)}
                className="flex items-center space-x-2 text-sm font-semibold text-secondary-700 bg-secondary-100 hover:bg-secondary-200/80 px-3.5 py-1.5 rounded-lg border border-secondary-200 transition-colors shadow-sm"
              >
                <span className="truncate max-w-[160px]">{activeDataset ? activeDataset.name : 'Select Dataset'}</span>
                <svg className="h-4 w-4 text-secondary-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {showDropdown && (
                <div className="absolute left-0 mt-2 w-64 origin-top-left rounded-xl border border-secondary-200 bg-white p-2 shadow-lg ring-1 ring-black/5 focus:outline-none z-50">
                  <span className="block px-3 py-1.5 text-[9px] font-bold text-secondary-400 uppercase tracking-wider">
                    Workspaces
                  </span>
                  
                  <div className="max-h-56 overflow-y-auto space-y-0.5">
                    {datasets.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-secondary-400 italic">No datasets loaded.</div>
                    ) : (
                      datasets.map(d => (
                        <div
                          key={d.id}
                          onClick={() => {
                            setActiveDataset(d);
                            setActiveTab('dashboard');
                            setShowDropdown(false);
                          }}
                          className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors text-xs font-semibold ${
                            activeDataset?.id === d.id
                              ? 'bg-primary-50 text-primary-700'
                              : 'text-secondary-600 hover:bg-secondary-50 hover:text-secondary-900'
                          }`}
                        >
                          <span className="truncate mr-2">{d.name}</span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteDataset(d.id, d.name);
                            }}
                            className="text-secondary-400 hover:text-error-500 p-0.5 rounded transition-colors"
                            title="Delete Workspace"
                          >
                            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                  
                  <div className="border-t border-secondary-100 my-1"></div>
                  
                  <button
                    onClick={() => {
                      setActiveDataset(null);
                      setShowDropdown(false);
                    }}
                    className="w-full flex items-center px-3 py-2 text-xs font-bold text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                  >
                    <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                    </svg>
                    Create New Workspace
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* User Profile & Logout */}
          <div className="flex items-center space-x-6">
            <span className="text-xs text-secondary-500 font-medium hidden sm:inline">
              Logged in as <b className="text-secondary-800 font-bold">{user?.full_name || user?.email || 'User'}</b>
            </span>
            <button
              onClick={handleSignOut}
              className="flex items-center space-x-1 text-xs font-bold text-secondary-600 hover:text-error-500 transition-colors border border-secondary-200 hover:border-error-500/20 rounded-lg px-3 py-1.5 bg-white shadow-sm"
            >
              <svg className="h-3.5 w-3.5 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Sign Out
            </button>
          </div>

        </div>
      </header>

      {/* Sub-Navigation Tabs Bar (Vercel-style) */}
      {activeDataset && (
        <div className="border-b border-secondary-200 bg-white">
          <div className="mx-auto max-w-7xl px-6 flex items-center justify-between">
            <div className="flex overflow-x-auto space-x-6">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`py-4 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all duration-200 shrink-0 ${
                  activeTab === 'dashboard'
                    ? 'border-primary-600 text-primary-600 font-bold'
                    : 'border-transparent text-secondary-500 hover:text-secondary-800'
                }`}
              >
                Executive Summary
              </button>
              <button
                onClick={() => setActiveTab('quality')}
                className={`py-4 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all duration-200 shrink-0 ${
                  activeTab === 'quality'
                    ? 'border-primary-600 text-primary-600 font-bold'
                    : 'border-transparent text-secondary-500 hover:text-secondary-800'
                }`}
              >
                Data Quality
              </button>
              <button
                onClick={() => setActiveTab('eda')}
                className={`py-4 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all duration-200 shrink-0 ${
                  activeTab === 'eda'
                    ? 'border-primary-600 text-primary-600 font-bold'
                    : 'border-transparent text-secondary-500 hover:text-secondary-800'
                }`}
              >
                EDA Profiler
              </button>
              <button
                onClick={() => setActiveTab('predict')}
                className={`py-4 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all duration-200 shrink-0 ${
                  activeTab === 'predict'
                    ? 'border-primary-600 text-primary-600 font-bold'
                    : 'border-transparent text-secondary-500 hover:text-secondary-800'
                }`}
              >
                Predictive Analytics
              </button>
              <button
                onClick={() => setActiveTab('chat')}
                className={`py-4 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all duration-200 shrink-0 ${
                  activeTab === 'chat'
                    ? 'border-primary-600 text-primary-600 font-bold'
                    : 'border-transparent text-secondary-500 hover:text-secondary-800'
                }`}
              >
                Conversational Assistant
              </button>
              <button
                onClick={() => setActiveTab('insights')}
                className={`py-4 text-xs font-semibold uppercase tracking-wider border-b-2 transition-all duration-200 shrink-0 ${
                  activeTab === 'insights'
                    ? 'border-primary-600 text-primary-600 font-bold'
                    : 'border-transparent text-secondary-500 hover:text-secondary-800'
                }`}
              >
                AI Insights & Recommendations
              </button>
            </div>

            {/* Quick stats on the header */}
            <div className="hidden lg:flex items-center space-x-3 text-xs text-secondary-400 font-semibold py-4">
              <span>{activeDataset.row_count.toLocaleString()} Rows</span>
              <span>•</span>
              <span>{activeDataset.col_count} Columns</span>
              <span>•</span>
              <span>{formatBytes(activeDataset.file_size)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Workspace Content Area */}
      <main className="flex-1 flex flex-col min-h-0">
        {activeDataset ? (
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto max-w-7xl px-6 py-8">
              {loadingAnalytics ? (
                /* Skeleton Loader */
                <div className="space-y-6 animate-pulse">
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                    <div className="h-28 bg-white border border-secondary-200 rounded-xl"></div>
                    <div className="h-28 bg-white border border-secondary-200 rounded-xl"></div>
                    <div className="h-28 bg-white border border-secondary-200 rounded-xl"></div>
                  </div>
                  <div className="h-64 bg-white border border-secondary-200 rounded-xl"></div>
                  <div className="h-96 bg-white border border-secondary-200 rounded-xl"></div>
                </div>
              ) : (
                <>
                  {activeTab === 'dashboard' && qualityReport && edaReport && (
                    <div className="space-y-6">
                      <DashboardKPIs 
                        summary={qualityReport.summary} 
                        columns={qualityReport.columns} 
                        previewData={previewData}
                      />
                      
                      {/* Short summary of dataset */}
                      <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white">
                        <h4 className="text-sm font-bold text-secondary-900 border-b border-secondary-200 pb-2 mb-3">
                          Executive Briefing
                        </h4>
                        <p className="text-xs text-secondary-600 leading-relaxed font-sans">
                          This dataset contains <b>{activeDataset.row_count.toLocaleString()}</b> transactional records and <b>{activeDataset.col_count}</b> field variables. 
                          The pipeline has completed a structural audit, showing data completeness of <b>{(100 - qualityReport.summary.overall_missing_percentage).toFixed(2)}%</b>. 
                          Navigate to the <b>AI Insights</b> tab to view recommendations, or consult the <b>Conversational Assistant</b> to run quick queries.
                        </p>
                      </div>

                      {/* Display trend chart on home screen if available */}
                      {edaReport.trends && edaReport.trends.data && edaReport.trends.data.length > 0 && (
                        <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white">
                          <h4 className="text-sm font-bold text-secondary-900 mb-4">Historical Sales/Record Trend</h4>
                          <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <LineChart data={edaReport.trends.data} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                <XAxis dataKey="date" stroke="#94a3b8" fontSize={9} tickLine={false} />
                                <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} />
                                <Tooltip />
                                <Line type="monotone" dataKey="record_count" stroke="#2563eb" strokeWidth={2} name="Transactions" />
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'quality' && qualityReport && (
                    <DataQualityReport report={qualityReport} />
                  )}

                  {activeTab === 'eda' && edaReport && (
                    <EDASummary eda={edaReport} />
                  )}

                  {activeTab === 'predict' && activeDataset && (
                    <MLTrainer 
                      datasetId={activeDataset.id} 
                      columns={activeDataset.columns} 
                    />
                  )}

                  {activeTab === 'chat' && activeDataset && (
                    <ChatAssistant datasetId={activeDataset.id} />
                  )}

                  {activeTab === 'insights' && (
                    loadingInsights ? (
                      <div className="space-y-6 animate-pulse">
                        <div className="glass-panel p-4 rounded-xl border border-secondary-200 bg-white">
                          <div className="h-6 w-1/3 bg-slate-200 rounded mb-2"></div>
                          <div className="h-4 w-1/2 bg-slate-100 rounded"></div>
                        </div>
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                          <div className="h-32 bg-white border border-secondary-200 rounded-xl"></div>
                          <div className="h-32 bg-white border border-secondary-200 rounded-xl"></div>
                          <div className="h-32 bg-white border border-secondary-200 rounded-xl"></div>
                        </div>
                        <div className="h-32 bg-white border border-secondary-200 rounded-xl"></div>
                      </div>
                    ) : insightsData ? (
                      <InsightCards datasetId={activeDataset.id} insightsData={insightsData} />
                    ) : (
                      <div className="glass-panel p-6 rounded-xl border border-secondary-200 bg-white text-center">
                        <p className="text-xs text-secondary-500 font-medium">No insights generated yet. Configure your API key or check server logs if this persists.</p>
                      </div>
                    )
                  )}
                </>
              )}
            </div>
          </div>
        ) : (
          /* Ingestion Page when no active dataset is selected */
          <div className="flex-1 flex flex-col justify-center items-center p-8 bg-secondary-50 overflow-y-auto">
            <div className="text-center max-w-lg mb-8">
              <h2 className="text-2xl font-black text-secondary-900 tracking-tight">Create Decision Workspace</h2>
              <p className="text-sm text-secondary-500 mt-2">
                Get started by uploading your business table, raw CSV, or paste an email containing lists of metrics. 
                Our AI will structure it and build predictions instantly.
              </p>
            </div>
            <DatasetUpload onUploadSuccess={handleUploadSuccess} />
          </div>
        )}
      </main>
    </div>
  );
}
