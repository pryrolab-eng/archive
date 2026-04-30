import { Controller, Get, Patch, Param, Query, Req, UseGuards, Body } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { NotificationsService } from './notifications.service';
import { GetNotificationsDto } from './dto/get-notifications.dto';
import { UpdateNotificationPreferenceDto } from './dto/notification-preference.dto';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  findForUser(
    @Req() req: { user: { userId: string } },
    @Query() query: GetNotificationsDto,
  ) {
    return this.notificationsService.findForUser(req.user.userId, query.page, query.limit);
  }

  @Get('unread-count')
  async getUnreadCount(@Req() req: { user: { userId: string } }) {
    const count = await this.notificationsService.getUnreadCount(req.user.userId);
    return { count };
  }

  @Patch('read-all')
  markAllAsRead(@Req() req: { user: { userId: string } }) {
    return this.notificationsService.markAllAsRead(req.user.userId);
  }

  @Patch(':id/read')
  markAsRead(
    @Param('id') id: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.notificationsService.markAsRead(id, req.user.userId);
  }

  @Get('preferences')
  getPreferences(@Req() req: { user: { userId: string } }) {
    return this.notificationsService.getPreferences(req.user.userId);
  }

  @Patch('preferences/:type')
  updatePreference(
    @Param('type') type: string,
    @Body() body: UpdateNotificationPreferenceDto,
    @Req() req: { user: { userId: string } },
  ) {
    return this.notificationsService.updatePreference(req.user.userId, body.type, body.enabled);
  }
}
