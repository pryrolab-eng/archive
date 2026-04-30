export interface JwtPayload {
  sub: string;
  email: string;
  /** Role name embedded in the token for fast guard checks. */
  role: string;
  /** Set to true only for the short-lived MFA pending token. */
  isMfaPending?: boolean;
}
