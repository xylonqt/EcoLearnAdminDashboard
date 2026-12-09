/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  Sun,
  Download,
  CheckCircle2,
  AlertCircle,
  LogOut,
} from 'lucide-react';
import {
  supabase,
  WasteLog,
  WasteCategory,
  normalizeCategory,
  isSmartBinReady,
  getManilaDateKey,
  downloadClassroomCsvReport,
} from './lib/supabase';
import { KpiCards, SummaryTimeframe } from './components/KpiCards';
import { AnalyticsCharts } from './components/AnalyticsCharts';
import { SegregationLogTable } from './components/SegregationLogTable';
import { AuthGate } from './components/AuthGate';

const CATEGORIES: WasteCategory[] = ['Biodegradable', 'Recyclable', 'Residual'];

export default function App() {
  return (
    <AuthGate>
      {({ user, onSignOut }) => <Dashboard user={user} onSignOut={onSignOut} />}
    </AuthGate>
  );
}

interface DashboardProps {
  user: User;
  onSignOut: () => Promise<void>;
}

function Dashboard({ user, onSignOut }: DashboardProps) {
  const teacherFullName =
    (typeof user.user_metadata?.full_name === 'string' &&
      user.user_metadata.full_name.trim()) ||
    user.email ||
    'Teacher';

  const [logs, setLogs] = useState<WasteLog[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [summaryTimeframe, setSummaryTimeframe] = useState<SummaryTimeframe>('all');
  const [categoryFilter, setCategoryFilter] = useState<'All' | WasteCategory>('All');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [, setClockTick] = useState<number>(0);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  }, []);

  const fetchWasteLogs = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('waste_logs')
        .select('id, device_id, category, confidence, created_at')
        .order('created_at', { ascending: false });

      if (error) {
        setErrorMessage('Could not load classroom records right now. Please try again.');
      } else if (data) {
        const normalized: WasteLog[] = data.map((row: Record<string, unknown>) => ({
          id: Number(row.id),
          device_id: String(row.device_id || 'ECOLEARN-01'),
          category: normalizeCategory(String(row.category || 'Residual')),
          confidence: Number(row.confidence ?? 0.92),
          created_at: String(row.created_at || new Date().toISOString()),
        }));
        setLogs(normalized);
        setErrorMessage(null);
      }
    } catch {
      setErrorMessage('Could not connect to the smart bin right now.');
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  // Initial fetch + live updates + 5-second auto-refresh fallback
  useEffect(() => {
    fetchWasteLogs(false);

    const channel = supabase
      .channel('ecolearn-classroom-live')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'waste_logs',
        },
        (payload) => {
          const newRow = payload.new as Record<string, unknown>;
          if (!newRow || newRow.id === undefined) return;
          const incomingLog: WasteLog = {
            id: Number(newRow.id),
            device_id: String(newRow.device_id || 'ECOLEARN-01'),
            category: normalizeCategory(String(newRow.category || 'Residual')),
            confidence: Number(newRow.confidence ?? 0.92),
            created_at: String(newRow.created_at || new Date().toISOString()),
          };

          setLogs((prev) => {
            if (prev.some((item) => item.id === incomingLog.id)) {
              return prev;
            }
            return [incomingLog, ...prev];
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'waste_logs',
        },
        () => {
          fetchWasteLogs(true);
        }
      )
      .subscribe();

    const pollInterval = window.setInterval(() => {
      fetchWasteLogs(true);
    }, 5000);

    const clockInterval = window.setInterval(() => {
      setClockTick((t) => t + 1);
    }, 15000);

    return () => {
      supabase.removeChannel(channel);
      window.clearInterval(pollInterval);
      window.clearInterval(clockInterval);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [fetchWasteLogs]);

  // "Demo Scan" handler (simulates a bin drop during presentations)
  const handleDemoScan = useCallback(
    async (explicitCategory?: WasteCategory) => {
      if (isTesting) return;
      setIsTesting(true);
      setErrorMessage(null);

      const chosenCategory: WasteCategory =
        explicitCategory ||
        CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];

      const simulatedConfidence = Number((0.88 + Math.random() * 0.11).toFixed(2));

      try {
        const { data, error } = await supabase
          .from('waste_logs')
          .insert([
            {
              device_id: 'ECOLEARN-01',
              category: chosenCategory,
              confidence: simulatedConfidence,
            },
          ])
          .select('id, device_id, category, confidence, created_at')
          .single();

        if (error) {
          setErrorMessage('Could not record demo scan right now. Please try again.');
        } else if (data) {
          const inserted: WasteLog = {
            id: Number(data.id),
            device_id: String(data.device_id || 'ECOLEARN-01'),
            category: normalizeCategory(String(data.category)),
            confidence: Number(data.confidence ?? simulatedConfidence),
            created_at: String(data.created_at || new Date().toISOString()),
          };
          setLogs((prev) => {
            if (prev.some((item) => item.id === inserted.id)) return prev;
            return [inserted, ...prev];
          });
          showToast(`Demo scan recorded: 1 ${inserted.category} item sorted.`);
        } else {
          await fetchWasteLogs(true);
          showToast(`Demo scan recorded: 1 ${chosenCategory} item sorted.`);
        }
      } catch {
        setErrorMessage('Could not record demo scan right now. Please try again.');
      } finally {
        setIsTesting(false);
      }
    },
    [isTesting, fetchWasteLogs, showToast]
  );

  // Derived classroom summary counts filtered by summaryTimeframe ('today' | 'week' | 'all') in Asia/Manila time
  const summary = useMemo(() => {
    const allTimeTotal = logs.length;
    const latestTimestamp = allTimeTotal > 0 ? logs[0].created_at : null;
    const binReady = isSmartBinReady(latestTimestamp);

    const nowMs = Date.now();
    const todayKey = getManilaDateKey(new Date(nowMs));

    // Rolling last 7 days keys in Asia/Manila time (matching the 7-day chart window)
    let anchorMs = nowMs;
    if (logs.length > 0) {
      const latestLogMs = new Date(logs[0].created_at).getTime();
      if (!isNaN(latestLogMs)) {
        anchorMs = Math.max(nowMs, latestLogMs);
      }
    }
    const rollingWeekKeys = new Set<string>();
    for (let i = 6; i >= 0; i--) {
      rollingWeekKeys.add(getManilaDateKey(new Date(anchorMs - i * 24 * 60 * 60 * 1000)));
    }

    const timeframeLogs = logs.filter((log) => {
      if (summaryTimeframe === 'all') return true;
      const logKey = getManilaDateKey(log.created_at);
      if (summaryTimeframe === 'today') return logKey === todayKey;
      return rollingWeekKeys.has(logKey);
    });

    const totalCount = timeframeLogs.length;
    let bioCount = 0;
    let recyclableCount = 0;
    let residualCount = 0;
    let todayTotal = 0;

    for (const log of logs) {
      if (getManilaDateKey(log.created_at) === todayKey) {
        todayTotal += 1;
      }
    }

    for (const log of timeframeLogs) {
      if (log.category === 'Biodegradable') bioCount += 1;
      else if (log.category === 'Recyclable') recyclableCount += 1;
      else residualCount += 1;
    }

    let topCategory: WasteCategory = 'Biodegradable';
    let topCount = bioCount;
    if (recyclableCount > topCount) {
      topCategory = 'Recyclable';
      topCount = recyclableCount;
    }
    if (residualCount > topCount) {
      topCategory = 'Residual';
    }

    let insightSentence =
      'No trash sorted yet today. Place an item near the smart bin to begin.';

    if (summaryTimeframe === 'today') {
      if (totalCount > 0) {
        const itemWord = totalCount === 1 ? 'item' : 'items';
        insightSentence = `The class sorted ${totalCount} ${itemWord} today—led by ${topCategory} waste.`;
      } else if (allTimeTotal > 0) {
        const allItemWord = allTimeTotal === 1 ? 'item' : 'items';
        insightSentence = `No items scanned yet today. Switch to All Time to view all ${allTimeTotal} saved ${allItemWord}.`;
      }
    } else if (summaryTimeframe === 'week') {
      if (totalCount > 0) {
        const itemWord = totalCount === 1 ? 'item' : 'items';
        insightSentence = `Over the last 7 days, the class sorted ${totalCount} ${itemWord}—led by ${topCategory} waste.`;
      } else if (allTimeTotal > 0) {
        const allItemWord = allTimeTotal === 1 ? 'item' : 'items';
        insightSentence = `No items scanned this week. Switch to All Time to view all ${allTimeTotal} saved ${allItemWord}.`;
      }
    } else {
      // 'all'
      if (todayTotal > 0) {
        const todayWord = todayTotal === 1 ? 'item' : 'items';
        const totalWord = totalCount === 1 ? 'item' : 'items';
        insightSentence = `The class sorted ${todayTotal} ${todayWord} today (${totalCount} ${totalWord} total)—led by ${topCategory} waste.`;
      } else if (totalCount > 0) {
        const itemWord = totalCount === 1 ? 'item' : 'items';
        insightSentence = `No items scanned yet today. Overall, the class has sorted ${totalCount} ${itemWord}—led by ${topCategory} waste.`;
      }
    }

    return {
      totalCount,
      bioCount,
      recyclableCount,
      residualCount,
      binReady,
      insightSentence,
    };
  }, [logs, summaryTimeframe]);

  const filteredLogsForExport = useMemo(() => {
    if (categoryFilter === 'All') return logs;
    return logs.filter((l) => l.category === categoryFilter);
  }, [logs, categoryFilter]);

  const handleSelectBinCard = useCallback((category: WasteCategory) => {
    setCategoryFilter(category);
    const el = document.getElementById('recent-sorting-log');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1B2A23]">
      {/* Clean Classroom Header */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF] border-b border-[#E6E0D6]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Left: Custom Minimal Leaf/Bin Emblem + Title & Subtitle */}
          <div className="flex items-center gap-3.5">
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-lg bg-[#EDF6F1] border border-[#2D6A4F]/20 flex items-center justify-center shrink-0"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="w-5 h-5 text-[#2D6A4F]"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 8h14l-1.2 11.4a2 2 0 0 1-2 1.6H8.2a2 2 0 0 1-2-1.6L5 8Z" />
                <path d="M12 11c2.5-2.5 5-2 5 1 0 2.5-2.5 4-5 4s-3-1.5-3-3.5" />
                <path d="M12 16v-5" />
              </svg>
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#1B2A23] leading-tight">
                EcoLearn Classroom Ledger
              </h1>
              <p className="text-xs sm:text-sm text-[#5C6660]">
                Barangay San Antonio Day Care Center · Mexico, Pampanga
              </p>
            </div>
          </div>

          {/* Right: Two Subtle Status Pills + Quiet Outline "Demo Scan" + Primary Forest-Green "Export Report (CSV)" + Teacher Sign Out */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Status Pill 1: Smart Bin Ready / Standby Mode */}
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 ${
                summary.binReady
                  ? 'bg-[#EDF6F1] border-[#2D6A4F]/25 text-[#2D6A4F]'
                  : 'bg-[#FAF7F2] border-[#E6E0D6] text-[#5C6660]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  summary.binReady ? 'bg-[#2D6A4F]' : 'bg-[#5C6660]'
                }`}
              />
              {summary.binReady ? 'Smart Bin Ready' : 'Standby Mode'}
            </span>

            {/* Status Pill 2: Solar Power Active */}
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#FAF7F2] border border-[#E6E0D6] text-[#1B2A23] whitespace-nowrap shrink-0">
              <Sun className="w-3.5 h-3.5 text-[#C85A32] shrink-0" />
              Solar Power Active
            </span>

            {/* Quiet Outline "Demo Scan" Button */}
            <button
              type="button"
              disabled={isTesting}
              onClick={() => handleDemoScan()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1B2A23] bg-[#FFFFFF] border border-[#E6E0D6] rounded-lg hover:bg-[#FAF7F2] hover:border-[#C5BDB0] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isTesting ? 'Scanning...' : 'Demo Scan'}
            </button>

            {/* Primary Forest-Green "Export Report (CSV)" Button */}
            <button
              type="button"
              disabled={filteredLogsForExport.length === 0}
              onClick={() =>
                downloadClassroomCsvReport(filteredLogsForExport, categoryFilter)
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2D6A4F] rounded-lg hover:bg-[#23533D] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              Export Report (CSV)
            </button>

            {/* Quiet Teacher Name + Sign Out */}
            <div className="flex items-center gap-2 pl-2 border-l border-[#E6E0D6]">
              <span
                title={teacherFullName}
                className="text-xs font-medium text-[#5C6660] max-w-[130px] truncate hidden sm:inline"
              >
                {teacherFullName}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign Out"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#5C6660] hover:text-[#1B2A23] rounded-md hover:bg-[#FAF7F2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Classroom Ledger Content */}
      <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Feedback Notices */}
        {toastMessage && (
          <div
            role="status"
            className="bg-[#EDF6F1] border border-[#2D6A4F]/30 text-[#1B2A23] rounded-xl px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#2D6A4F] shrink-0" />
              <span>{toastMessage}</span>
            </div>
            <span className="text-[#2D6A4F] font-medium">
              Classroom Ledger Updated
            </span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="bg-[#FDF1EC] border border-[#C85A32]/30 text-[#1B2A23] rounded-xl px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#C85A32] shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => fetchWasteLogs(false)}
              className="px-3 py-1 rounded-md bg-[#FFFFFF] border border-[#E6E0D6] text-[#1B2A23] font-semibold hover:bg-[#FAF7F2] transition-colors cursor-pointer"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Asymmetric 12-Column Hero Overview */}
        <KpiCards
          totalCount={summary.totalCount}
          bioCount={summary.bioCount}
          recyclableCount={summary.recyclableCount}
          residualCount={summary.residualCount}
          insightSentence={summary.insightSentence}
          timeframe={summaryTimeframe}
          onTimeframeChange={setSummaryTimeframe}
          activeFilter={categoryFilter}
          onSelectCategory={handleSelectBinCard}
        />

        {/* Middle Section: Full-Width 7-Day Classroom Activity Bar Chart */}
        <AnalyticsCharts logs={logs} />

        {/* Bottom Section: Simplified 2-Column Recent Sorting Log */}
        <SegregationLogTable
          logs={logs}
          isLoading={isLoading}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={setCategoryFilter}
        />
      </main>

      {/* Warm Daylight Classroom Footer */}
      <footer className="bg-[#FFFFFF] border-t border-[#E6E0D6] mt-12">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5C6660]">
          <div>
            EcoLearn Classroom Ledger · Barangay San Antonio Day Care Center, Mexico, Pampanga
          </div>
          <div>
            Aligned with Republic Act No. 9003 · 100% Solar-Powered Smart Bin
          </div>
        </div>
      </footer>
    </div>
  );
}
