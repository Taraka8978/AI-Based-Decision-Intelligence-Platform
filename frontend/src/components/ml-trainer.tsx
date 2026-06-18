'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';

interface MLTrainerProps {
  datasetId: number;
  columns: Record<string, { type: string }>;
}

export default function MLTrainer({ datasetId, columns }: MLTrainerProps) {
  const columnNames = Object.keys(columns);

  // Form states
  const [targetColumn, setTargetColumn] = useState(columnNames[0] || '');
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [modelType, setModelType] = useState<'regression' | 'classification'>('regression');
  const [algorithm, setAlgorithm] = useState<'linear' | 'random_forest' | 'xgboost'>('linear');
  
  // Loading & Error states
  const [training, setTraining] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Results states
  const [modelResult, setModelResult] = useState<any | null>(null);
  
  // Live prediction states
  const [inferenceData, setInferenceData] = useState<Record<string, string>>({});
  const [predictionResult, setPredictionResult] = useState<any>(null);
  const [predicting, setPredicting] = useState(false);
  const [predictError, setPredictError] = useState('');

  // Auto-detect model type based on target column type
  useEffect(() => {
    if (targetColumn && columns[targetColumn]) {
      const type = columns[targetColumn].type;
      if (type === 'numeric') {
        setModelType('regression');
        setAlgorithm('linear');
      } else {
        setModelType('classification');
        setAlgorithm('random_forest'); // Random Forest defaults for classification
      }
      
      // Auto-select other numerical columns as features initially
      const initialFeatures = columnNames.filter(col => col !== targetColumn && columns[col].type === 'numeric');
      setSelectedFeatures(initialFeatures.slice(0, 5));
    }
  }, [targetColumn]);

  // Handle Feature Checkbox Change
  const handleFeatureToggle = (feature: string) => {
    if (selectedFeatures.includes(feature)) {
      setSelectedFeatures(selectedFeatures.filter(f => f !== feature));
    } else {
      setSelectedFeatures([...selectedFeatures, feature]);
    }
  };

  const handleTrain = async () => {
    setError('');
    setSuccessMsg('');
    setModelResult(null);
    setPredictionResult(null);

    if (selectedFeatures.length === 0) {
      setError('Please select at least one predictor feature.');
      return;
    }

    setTraining(true);
    try {
      const result = await api.predictions.train({
        dataset_id: datasetId,
        target_column: targetColumn,
        features: selectedFeatures,
        model_type: modelType,
        algorithm: algorithm
      });
      setModelResult(result);
      setSuccessMsg('Model trained and serialized successfully!');
      
      // Initialize inference input fields
      const initialInferenceInputs: Record<string, string> = {};
      selectedFeatures.forEach(feat => {
        initialInferenceInputs[feat] = '0';
      });
      setInferenceData(initialInferenceInputs);
    } catch (err: any) {
      setError(err.message || 'Failed to train machine learning model.');
    } finally {
      setTraining(false);
    }
  };

  const handleInferenceChange = (feat: string, value: string) => {
    setInferenceData({
      ...inferenceData,
      [feat]: value
    });
  };

  const handlePredict = async () => {
    setPredictError('');
    setPredictionResult(null);
    if (!modelResult?.model_id) return;

    setPredicting(true);
    try {
      // Parse values
      const parsedInputs: Record<string, any> = {};
      selectedFeatures.forEach(feat => {
        const val = inferenceData[feat];
        if (columns[feat].type === 'numeric') {
          parsedInputs[feat] = parseFloat(val) || 0;
        } else {
          parsedInputs[feat] = val;
        }
      });

      const res = await api.predictions.predict(modelResult.model_id, [parsedInputs]);
      if (res && res.predictions && res.predictions.length > 0) {
        setPredictionResult(res.predictions[0]);
      } else {
        setPredictError('No prediction returned.');
      }
    } catch (err: any) {
      setPredictError(err.message || 'Failed to run prediction.');
    } finally {
      setPredicting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* ML Form Panel */}
        <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white lg:col-span-1 space-y-4">
          <h4 className="text-sm font-bold text-secondary-900 border-b border-secondary-200 pb-2 mb-3">Model Parameters</h4>

          {/* Target Column */}
          <div>
            <label htmlFor="target-col-select" className="block text-xs font-semibold uppercase tracking-wider text-secondary-500 mb-1">
              Target Column (To Predict)
            </label>
            <select
              id="target-col-select"
              value={targetColumn}
              onChange={(e) => setTargetColumn(e.target.value)}
              className="block w-full rounded-lg border border-secondary-300 bg-white px-3 py-2 text-secondary-900 focus:outline-none focus:ring-1 focus:ring-primary-500 sm:text-sm"
            >
              {columnNames.map(col => (
                <option key={col} value={col}>
                  {col} ({columns[col].type})
                </option>
              ))}
            </select>
          </div>

          {/* Task Type Toggle */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-secondary-500 mb-1">
              Task Type
            </span>
            <div className="flex bg-secondary-100 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setModelType('regression')}
                className={`flex-1 text-center py-1 text-xs font-semibold rounded-md transition-colors ${
                  modelType === 'regression'
                    ? 'bg-white text-secondary-900 shadow-sm'
                    : 'text-secondary-500 hover:text-secondary-800'
                }`}
              >
                Regression
              </button>
              <button
                type="button"
                onClick={() => setModelType('classification')}
                className={`flex-1 text-center py-1 text-xs font-semibold rounded-md transition-colors ${
                  modelType === 'classification'
                    ? 'bg-white text-secondary-900 shadow-sm'
                    : 'text-secondary-500 hover:text-secondary-800'
                }`}
              >
                Classification
              </button>
            </div>
          </div>

          {/* Algorithm selection */}
          <div>
            <label htmlFor="algo-select" className="block text-xs font-semibold uppercase tracking-wider text-secondary-500 mb-1">
              ML Algorithm
            </label>
            <select
              id="algo-select"
              value={algorithm}
              onChange={(e) => setAlgorithm(e.target.value as any)}
              className="block w-full rounded-lg border border-secondary-300 bg-white px-3 py-2 text-secondary-900 focus:outline-none focus:ring-1 focus:ring-primary-500 sm:text-sm"
            >
              {modelType === 'regression' ? (
                <>
                  <option value="linear">Linear Regression</option>
                  <option value="random_forest">Random Forest Regressor</option>
                  <option value="xgboost">XGBoost Regressor</option>
                </>
              ) : (
                <>
                  <option value="linear">Logistic Regression</option>
                  <option value="random_forest">Random Forest Classifier</option>
                  <option value="xgboost">XGBoost Classifier</option>
                </>
              )}
            </select>
          </div>

          {/* Feature Checkboxes */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-secondary-500 mb-1.5">
              Predictor Features
            </span>
            <div className="max-h-48 overflow-y-auto border border-secondary-200 rounded-lg p-2.5 divide-y divide-secondary-100 space-y-1">
              {columnNames
                .filter(col => col !== targetColumn)
                .map(col => (
                  <label key={col} className="flex items-center space-x-2.5 py-1.5 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={selectedFeatures.includes(col)}
                      onChange={() => handleFeatureToggle(col)}
                      className="rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
                    />
                    <span className="text-secondary-700 truncate">{col}</span>
                    <span className="text-[10px] text-secondary-400 capitalize">({columns[col].type})</span>
                  </label>
                ))}
            </div>
          </div>

          {/* Train Button */}
          <button
            onClick={handleTrain}
            disabled={training || selectedFeatures.length === 0}
            className="w-full flex items-center justify-center rounded-lg bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 focus:outline-none disabled:opacity-50 transition-colors pt-3"
          >
            {training ? (
              <>
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2"></div>
                Training ML Model...
              </>
            ) : (
              'Train Predictive Model'
            )}
          </button>
        </div>

        {/* Results Panel */}
        <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white lg:col-span-2 space-y-5 flex flex-col justify-between">
          <div>
            <h4 className="text-sm font-bold text-secondary-900 border-b border-secondary-200 pb-2 mb-3">Model Analysis & Predictions</h4>

            {error && (
              <div className="rounded-lg bg-error-500/10 p-4 border border-error-500/20 text-sm text-error-500 font-medium">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="rounded-lg bg-success-500/10 p-4 border border-success-500/20 text-sm text-success-500 font-medium mb-4">
                {successMsg}
              </div>
            )}

            {!modelResult && !error && (
              <div className="h-64 flex flex-col items-center justify-center text-center p-8 bg-slate-50 rounded-lg border border-dashed border-secondary-300">
                <svg className="h-12 w-12 text-secondary-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                </svg>
                <p className="text-sm font-semibold text-secondary-700">No Model Trained Yet</p>
                <p className="text-xs text-secondary-500 max-w-xs mt-1">
                  Select your target value and features, and click Train Model to generate insights, charts, and predictions.
                </p>
              </div>
            )}

            {modelResult && (
              <div className="space-y-5">
                {/* Metrics */}
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  {Object.keys(modelResult.metrics).map(mKey => {
                    const val = modelResult.metrics[mKey];
                    // Format names nicely
                    let displayLabel = mKey;
                    if (mKey === 'accuracy') displayLabel = 'Accuracy';
                    if (mKey === 'precision') displayLabel = 'Precision';
                    if (mKey === 'recall') displayLabel = 'Recall';
                    if (mKey === 'f1_score') displayLabel = 'F1 Score';

                    return (
                      <div key={mKey} className="bg-slate-50 p-3.5 rounded-lg border border-secondary-200">
                        <span className="text-xs text-secondary-500 block uppercase font-bold tracking-wider">{displayLabel}</span>
                        <span className="text-xl font-extrabold text-secondary-900 block mt-1">
                          {mKey === 'RMSE' || mKey === 'MAE' ? val.toFixed(2) : `${(val * 100).toFixed(1)}%`}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Plot */}
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-secondary-400 uppercase tracking-wider block">
                    Prediction Diagnostics (Actual vs. Predicted)
                  </span>
                  <div className="h-56 w-full">
                    {modelType === 'regression' ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={modelResult.chart_data} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis dataKey="index" stroke="#94a3b8" fontSize={9} tickLine={false} />
                          <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} />
                          <Tooltip 
                            contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px' }}
                            labelClassName="font-bold text-secondary-900 text-xs"
                            itemStyle={{ fontSize: '11px' }}
                          />
                          <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '11px' }} />
                          <Line type="monotone" dataKey="actual" stroke="#94a3b8" strokeWidth={1.5} dot={false} name="Actual" />
                          <Line type="monotone" dataKey="predicted" stroke="#2563eb" strokeWidth={2} dot={false} name="Predicted" />
                        </LineChart>
                      </ResponsiveContainer>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={modelResult.chart_data} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis dataKey="class" stroke="#94a3b8" fontSize={10} tickLine={false} />
                          <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                          <Tooltip 
                            contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px' }}
                          />
                          <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '11px' }} />
                          <Bar dataKey="actual" fill="#cbd5e1" radius={[4, 4, 0, 0]} name="Actual Count" />
                          <Bar dataKey="predicted" fill="#2563eb" radius={[4, 4, 0, 0]} name="Predicted Count" />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
          
          {modelResult && (
            <div className="pt-3 border-t border-secondary-100 text-xs text-secondary-500">
              Model ID: <span className="font-semibold text-secondary-800">#{modelResult.model_id}</span> | Algorithm: <span className="font-semibold text-secondary-800 capitalize">{algorithm.replace('_', ' ')}</span>
            </div>
          )}
        </div>
      </div>

      {/* Dynamic Live Inference Simulator */}
      {modelResult && (
        <div className="glass-panel p-5 rounded-xl border border-secondary-200 bg-white">
          <h4 className="text-sm font-bold text-secondary-900 border-b border-secondary-200 pb-2 mb-4">
            Live Decision Simulator (Interactive Inference)
          </h4>
          <p className="text-xs text-secondary-500 mb-6">
            Enter test parameter inputs below. The model will run live inference and return the predicted value for the target <b>{targetColumn}</b>.
          </p>

          {predictError && (
            <div className="mb-4 rounded-lg bg-error-500/10 p-3.5 border border-error-500/20 text-xs text-error-500 font-medium">
              {predictError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 items-end">
            {/* Render input field for each feature */}
            {selectedFeatures.map(feat => {
              const colType = columns[feat].type;
              return (
                <div key={feat} className="space-y-1">
                  <label htmlFor={`inference-${feat}`} className="block text-xs font-semibold text-secondary-600 truncate" title={feat}>
                    {feat} <span className="text-[9px] text-secondary-400">({colType})</span>
                  </label>
                  <input
                    id={`inference-${feat}`}
                    type={colType === 'numeric' ? 'number' : 'text'}
                    value={inferenceData[feat] || ''}
                    onChange={(e) => handleInferenceChange(feat, e.target.value)}
                    disabled={predicting}
                    className="block w-full rounded-lg border border-secondary-300 bg-white px-3 py-1.5 text-secondary-900 placeholder-secondary-400 focus:outline-none focus:ring-1 focus:ring-primary-500 sm:text-xs"
                  />
                </div>
              );
            })}

            {/* Run button */}
            <div className="pt-2">
              <button
                onClick={handlePredict}
                disabled={predicting}
                className="w-full flex items-center justify-center rounded-lg bg-secondary-900 text-white hover:bg-secondary-800 px-4 py-2 text-xs font-bold transition-colors shadow-sm disabled:opacity-50"
              >
                {predicting ? (
                  <>
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent mr-2"></div>
                    Simulating...
                  </>
                ) : (
                  'Run Inference Prediction'
                )}
              </button>
            </div>

            {/* Prediction Output Card */}
            {predictionResult !== null && (
              <div className="bg-primary-50 p-4 rounded-lg border border-primary-200 lg:col-span-1 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] text-primary-700 font-bold uppercase tracking-wider block">Predicted Output</span>
                  <span className="text-xl font-black text-primary-900 block mt-1 truncate">
                    {modelType === 'regression' && typeof predictionResult === 'number'
                      ? predictionResult.toFixed(3)
                      : String(predictionResult)}
                  </span>
                </div>
                <span className="text-[9px] text-primary-600 font-semibold mt-2 block">
                  Target: {targetColumn}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
