export type TrendType = "positive" | "negative";

export interface StatItem {
  label: string;
  value: string;
  trend: string;
  trendType: TrendType;
}

/** Recent uploads are PDF-only in this product. */
export interface RecentDocumentItem {
  name: string;
  size: string;
  level: "High" | "Medium" | "Low";
  description: string;
}

export interface ActiveUserItem {
  name: string;
  role: string;
  status: string;
}

export interface WeeklyActivityItem {
  day: string;
  upload: number;
  download: number;
}
