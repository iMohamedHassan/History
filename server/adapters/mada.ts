import type { LearningEvent, UserProfile } from '../../shared/types';

/**
 * Clean abstraction layer for future MadaAcademy.org mounting.
 * In standalone mode, learning events are recorded locally WITHOUT creating
 * any fake Coin/XP economy or fabricated balances.
 */

export interface AuthAdapter {
  provider: 'standalone_local' | 'mada_sso';
  resolveUser(token: string | undefined): UserProfile | null;
}

export interface NotificationAdapter {
  send(userId: string, title: string, message: string): Promise<void>;
}

export interface LearningEventAdapter {
  enabled: boolean;
  mode: 'standalone_local' | 'connected';
  emit(event: LearningEvent): Promise<{ forwarded: boolean }>;
}

export class StandaloneNotificationAdapter implements NotificationAdapter {
  async send(_userId: string, _title: string, _message: string): Promise<void> {
    // Standalone mode: notifications stay internal to the learning module.
  }
}

export class MadaRewardsEventAdapter implements LearningEventAdapter {
  readonly enabled: boolean;
  readonly mode: 'standalone_local' | 'connected';

  constructor() {
    this.enabled = process.env.MADA_REWARDS_ADAPTER_ENABLED === 'true';
    this.mode = this.enabled ? 'connected' : 'standalone_local';
  }

  async emit(_event: LearningEvent): Promise<{ forwarded: boolean }> {
    if (!this.enabled) {
      return { forwarded: false };
    }
    // Future integration hook: forward verified learning event payload to MadaAcademy's
    // existing reward engine via authenticated server-to-server webhook.
    // Intentionally does NOT calculate Coins/XP inside the learning module.
    return { forwarded: false };
  }
}

export const notificationAdapter = new StandaloneNotificationAdapter();
export const learningEventAdapter = new MadaRewardsEventAdapter();
