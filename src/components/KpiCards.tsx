import React from 'react';
import {
  WasteCategory,
  BIN_CATEGORIES,
  getLargestRemainderPercentages,
} from '../lib/supabase';

export type SummaryTimeframe = 'today' | 'week' | 'all';

interface KpiCardsProps {
  totalCount: number;
  bioCount: number;
  recyclableCount: number;
  residualCount: number;
  insightSentence: string;
  timeframe: SummaryTimeframe;
  onTimeframeChange: (tf: SummaryTimeframe) => void;
  activeFilter: 'All' | WasteCategory;
  onSelectCategory: (category: WasteCategory) => void;
}

export const KpiCards: React.FC<KpiCardsProps> = ({
  totalCount,
  bioCount,
  recyclableCount,
  residualCount,
  insightSentence,
  timeframe,
  onTimeframeChange,
  activeFilter,
  onSelectCategory,
}) => {
  const percentages = getLargestRemainderPercentages(
    bioCount,
    recyclableCount,
    residualCount
  );

  const binCards: {
    category: WasteCategory;
    count: number;
    pct: number;
    topColor: string;
    pillBg: string;
    pillText: string;
    binLabel: string;
    examples: string;
  }[] = [
    {
      category: 'Biodegradable',
      count: bioCount,
      pct: percentages.Biodegradable,
      topColor: BIN_CATEGORIES.Biodegradable.hex,
      pillBg: BIN_CATEGORIES.Biodegradable.softTint,
      pillText: BIN_CATEGORIES.Biodegradable.hex,
      binLabel: 'Green Bin',
      examples: 'Food scraps, banana peels, leaves',
    },
    {
      category: 'Recyclable',
      count: recyclableCount,
      pct: percentages.Recyclable,
      topColor: BIN_CATEGORIES.Recyclable.hex,
      pillBg: BIN_CATEGORIES.Recyclable.softTint,
      pillText: BIN_CATEGORIES.Recyclable.hex,
      binLabel: 'Blue Bin',
      examples: 'Plastic bottles, juice boxes, paper',
    },
    {
      category: 'Residual',
      count: residualCount,
      pct: percentages.Residual,
      topColor: BIN_CATEGORIES.Residual.hex,
      pillBg: BIN_CATEGORIES.Residual.softTint,
      pillText: BIN_CATEGORIES.Residual.hex,
      binLabel: 'Red Bin',
      examples: 'Snack wrappers, straws, candy wrappers',
    },
  ];

  const timeframeOptions: { id: SummaryTimeframe; label: string }[] = [
    { id: 'today', label: 'Today' },
    { id: 'week', label: 'This Week' },
    { id: 'all', label: 'All Time' },
  ];

  return (
    <section
      aria-label="Classroom Waste Summary"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
    >
      {/* Left 5 Columns: Classroom Total Card */}
      <div className="lg:col-span-5 bg-[#FFFFFF] rounded-xl p-6 border border-[#E6E0D6] flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-wide text-[#5C6660]">
              Classroom Waste Summary
            </span>

            {/* Compact Segmented Pill Switcher: Today | This Week | All Time */}
            <div
              role="group"
              aria-label="Filter summary by time period"
              className="inline-flex items-center p-0.5 bg-[#F3EFE8] rounded-lg border border-[#E6E0D6]/70"
            >
              {timeframeOptions.map((opt) => {
                const isActive = timeframe === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onTimeframeChange(opt.id)}
                    className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#FFFFFF] text-[#1B2A23] font-semibold border border-[#E6E0D6] shadow-2xs'
                        : 'text-[#5C6660] font-medium hover:text-[#1B2A23] border border-transparent'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#1B2A23] tabular-nums">
              {totalCount.toLocaleString()}
            </span>
            <span className="text-base font-medium text-[#5C6660]">
              {totalCount === 1 ? 'item sorted' : 'items sorted'}
            </span>
          </div>

          <p className="mt-3 text-sm text-[#1B2A23] leading-relaxed">
            {insightSentence}
          </p>
        </div>

        {/* Single Horizontal Stacked Proportion Bar (Green, Blue, Terracotta) */}
        <div className="mt-6 pt-4 border-t border-[#E6E0D6]">
          <div className="flex items-center justify-between text-xs text-[#5C6660] mb-2">
            <span className="font-medium">Classroom Bin Proportion</span>
          </div>

          <div
            aria-label="Horizontal stacked proportion bar"
            className="w-full h-3 rounded-full bg-[#F2ECE1] overflow-hidden flex"
          >
            {totalCount > 0 ? (
              <>
                {percentages.Biodegradable > 0 && (
                  <div
                    style={{
                      width: `${percentages.Biodegradable}%`,
                      backgroundColor: BIN_CATEGORIES.Biodegradable.hex,
                    }}
                    title={`Biodegradable (Green Bin): ${percentages.Biodegradable}%`}
                    className="h-full transition-all duration-300"
                  />
                )}
                {percentages.Recyclable > 0 && (
                  <div
                    style={{
                      width: `${percentages.Recyclable}%`,
                      backgroundColor: BIN_CATEGORIES.Recyclable.hex,
                    }}
                    title={`Recyclable (Blue Bin): ${percentages.Recyclable}%`}
                    className="h-full transition-all duration-300"
                  />
                )}
                {percentages.Residual > 0 && (
                  <div
                    style={{
                      width: `${percentages.Residual}%`,
                      backgroundColor: BIN_CATEGORIES.Residual.hex,
                    }}
                    title={`Residual (Red Bin): ${percentages.Residual}%`}
                    className="h-full transition-all duration-300"
                  />
                )}
              </>
            ) : (
              <div className="w-full h-full bg-[#E6E0D6]" />
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6660]">
            <div className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: BIN_CATEGORIES.Biodegradable.hex }}
              />
              <span>Green</span>
              <span className="tabular-nums font-semibold text-[#1B2A23]">
                {percentages.Biodegradable}%
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: BIN_CATEGORIES.Recyclable.hex }}
              />
              <span>Blue</span>
              <span className="tabular-nums font-semibold text-[#1B2A23]">
                {percentages.Recyclable}%
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: BIN_CATEGORIES.Residual.hex }}
              />
              <span>Red</span>
              <span className="tabular-nums font-semibold text-[#1B2A23]">
                {percentages.Residual}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Right 7 Columns: Three Classroom Bin Cards */}
      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
        {binCards.map((bin) => {
          const isSelected = activeFilter === bin.category;
          return (
            <button
              key={bin.category}
              type="button"
              onClick={() => onSelectCategory(bin.category)}
              className={`text-left bg-[#FFFFFF] rounded-xl border overflow-hidden transition-colors cursor-pointer flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A23] ${
                isSelected
                  ? 'border-[#1B2A23] ring-1 ring-[#1B2A23]/15'
                  : 'border-[#E6E0D6] hover:border-[#C5BDB0]'
              }`}
            >
              {/* 4px Solid Top Color Bar */}
              <div
                className="h-1 w-full shrink-0"
                style={{ backgroundColor: bin.topColor }}
              />

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-display text-lg font-semibold text-[#1B2A23]">
                      {bin.category}
                    </span>
                    <span
                      style={{
                        backgroundColor: bin.pillBg,
                        color: bin.pillText,
                      }}
                      className="px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      {bin.binLabel}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 my-3">
                    <span className="text-3xl sm:text-4xl font-bold tracking-tight text-[#1B2A23] tabular-nums">
                      {bin.count.toLocaleString()}
                    </span>
                    <span
                      style={{ color: bin.topColor }}
                      className="text-base font-bold tabular-nums"
                    >
                      {bin.pct}%
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[#5C6660] pt-3 border-t border-[#E6E0D6] leading-relaxed">
                  {bin.examples}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
