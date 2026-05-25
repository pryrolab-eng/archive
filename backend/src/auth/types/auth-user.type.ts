export type AuthUser = {
  userId: string;
  email: string;
  /** The name of the user's assigned Role (e.g. "ADMIN", "USER", or any custom role). */
  role: string;
  /** Assigned department for catalog/upload scoping; null if not assigned yet. */
  departmentId: string | null;
  sessionId?: string;
};
