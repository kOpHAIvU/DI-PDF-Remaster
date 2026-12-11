import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHash } from 'crypto';
import { Model, Types } from 'mongoose';

import { describeDevice } from '@/common/helpers/device';

import { MAX_KNOWN_DEVICES } from './notifications.constants';
import { NotificationsService } from './notifications.service';
import { SignInMethod } from './notifications.types';
import { NotificationType } from './schemas/notification.schema';
import { User } from '../user/schemas/user.schema';

/** Security notifications (R13): a sign-in from a new device or method, and a password change. Never throw. */
@Injectable()
export class SecurityNotifier {
  private readonly logger = new Logger(SecurityNotifier.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Remembers the device (browser, OS and sign-in method) and tells the account owner when it is new. The very first
   * sign-in of an account is remembered silently: there is nothing to compare it with.
   */
  async signedIn(userId: Types.ObjectId | string, method: SignInMethod, userAgent: string | undefined) {
    try {
      const device = describeDevice(userAgent);
      const key = createHash('sha256').update(`${method}|${device}`).digest('hex').slice(0, 32);
      const user = await this.userModel.findById(userId).select('knownDevices').lean();
      if (!user) return;
      const known = user.knownDevices ?? [];
      if (known.includes(key)) return;

      await this.userModel.updateOne(
        { _id: userId },
        { $set: { knownDevices: [...known, key].slice(-MAX_KNOWN_DEVICES) } },
      );
      if (!known.length) return;
      await this.notifications.notify({
        type: NotificationType.SECURITY_SIGN_IN,
        recipients: [userId],
        payload: { device, method },
      });
    } catch (error) {
      this.logger.warn(`Could not check a sign-in: ${String(error)}`);
    }
  }

  async passwordChanged(userId: Types.ObjectId | string) {
    await this.notifications.notify({ type: NotificationType.SECURITY_PASSWORD_CHANGED, recipients: [userId] });
  }
}
