import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { UsersService } from '../../users/users.service';

/**
 * Interceptor to refresh the user's lastLogin timestamp on active requests.
 * Throttled to once every 5 minutes per user session to optimize DB performance.
 */
@Injectable()
export class UserActivityInterceptor implements NestInterceptor {
  // Simple in-memory cache for throttling (reset on app restart)
  private readonly activityCache = new Map<string, number>();
  private readonly THROTTLE_MS = 5 * 60 * 1000; // 5 minutes

  constructor(private readonly usersService: UsersService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // Only process if we have an authenticated user and it's not an internal/system call
    if (user?.sub) {
      const now = Date.now();
      const lastUpdate = this.activityCache.get(user.sub) || 0;

      if (now - lastUpdate > this.THROTTLE_MS) {
        // Update the timestamp in the background (fire and forget)
        this.updateUserActivity(user.sub, now).catch(() => {
          // Silent catch to prevent request failure due to session heartbeat issues
        });
      }
    }

    return next.handle();
  }

  private async updateUserActivity(userId: string, timestamp: number) {
    await this.usersService.update(userId, { lastLogin: new Date(timestamp) });
    this.activityCache.set(userId, timestamp);
  }
}
