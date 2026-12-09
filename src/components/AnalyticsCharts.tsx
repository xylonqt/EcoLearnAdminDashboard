import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Rectangle,
} from 'recharts';
import {
  WasteLog,
  getManilaDateKey,
  formatManilaWeekday,
  formatManilaShortDay,
} from '../lib/supabase';

interface AnalyticsChartsProps {
  logs: WasteLog[];
}

interface DailySortingPoint {
  dateKey: string;
  dayName: string;
  shortDate: string;
  biodegradable: number;
  recyclable: number;
  residual: number;
  total: number;
}

interface CustomBarShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
  payload?: DailySortingPoint;
  categoryKey: 'biodegradable' | 'recyclable' | 'residual';
}

const StackedBinBarShape: React.FC<CustomBarShapeProps> = ({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  fill = '#2D6A4F',
  payload,
  categoryKey,
}) => {
  if (!payload) return <g />;

  const value = payload[categoryKey] ?? 0;
  if (value <= 0 || height <= 0 || width <= 0) {
    return <g />;
  }

  // Determine if this segment is the highest non-zero segment in that day's stack
  const isTopOfStack =
    categoryKey === 'residual'
      ? payload.residual > 0
      : categoryKey === 'recyclable'
      ? payload.recyclable > 0 && payload.residual === 0
      : payload.biodegradable > 0 &&
        payload.recyclable === 0 &&
        payload.residual === 0;

  return (
    <Rectangle
      x={x}
      y={y}
      width={width}
      height={height}
      fill={fill}
      radius={isTopOfStack ? [5, 5, 0, 0] : [0, 0, 0, 0]}
    />
  );
};

export const AnalyticsCharts: React.FC<AnalyticsChartsProps> = ({ logs }) => {
  // Build 7-day buckets in Asia/Manila time (Thu through Wed)
  const dailyData: DailySortingPoint[] = useMemo(() => {
    const buckets: DailySortingPoint[] = [];
    const bucketMap = new Map<string, DailySortingPoint>();

    const nowMs = Date.now();
    let anchorMs = nowMs;
    if (logs.length > 0) {
      const latestLogMs = new Date(logs[0].created_at).getTime();
      if (!isNaN(latestLogMs)) {
        anchorMs = Math.max(nowMs, latestLogMs);
      }
    }

    for (let i = 6; i >= 0; i--) {
      const d = new Date(anchorMs - i * 24 * 60 * 60 * 1000);
      const key = getManilaDateKey(d);
      const dayName = formatManilaWeekday(d);
      const shortDate = formatManilaShortDay(d);
      const point: DailySortingPoint = {
        dateKey: key,
        dayName,
        shortDate,
        biodegradable: 0,
        recyclable: 0,
        residual: 0,
        total: 0,
      };
      buckets.push(point);
      bucketMap.set(key, point);
    }

    for (const log of logs) {
      if (!log.created_at) continue;
      const key = getManilaDateKey(log.created_at);
      const target = bucketMap.get(key);
      if (target) {
        if (log.category === 'Biodegradable') target.biodegradable += 1;
        else if (log.category === 'Recyclable') target.recyclable += 1;
        else target.residual += 1;
        target.total += 1;
      }
    }

    return buckets;
  }, [logs]);

  const sevenDayTotal = useMemo(
    () => dailyData.reduce((sum, d) => sum + d.total, 0),
    [dailyData]
  );

  return (
    <section
      aria-label="7-Day Classroom Activity"
      className="grid grid-cols-1 lg:grid-cols-12"
    >
      <div className="col-span-12 bg-[#FFFFFF] rounded-xl border border-[#E6E0D6] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E6E0D6]">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1B2A23]">
              7-Day Classroom Activity
            </h2>
            <p className="text-sm text-[#5C6660] mt-0.5">
              Daily items sorted in Philippine Time (Asia/Manila)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#5C6660] shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2D6A4F]" />
              Biodegradable
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1D4E89]" />
              Recyclable
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C85A32]" />
              Residual
            </span>
            <span className="font-semibold text-[#1B2A23] tabular-nums pl-2 border-l border-[#E6E0D6]">
              7-Day Total: {sevenDayTotal.toLocaleString()}{' '}
              {sevenDayTotal === 1 ? 'item' : 'items'}
            </span>
          </div>
        </div>

        <div className="h-60 w-full overflow-hidden mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={dailyData}
              margin={{ top: 12, right: 12, left: -16, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#EDE8DF"
              />
              <XAxis
                dataKey="dayName"
                tick={{ fill: '#1B2A23', fontSize: 13, fontWeight: 600 }}
                axisLine={{ stroke: '#EDE8DF' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#5C6660', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#FAF7F2' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const point = payload[0].payload as DailySortingPoint;
                  return (
                    <div className="bg-[#FFFFFF] text-[#1B2A23] border border-[#E6E0D6] rounded-lg px-3.5 py-2.5 text-xs shadow-xs min-w-[175px]">
                      <div className="font-semibold text-[#1B2A23] pb-1.5 mb-1.5 border-b border-[#E6E0D6]">
                        {point.dayName} · {point.shortDate}
                      </div>
                      <div className="space-y-1 tabular-nums">
                        <div className="flex items-center justify-between gap-4">
                          <span className="inline-flex items-center gap-1.5 text-[#5C6660]">
                            <span className="w-2 h-2 rounded-full bg-[#2D6A4F]" />
                            Biodegradable
                          </span>
                          <span className="font-semibold text-[#1B2A23]">
                            {point.biodegradable}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="inline-flex items-center gap-1.5 text-[#5C6660]">
                            <span className="w-2 h-2 rounded-full bg-[#1D4E89]" />
                            Recyclable
                          </span>
                          <span className="font-semibold text-[#1B2A23]">
                            {point.recyclable}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="inline-flex items-center gap-1.5 text-[#5C6660]">
                            <span className="w-2 h-2 rounded-full bg-[#C85A32]" />
                            Residual
                          </span>
                          <span className="font-semibold text-[#1B2A23]">
                            {point.residual}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 pt-1.5 border-t border-[#E6E0D6] flex items-center justify-between gap-4 font-semibold text-[#1B2A23] tabular-nums">
                        <span>Daily Total</span>
                        <span>
                          {point.total} {point.total === 1 ? 'item' : 'items'}
                        </span>
                      </div>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="biodegradable"
                name="Biodegradable"
                stackId="bins"
                fill="#2D6A4F"
                maxBarSize={48}
                minPointSize={(value) => (Number(value ?? 0) > 0 ? 4 : 0)}
                shape={(props: unknown) => (
                  <StackedBinBarShape
                    {...(props as Omit<CustomBarShapeProps, 'categoryKey'>)}
                    categoryKey="biodegradable"
                  />
                )}
              />
              <Bar
                dataKey="recyclable"
                name="Recyclable"
                stackId="bins"
                fill="#1D4E89"
                maxBarSize={48}
                minPointSize={(value) => (Number(value ?? 0) > 0 ? 4 : 0)}
                shape={(props: unknown) => (
                  <StackedBinBarShape
                    {...(props as Omit<CustomBarShapeProps, 'categoryKey'>)}
                    categoryKey="recyclable"
                  />
                )}
              />
              <Bar
                dataKey="residual"
                name="Residual"
                stackId="bins"
                fill="#C85A32"
                maxBarSize={48}
                minPointSize={(value) => (Number(value ?? 0) > 0 ? 4 : 0)}
                shape={(props: unknown) => (
                  <StackedBinBarShape
                    {...(props as Omit<CustomBarShapeProps, 'categoryKey'>)}
                    categoryKey="residual"
                  />
                )}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
};
