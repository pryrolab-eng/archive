import { Shield, Lock, Users } from "lucide-react";

import { Category, Document, Classification, User } from "./types";

export const CLASSIFICATIONS = [
  {
    id: "INTERNAL",
    label: "Internal",
    description: "Accessible to all logged-in users.",
    icon: Users,
    color: "text-blue-600",
    bg: "bg-blue-50",
  },
  {
    id: "RESTRICTED",
    label: "Restricted",
    description: "Requires explicit approval (access request).",
    icon: Shield,
    color: "text-amber-600",
    bg: "bg-amber-50",
  },
  {
    id: "CONFIDENTIAL",
    label: "Confidential",
    description: "Only specific users or roles can access.",
    icon: Lock,
    color: "text-red-600",
    bg: "bg-red-50",
  },
] as const;

export const DEFAULT_CATEGORIES: Category[] = [];

export const MOCK_DOCUMENTS: any[] = [];

export const MOCK_USERS: any[] = [];
