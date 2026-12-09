import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  WasteLog,
  WasteCategory,
  BIN_CATEGORIES,
  formatFriendlyManilaTime,
} from '../lib/supabase';

interface SegregationLogTableProps {
  logs: WasteLog[];
  isLoading: boolean;
  categoryFilter: 'All' | WasteCategory;
  onCategoryFilterChange: (category: 'All' | WasteCategory) => void;
}

export const SegregationLogTable: React.FC<SegregationLogTableProps> = ({
  logs,
  isLoading,
  categoryFilter,
  onCategoryFilterChange,
}) => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 10;

  const filteredLogs = useMemo(() => {
    if (categoryFilter === 'All') return logs;
    return logs.filter((log) => log.category === categoryFilter);
  }, [logs, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedLogs = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * pageSize;
    return filteredLogs.slice(startIndex, startIndex + pageSize);
  }, [filteredLogs, safeCurrentPage, pageSize]);

  const countLabel = useMemo(() => {
    if (filteredLogs.length === 0) {
      return 'Showing 0 of 0';
    }
    const startItem = (safeCurrentPage - 1) * pageSize + 1;
    const endItem = Math.min(safeCurrentPage * pageSize, filteredLogs.length);
    return `Showing ${startItem}–${endItem} of ${filteredLogs.length}`;
  }, [filteredLogs.length, safeCurrentPage, pageSize]);

  const renderBinBadge = (category: WasteCategory) => {
    const meta = BIN_CATEGORIES[category];
    return (
      <span
        style={{
          backgroundColor: meta.softTint,
          color: meta.hex,
        }}
        className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0"
      >
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: meta.hex }}
        />
        {meta.binPillLabel}
      </span>
    );
  };

  return (
    <section
      id="recent-sorting-log"
      aria-label="Recent Sorting Log"
      className="bg-[#FFFFFF] rounded-xl border border-[#E6E0D6] overflow-hidden scroll-mt-24"
    >
      {/* Card Header with Category Filter Pills on the Left & Count Indicator on the Right */}
      <div className="px-6 pt-6 pb-4 border-b border-[#E6E0D6]">
        <h2 className="font-display text-xl font-semibold text-[#1B2A23]">
          Recent Sorting Log
        </h2>
        <p className="text-sm text-[#5C6660] mt-0.5">
          Live classroom waste sorting records in Philippine Time
        </p>

        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter sorting log by category"
            className="flex flex-wrap items-center gap-1.5 p-1 bg-[#FAF7F2] border border-[#E6E0D6] rounded-lg self-start"
          >
            {(['All', 'Biodegradable', 'Recyclable', 'Residual'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    onCategoryFilterChange(cat);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-[#FFFFFF] text-[#1B2A23] shadow-2xs border border-[#E6E0D6]'
                      : 'text-[#5C6660] hover:text-[#1B2A23]'
                  }`}
                >
                  {cat}
                </button>
              )
            )}
          </div>

          <div className="text-xs font-medium text-[#5C6660] tabular-nums">
            {countLabel}
          </div>
        </div>
      </div>

      {/* Clean, Spacious 2-Column Table: Time (PHT) on the left, Bin badge on the right */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E6E0D6] bg-[#FAF7F2] text-xs font-semibold text-[#5C6660]">
              <th className="py-3.5 pl-6 pr-4">Time (PHT)</th>
              <th className="py-3.5 pl-4 pr-6 text-right">Bin</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6E0D6] text-sm">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="py-4 pl-6 pr-4">
                    <div className="h-4 w-36 bg-[#E6E0D6] rounded" />
                  </td>
                  <td className="py-4 pl-4 pr-6 text-right">
                    <div className="h-6 w-44 bg-[#E6E0D6] rounded-full ml-auto" />
                  </td>
                </tr>
              ))
            ) : paginatedLogs.length === 0 ? (
              <tr>
                <td colSpan={2} className="py-12 px-6 text-center">
                  <p className="text-sm sm:text-base font-semibold text-[#1B2A23]">
                    No trash sorted yet today. Place an item near the smart bin to begin.
                  </p>
                  {logs.length > 0 && categoryFilter !== 'All' && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => {
                          onCategoryFilterChange('All');
                          setCurrentPage(1);
                        }}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#FAF7F2] border border-[#E6E0D6] text-[#1B2A23] hover:bg-[#F2ECE1] transition-colors cursor-pointer"
                      >
                        Show All Categories
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ) : (
              paginatedLogs.map((log) => (
                <tr
                  key={log.id}
                  className="hover:bg-[#FAF7F2]/80 transition-colors"
                >
                  <td className="py-3.5 pl-6 pr-4 font-medium text-[#1B2A23] tabular-nums whitespace-nowrap">
                    {formatFriendlyManilaTime(log.created_at)}
                  </td>
                  <td className="py-3.5 pl-4 pr-6 text-right">
                    {renderBinBadge(log.category)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {filteredLogs.length > pageSize && (
        <div className="px-6 py-3.5 border-t border-[#E6E0D6] bg-[#FAF7F2]/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5C6660]">
          <div className="font-medium tabular-nums">
            Entries {(safeCurrentPage - 1) * pageSize + 1}–
            {Math.min(safeCurrentPage * pageSize, filteredLogs.length)} of{' '}
            {filteredLogs.length}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeCurrentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E6E0D6] bg-[#FFFFFF] font-semibold text-[#1B2A23] hover:bg-[#FAF7F2] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <span className="px-2 font-semibold text-[#1B2A23] tabular-nums">
              Page {safeCurrentPage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={safeCurrentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E6E0D6] bg-[#FFFFFF] font-semibold text-[#1B2A23] hover:bg-[#FAF7F2] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
