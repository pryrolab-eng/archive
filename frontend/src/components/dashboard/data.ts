import type {
  ActiveUserItem,
  RecentDocumentItem,
  StatItem,
  WeeklyActivityItem,
} from "@/components/dashboard/types";

export const stats: StatItem[] = [
  {
    label: "Total Folders",
    value: "9",
    trend: "+2 this week",
    trendType: "positive",
  },
  {
    label: "Total Files",
    value: "120",
    trend: "+5 this week",
    trendType: "positive",
  },
  {
    label: "Pending Approvals",
    value: "6",
    trend: "-1 this week",
    trendType: "negative",
  },
];

export const recentDocuments: RecentDocumentItem[] = [
  {
    name: "Finanzamt_Beispiel.pdf",
    size: "4.5 MB",
    level: "High",
    description:
      "The document provides an overview of tax filing procedures for residents in Germany. It includes sample tax forms with explanatory annotations, deadlines for quarterly and annual submissions, and links to official guidance from the tax office.",
  },
  {
    name: "Archive_export.pdf",
    size: "4.5 MB",
    level: "Medium",
    description:
      "Exported PDF bundle of project summaries and reference tables. Suitable for sharing with stakeholders who need a read-only snapshot of the latest approved content.",
  },
  {
    name: "Design_notes.pdf",
    size: "4.5 MB",
    level: "Low",
    description:
      "Working notes from the product design review: typography scale, spacing tokens, and component states. Sections marked draft may change before the next release.",
  },
];

export const activeUsers: ActiveUserItem[] = [
  { name: "Cody Fisher", role: "Admin", status: "now" },
  { name: "Arlene McCoy", role: "Viewer", status: "5 min ago" },
  { name: "Floyd Miles", role: "Editor", status: "30 min ago" },
  { name: "Jenny Wilson", role: "Moderator", status: "1 hr ago" },
];

export const weeklyActivity: WeeklyActivityItem[] = [
  { day: "Mon", upload: 22, download: 30 },
  { day: "Tue", upload: 21, download: 30 },
  { day: "Wed", upload: 22, download: 31 },
  { day: "Thu", upload: 23, download: 29 },
  { day: "Fri", upload: 22, download: 33 },
  { day: "Sat", upload: 22, download: 30 },
  { day: "Sun", upload: 22, download: 31 },
];
