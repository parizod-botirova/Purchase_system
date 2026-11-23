import { Module } from '@nestjs/common';
import { NotificationsController } from './controllers/notifications.controller.js';
import { NotificationsRepository } from './repositories/notifications.repository.js';
import { NotificationsService } from './services/notifications.service.js';
import { NotificationSubscriber } from './subscribers/notification.subscriber.js';

/** Module 04 (notification): own-scoped in-app feed + the `notify` fan-out that FEAT-07/08
 * call to create rows for the Part B §5b triggers. CoreModule (global) provides DATA_SOURCE
 * and the transactional OutboxRepository. */
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationsRepository, NotificationSubscriber],
  exports: [NotificationsService],
})
export class NotificationModule {}
