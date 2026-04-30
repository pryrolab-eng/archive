import { SystemPermission } from "@/lib/types";

// Maps each nav href to its required permission (undefined = always visible)
export const NAV_PERMISSION_MAP: Record<string, SystemPermission | undefined> = {
  "/dashboard":  undefined,
  "/documents":  "DOCUMENT_VIEW",
  "/uploads":    "DOCUMENT_CREATE",
  "/categories": "CATEGORY_VIEW",
  "/workflows":  "ACCESS_REQUEST_VIEW",
  "/users":      "USER_VIEW",
  "/settings":   undefined,
};

// Maps each protected route to its required permission
export const ROUTE_PERMISSION_MAP: Record<string, SystemPermission> = {
  "/documents":  "DOCUMENT_VIEW",
  "/uploads":    "DOCUMENT_CREATE",
  "/categories": "CATEGORY_VIEW",
  "/workflows":  "ACCESS_REQUEST_VIEW",
  "/users":      "USER_VIEW",
};
