import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://asgygestxtftprieouzo.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_vJ31pyvQXsDbGNMcZQi9UQ_azR9kJE0';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export type WasteCategory = 'Biodegradable' | 'Recyclable' | 'Residual';

export interface WasteLog {
  id: number;
  device_id: string;
  category: WasteCategory;
  confidence: number;
  created_at: string;
}

export const BIN_CATEGORIES: Record<
  WasteCategory,
  {
    hex: string;
    softTint: string;
    subtitle: string;
    guideDescription: string;
    screenGuidance: string;
    tagalogName: string;
    binLabel: string;
    binPillLabel: string;
  }
> = {
  Biodegradable: {
    hex: '#2D6A4F',
    softTint: '#EDF6F1',
    subtitle: 'Food scraps, banana peels, leaves',
    guideDescription: 'Compostable food scraps, fruit peels, and dry leaves',
    screenGuidance: 'Put in Green Bin — Food & Plant Waste',
    tagalogName: 'Nabubulok',
    binLabel: 'Green Bin',
    binPillLabel: 'Green Bin · Biodegradable',
  },
  Recyclable: {
    hex: '#1D4E89',
    softTint: '#EDF3FA',
    subtitle: 'Plastic bottles, juice boxes, paper',
    guideDescription: 'Clean plastic bottles, carton juice boxes, and paper',
    screenGuidance: 'Put in Blue Bin — Clean Plastic & Paper',
    tagalogName: 'Nareresiklo',
    binLabel: 'Blue Bin',
    binPillLabel: 'Blue Bin · Recyclable',
  },
  Residual: {
    hex: '#C85A32',
    softTint: '#FDF1EC',
    subtitle: 'Snack wrappers, straws, candy wrappers',
    guideDescription: 'Foil snack wrappers, candy wrappers, and used straws',
    screenGuidance: 'Put in Red Bin — Non-Recyclable Wrapper',
    tagalogName: 'Di-Nabubulok',
    binLabel: 'Red Bin',
    binPillLabel: 'Red Bin · Residual',
  },
};

/**
 * Normalizes any incoming category string to match the 3 classroom waste categories.
 */
export function normalizeCategory(raw: string | null | undefined): WasteCategory {
  if (!raw) return 'Residual';
  const cleaned = raw.trim().toLowerCase();
  if (cleaned.includes('bio') || cleaned.includes('compost') || cleaned.includes('nabubulok')) {
    return 'Biodegradable';
  }
  if (cleaned.includes('recyc') || cleaned.includes('nareresiklo') || cleaned.includes('bottle')) {
    return 'Recyclable';
  }
  return 'Residual';
}

/**
 * Uses the Largest Remainder Method (Hare-Niemeyer) so that the three
 * category integer percentages ALWAYS sum to exactly 100% when total > 0.
 * Never returns NaN.
 */
export function getLargestRemainderPercentages(
  bioCount: number,
  recyclableCount: number,
  residualCount: number
): { Biodegradable: number; Recyclable: number; Residual: number } {
  const safeBio = Number.isFinite(bioCount) && bioCount > 0 ? bioCount : 0;
  const safeRec = Number.isFinite(recyclableCount) && recyclableCount > 0 ? recyclableCount : 0;
  const safeRes = Number.isFinite(residualCount) && residualCount > 0 ? residualCount : 0;
  const total = safeBio + safeRec + safeRes;

  if (total <= 0) {
    return { Biodegradable: 0, Recyclable: 0, Residual: 0 };
  }

  const rawItems: { key: WasteCategory; exact: number; floored: number; remainder: number }[] = (
    [
      { key: 'Biodegradable' as WasteCategory, exact: (safeBio / total) * 100 },
      { key: 'Recyclable' as WasteCategory, exact: (safeRec / total) * 100 },
      { key: 'Residual' as WasteCategory, exact: (safeRes / total) * 100 },
    ]
  ).map((item) => {
    const floored = Math.floor(item.exact);
    return {
      ...item,
      floored,
      remainder: item.exact - floored,
    };
  });

  let remainderPoints = 100 - rawItems.reduce((sum, item) => sum + item.floored, 0);

  const sortedByRemainder = [...rawItems].sort((a, b) => b.remainder - a.remainder);
  for (let i = 0; i < sortedByRemainder.length && remainderPoints > 0; i++) {
    sortedByRemainder[i].floored += 1;
    remainderPoints -= 1;
  }

  const result = { Biodegradable: 0, Recyclable: 0, Residual: 0 };
  for (const item of sortedByRemainder) {
    result[item.key] = item.floored;
  }
  return result;
}

/**
 * Returns YYYY-MM-DD key in Asia/Manila timezone for accurate daily comparisons.
 */
export function getManilaDateKey(dateInput: Date | string): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return '1970-01-01';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Formats an ISO timestamp naturally in Philippine Time (Asia/Manila),
 * e.g., "Today at 2:15 PM", "Yesterday at 9:40 AM", or "Dec 3 · 10:12 PM".
 */
export function formatFriendlyManilaTime(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '—';

    const timePart = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);

    const now = new Date();
    const todayKey = getManilaDateKey(now);
    const yesterdayKey = getManilaDateKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));
    const logDateKey = getManilaDateKey(date);

    if (logDateKey === todayKey) {
      return `Today at ${timePart}`;
    }
    if (logDateKey === yesterdayKey) {
      return `Yesterday at ${timePart}`;
    }

    const dayMonthPart = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Manila',
      month: 'short',
      day: 'numeric',
    }).format(date);

    return `${dayMonthPart} · ${timePart}`;
  } catch {
    return '—';
  }
}

/**
 * Formats a weekday short label like "Thu", "Fri", "Sat" in Asia/Manila timezone.
 */
export function formatManilaWeekday(dateInput: Date | string): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    weekday: 'short',
  }).format(date);
}

/**
 * Formats a short date like "Dec 3" in Asia/Manila timezone.
 */
export function formatManilaShortDay(dateInput: Date | string): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

/**
 * Checks if a log arrived within the last 15 minutes ("Smart Bin Ready" vs "Standby Mode").
 */
export function isSmartBinReady(latestIsoString: string | null | undefined): boolean {
  if (!latestIsoString) return false;
  const date = new Date(latestIsoString);
  if (isNaN(date.getTime())) return false;
  const diffMs = Date.now() - date.getTime();
  return diffMs <= 15 * 60 * 1000;
}

/**
 * Downloads filtered waste logs as a clean UTF-8 CSV report for school/barangay reporting.
 */
export function downloadClassroomCsvReport(logs: WasteLog[], filterLabel = 'All'): void {
  if (logs.length === 0) return;

  const headers = ['Time (PHT)', 'RA 9003 Bin', 'Classroom Guidance Displayed'];

  const escapeCsv = (val: string) => {
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const rows = logs.map((log) => {
    const meta = BIN_CATEGORIES[log.category];
    return [
      formatFriendlyManilaTime(log.created_at),
      meta?.binPillLabel || `${log.category}`,
      meta?.screenGuidance || '',
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = getManilaDateKey(new Date());
  const slug = filterLabel.toLowerCase();
  link.href = url;
  link.setAttribute('download', `EcoLearn-Classroom-Ledger-${slug}-${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
