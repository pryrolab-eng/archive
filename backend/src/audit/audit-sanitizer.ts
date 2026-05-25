const REDACTED = '[REDACTED]';

const SECRET_KEY_PATTERNS = [
  'password',
  'token',
  'secret',
  'apikey',
  'api_key',
  'authorization',
  'authheader',
  'privatekey',
  'smtp_password',
  'dropbox_access_token',
  'dropbox_refresh_token',
  'dropbox_client_secret',
  's3_secret_access_key',
  'gcs_service_account_key',
];

function isSecretKey(key: string): boolean {
  const normalized = key.replace(/[\s.-]/g, '_').toLowerCase();
  const compact = normalized.replace(/_/g, '');
  return SECRET_KEY_PATTERNS.some(
    (pattern) => normalized.includes(pattern) || compact.includes(pattern),
  );
}

export function sanitizeAuditDetails<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditDetails(item)) as T;
  }

  if (!value || typeof value !== 'object') {
    return value;
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, entryValue] of Object.entries(value)) {
    sanitized[key] = isSecretKey(key)
      ? REDACTED
      : sanitizeAuditDetails(entryValue);
  }

  return sanitized as T;
}

export { REDACTED as AUDIT_REDACTED_VALUE };
