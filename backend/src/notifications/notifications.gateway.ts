import { WebSocketGateway, WebSocketServer, OnGatewayConnection } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import type { NotificationResponseDto } from './dto/notification-response.dto';

@WebSocketGateway({ cors: { origin: '*' }, namespace: '/' })
export class NotificationsGateway implements OnGatewayConnection {
  @WebSocketServer()
  server: Server;

  constructor(private readonly jwtService: JwtService) {}

  handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token as string | undefined;
      if (!token) {
        client.disconnect();
        return;
      }
      const payload = this.jwtService.verify<{ sub: string; role?: string }>(token);
      const userId = payload.sub;
      void client.join(`user:${userId}`);

      // If they are an ADMIN, join the admin room for global broadcasts
      if (payload.role === 'ADMIN') {
        void client.join('role:ADMIN');
      }
    } catch {
      client.disconnect();
    }
  }

  emitToUser(userId: string, notification: NotificationResponseDto): void {
    this.server.to(`user:${userId}`).emit('notification:new', notification);
  }

  emitNotificationUpdated(
    userId: string,
    notification: NotificationResponseDto,
  ): void {
    this.server.to(`user:${userId}`).emit('notification:updated', notification);
  }
}
