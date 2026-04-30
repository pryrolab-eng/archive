import { join, isAbsolute } from 'path';

/**
 * Resolves the base storage directory from the STORAGE_PATH env variable.
 *
 * Scenarios:
 *   - Not set              → <cwd>/uploads          (default, same server)
 *   - Absolute path        → /mnt/nas/archive        (external/mounted drive)
 *   - Relative path        → <cwd>/<path>            (relative to app root)
 *
 * Sub-directories:
 *   - documents/           → uploaded document files
 *   - avatars/             → user avatar images
 *   - temp/                → in-progress uploads (cleaned after move)
 */
export function getStorageBasePath(): string {
  const env = process.env.STORAGE_PATH;
  if (!env) return join(process.cwd(), 'uploads');
  if (isAbsolute(env)) return env;
  return join(process.cwd(), env);
}

export function getDocumentsPath(): string {
  return join(getStorageBasePath(), 'documents');
}

export function getAvatarsPath(): string {
  return join(getStorageBasePath(), 'avatars');
}

export function getTempPath(): string {
  return join(getStorageBasePath(), 'temp');
}
