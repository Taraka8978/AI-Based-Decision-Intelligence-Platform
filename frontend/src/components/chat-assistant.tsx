'use client';

import React, { useState, useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';

interface ChatMessage {
  id: number;
  sender: string;
  message: string;
  chart_data?: string | null;
  created_at: string;
}

interface ChatSession {
  id: number;
  title: string;
  created_at: string;
}

interface ChatAssistantProps {
  datasetId: number;
}

export default function ChatAssistant({ datasetId }: ChatAssistantProps) {
  // Session states
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSession, setCurrentSession] = useState<ChatSession | null>(null);
  
  // Message states
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  
  // Loading states
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Load user sessions
  const loadSessions = async () => {
    setLoadingSessions(true);
    try {
      const res = await api.chat.listSessions(datasetId);
      setSessions(res);
      if (res.length > 0 && !currentSession) {
        setCurrentSession(res[0]);
      }
    } catch (err) {
      console.error('Failed to load sessions', err);
    } finally {
      setLoadingSessions(false);
    }
  };

  // Load session messages
  const loadMessages = async (sessionId: number) => {
    setLoadingMessages(true);
    try {
      const res = await api.chat.getSession(sessionId);
      setMessages(res.messages || []);
    } catch (err) {
      console.error('Failed to load messages', err);
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, [datasetId]);

  useEffect(() => {
    if (currentSession) {
      loadMessages(currentSession.id);
    } else {
      setMessages([]);
    }
  }, [currentSession]);

  // Scroll to bottom on new messages
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleCreateSession = async () => {
    try {
      const res = await api.chat.createSession(datasetId);
      setSessions([res, ...sessions]);
      setCurrentSession(res);
    } catch (err) {
      console.error('Failed to create session', err);
    }
  };

  const handleDeleteSession = async (sessionId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this chat session?')) return;
    
    try {
      await api.chat.deleteSession(sessionId);
      const remaining = sessions.filter(s => s.id !== sessionId);
      setSessions(remaining);
      if (currentSession?.id === sessionId) {
        setCurrentSession(remaining[0] || null);
      }
    } catch (err) {
      console.error('Failed to delete session', err);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !currentSession || sending) return;

    const query = inputMessage.trim();
    setInputMessage('');
    setSending(true);

    // Optimistically add user message
    const tempUserMsg: ChatMessage = {
      id: Date.now(),
      sender: 'user',
      message: query,
      created_at: new Date().toISOString()
    };
    setMessages(prev => [...prev, tempUserMsg]);

    try {
      const res = await api.chat.sendMessage(currentSession.id, query);
      setMessages(prev => [...prev, res]);
    } catch (err) {
      const tempErrorMsg: ChatMessage = {
        id: Date.now() + 1,
        sender: 'assistant',
        message: 'Sorry, I encountered an error while processing your request. Please ensure the backend server and Gemini API keys are configured correctly.',
        created_at: new Date().toISOString()
      };
      setMessages(prev => [...prev, tempErrorMsg]);
    } finally {
      setSending(false);
    }
  };

  // Inline Chart Renderer
  const renderInlineChart = (chartDataStr: string) => {
    try {
      const data = JSON.parse(chartDataStr);
      if (!Array.isArray(data) || data.length === 0) return null;
      
      // Auto-detect keys
      const sample = data[0];
      const keys = Object.keys(sample);
      if (keys.length < 2) return null;

      // Find x-axis key (usually date, name, or string field)
      const xAxisKey = keys.find(k => k.toLowerCase() === 'date' || k.toLowerCase() === 'name' || k.toLowerCase() === 'product' || k.toLowerCase() === 'category') || 
                       keys.find(k => typeof sample[k] === 'string') || 
                       keys[0];
                       
      // Find y-axis key (usually numeric field)
      const yAxisKey = keys.find(k => k.toLowerCase() === 'value' || k.toLowerCase() === 'sales' || k.toLowerCase() === 'revenue' || k.toLowerCase() === 'count' || k.toLowerCase() === 'predicted' || k.toLowerCase() === 'actual') || 
                       keys.find(k => typeof sample[k] === 'number') || 
                       keys[1];

      if (!xAxisKey || !yAxisKey) return null;

      const isTimeSeries = xAxisKey.toLowerCase().includes('date') || xAxisKey.toLowerCase().includes('time');

      return (
        <div className="mt-4 border border-secondary-100 rounded-lg p-3 bg-slate-50/50">
          <span className="text-[10px] font-bold text-secondary-400 uppercase tracking-wider block mb-2">
            Visualization: {yAxisKey.replace('_', ' ').toUpperCase()} by {xAxisKey.replace('_', ' ').toUpperCase()}
          </span>
          <div className="h-44 w-full">
            {isTimeSeries ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey={xAxisKey} stroke="#94a3b8" fontSize={9} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: '10px' }} />
                  <Line type="monotone" dataKey={yAxisKey} stroke="#2563eb" strokeWidth={2} dot={{ r: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey={xAxisKey} stroke="#94a3b8" fontSize={9} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: '10px' }} />
                  <Bar dataKey={yAxisKey} fill="#06b6d4" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      );
    } catch {
      return null;
    }
  };

  return (
    <div className="glass-panel rounded-xl border border-secondary-200 bg-white overflow-hidden h-[550px] flex">
      {/* Session List Sidebar */}
      <div className="w-64 border-r border-secondary-200 bg-secondary-50/50 flex flex-col justify-between">
        <div>
          <div className="p-4 border-b border-secondary-200 flex items-center justify-between">
            <span className="text-xs font-bold text-secondary-700 uppercase tracking-wider">Chat Sessions</span>
            <button
              onClick={handleCreateSession}
              className="rounded bg-white border border-secondary-300 p-1.5 text-secondary-500 hover:text-primary-600 hover:border-primary-500 shadow-sm transition-colors"
              title="Create New Session"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            </button>
          </div>

          <div className="overflow-y-auto max-h-[440px] divide-y divide-secondary-100 p-2 space-y-1">
            {loadingSessions ? (
              <div className="text-center p-4 text-xs text-secondary-400">Loading sessions...</div>
            ) : sessions.length === 0 ? (
              <div className="text-center p-4 text-xs text-secondary-400">No active sessions.</div>
            ) : (
              sessions.map(s => (
                <div
                  key={s.id}
                  onClick={() => setCurrentSession(s)}
                  className={`group flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer transition-colors text-sm ${
                    currentSession?.id === s.id
                      ? 'bg-primary-50 text-primary-700 font-semibold'
                      : 'text-secondary-600 hover:bg-slate-100 hover:text-secondary-900'
                  }`}
                >
                  <span className="truncate max-w-[150px]">{s.title}</span>
                  <button
                    onClick={(e) => handleDeleteSession(s.id, e)}
                    className="opacity-0 group-hover:opacity-100 text-secondary-400 hover:text-error-500 transition-opacity p-0.5 rounded"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="p-3 bg-secondary-50 border-t border-secondary-200 text-[10px] text-secondary-400 font-medium">
          LLM: gemini-2.5-flash
        </div>
      </div>

      {/* Chat Messages Area */}
      <div className="flex-1 flex flex-col justify-between bg-white">
        {currentSession ? (
          <>
            {/* Header */}
            <div className="px-5 py-3 border-b border-secondary-200 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-secondary-400 block uppercase tracking-wider">Conversation Context</span>
                <span className="text-sm font-bold text-secondary-900">{currentSession.title}</span>
              </div>
            </div>

            {/* Messages list */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {loadingMessages ? (
                <div className="flex h-full items-center justify-center">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary-600 border-t-transparent"></div>
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-secondary-400">
                  <svg className="h-10 w-10 mb-2 text-secondary-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  <p className="text-sm font-semibold">Start the Conversation</p>
                  <p className="text-xs max-w-xs mt-1">Ask questions like: "Which product performs best?", "What is the record count?", or "Show monthly sales averages".</p>
                </div>
              ) : (
                messages.map(msg => {
                  const isUser = msg.sender === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-xl rounded-xl p-4 text-sm ${
                          isUser
                            ? 'bg-secondary-800 text-white rounded-br-none shadow-sm'
                            : 'bg-slate-100/80 text-secondary-800 rounded-bl-none border border-secondary-200/50 shadow-sm'
                        }`}
                      >
                        {/* Text Message */}
                        <div className="whitespace-pre-line leading-relaxed font-sans">
                          {msg.message}
                        </div>
                        
                        {/* Visual Chart if exists */}
                        {!isUser && msg.chart_data && renderInlineChart(msg.chart_data)}
                      </div>
                    </div>
                  );
                })
              )}

              {/* Typing State */}
              {sending && (
                <div className="flex justify-start">
                  <div className="bg-slate-100 border border-secondary-200/50 rounded-xl rounded-bl-none p-4 shadow-sm flex items-center space-x-1.5">
                    <div className="w-2 h-2 bg-secondary-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-2 h-2 bg-secondary-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2 h-2 bg-secondary-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                  </div>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Input message form */}
            <form onSubmit={handleSendMessage} className="p-3 border-t border-secondary-200 bg-secondary-50/30 flex items-center space-x-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Ask details about this dataset..."
                disabled={sending}
                className="flex-1 rounded-lg border border-secondary-300 bg-white px-3 py-2 text-sm text-secondary-900 focus:outline-none focus:border-primary-500 sm:text-xs"
              />
              <button
                type="submit"
                disabled={sending || !inputMessage.trim()}
                className="bg-primary-600 hover:bg-primary-700 text-white rounded-lg p-2 disabled:opacity-50 transition-colors shadow-sm"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>
            </form>
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 text-secondary-400">
            <svg className="h-12 w-12 mb-3 text-secondary-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <p className="text-sm font-semibold">Select a Chat Session</p>
            <p className="text-xs max-w-xs mt-1">Please select an existing session from the sidebar or click the '+' button to start chatting.</p>
            <button
              onClick={handleCreateSession}
              className="mt-4 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold px-4 py-2 shadow-sm transition-colors"
            >
              Create New Chat Session
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
