import { Module } from '@nestjs/common';
import { AuthModule } from './modules/auth/auth.module';
import { ProductsModule } from './modules/products/products.module';
import { PricesModule } from './modules/prices/prices.module';
import { WatchlistModule } from './modules/watchlist/watchlist.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AdaptersModule } from './modules/adapters/adapters.module';
import { WorkersModule } from './modules/workers/workers.module';
import { StorageModule } from './storage/storage.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    StorageModule,
    AuthModule,
    ProductsModule,
    PricesModule,
    WatchlistModule,
    NotificationsModule,
    AdaptersModule,
    WorkersModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
