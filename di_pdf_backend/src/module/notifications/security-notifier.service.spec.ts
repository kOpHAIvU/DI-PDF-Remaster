import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';

import { NotificationsService } from './notifications.service';
import { NotificationType } from './schemas/notification.schema';
import { SecurityNotifier } from './security-notifier.service';
import { User } from '../user/schemas/user.schema';

const userId = new Types.ObjectId();
const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

describe('SecurityNotifier', () => {
  let notifier: SecurityNotifier;
  let userModel: { findById: jest.Mock; updateOne: jest.Mock };
  let notifications: { notify: jest.Mock };
  const known = (devices: string[]) =>
    userModel.findById.mockReturnValue({ select: () => ({ lean: () => Promise.resolve({ knownDevices: devices }) }) });

  beforeEach(async () => {
    userModel = { findById: jest.fn(), updateOne: jest.fn().mockResolvedValue({}) };
    notifications = { notify: jest.fn().mockResolvedValue(undefined) };
    const module = await Test.createTestingModule({
      providers: [
        SecurityNotifier,
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: NotificationsService, useValue: notifications },
      ],
    }).compile();
    notifier = module.get(SecurityNotifier);
  });

  it('remembers the first device silently', async () => {
    known([]);
    await notifier.signedIn(userId, 'password', CHROME);
    expect(userModel.updateOne).toHaveBeenCalled();
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('tells the owner about a new device, and only once', async () => {
    known(['other']);
    await notifier.signedIn(userId, 'password', CHROME);
    expect(notifications.notify).toHaveBeenCalledWith({
      type: NotificationType.SECURITY_SIGN_IN,
      recipients: [userId],
      payload: { device: 'Chrome on Windows', method: 'password' },
    });
    const saved = userModel.updateOne.mock.calls[0][1].$set.knownDevices as string[];

    notifications.notify.mockClear();
    known(saved);
    await notifier.signedIn(userId, 'password', CHROME);
    expect(notifications.notify).not.toHaveBeenCalled();
  });

  it('never throws into sign-in', async () => {
    userModel.findById.mockImplementation(() => {
      throw new Error('db down');
    });
    await expect(notifier.signedIn(userId, 'google', CHROME)).resolves.toBeUndefined();
  });
});
