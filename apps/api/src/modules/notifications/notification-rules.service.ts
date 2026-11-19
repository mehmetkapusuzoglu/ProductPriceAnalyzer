import { Injectable, Logger } from '@nestjs/common';
import {
  isBelowInitial,
  isTargetHit,
  type PushNotificationPayload,
  type TrackedProduct,
} from '@ppa/shared';
import { MemoryStore } from '../../storage/memory.store';
import { QuietHoursService } from './quiet-hours.service';

@Injectable()
export class NotificationRulesService {
  private readonly logger = new Logger(NotificationRulesService.name);
  /** Deferred digests when quiet hours suppress instant push */
  readonly pendingDigest = new Map<string, PushNotificationPayload[]>();

  constructor(
    private readonly store: MemoryStore,
    private readonly quiet: QuietHoursService,
  ) {}

  evaluate(
    deviceId: string,
    product: TrackedProduct,
  ): PushNotificationPayload[] {
    const device = this.store.getOrCreateDevice(deviceId, 'android');
    const prefs = device.prefs;
    const out: PushNotificationPayload[] = [];

    if (prefs.notifyOnBelowInitial && isBelowInitial(product)) {
      out.push({
        kind: 'BELOW_INITIAL',
        productId: product.id,
        title: 'İlk fiyatın altına düştü',
        body: `${product.title} şu an ${product.currentPrice.amount.toFixed(2)} TL`,
        data: { productId: product.id, kind: 'BELOW_INITIAL' },
      });
    }

    if (prefs.notifyOnTarget && isTargetHit(product)) {
      out.push({
        kind: 'TARGET_HIT',
        productId: product.id,
        title: 'Hedef fiyata ulaşıldı',
        body: `${product.title} hedefiniz olan ${product.targetPrice!.amount.toFixed(2)} TL veya altına indi`,
        data: { productId: product.id, kind: 'TARGET_HIT' },
      });
    }

    if (this.quiet.isQuiet(prefs)) {
      if (prefs.morningDigest) {
        const queue = this.pendingDigest.get(deviceId) ?? [];
        queue.push(...out);
        this.pendingDigest.set(deviceId, queue);
        this.logger.debug(
          `Quiet hours: deferred ${out.length} push(es) for ${deviceId}`,
        );
      }
      return [];
    }

    for (const payload of out) {
      this.dispatchStub(deviceId, payload);
    }
    return out;
  }

  flushMorningDigest(deviceId: string): PushNotificationPayload | null {
    const queue = this.pendingDigest.get(deviceId) ?? [];
    this.pendingDigest.delete(deviceId);
    if (!queue.length) return null;
    const digest: PushNotificationPayload = {
      kind: 'MORNING_DIGEST',
      productId: queue[0].productId,
      title: 'Sabah fiyat özeti',
      body: `${queue.length} ürününüzde önemli fiyat değişikliği var`,
      data: { count: String(queue.length) },
    };
    this.dispatchStub(deviceId, digest);
    return digest;
  }

  /** Stub: logs intended FCM/APNs delivery */
  private dispatchStub(deviceId: string, payload: PushNotificationPayload): void {
    const device = this.store.devices.get(deviceId);
    this.logger.log(
      `[PUSH STUB] device=${deviceId} token=${device?.pushToken ?? 'none'} kind=${payload.kind} title="${payload.title}"`,
    );
  }
}
