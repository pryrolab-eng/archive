import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
/** Restrict a route to users whose Role name matches one of the provided strings. */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
