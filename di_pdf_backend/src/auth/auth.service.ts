import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import dayjs from 'dayjs';
import { Model, Types } from 'mongoose';

import { comparePasswordHelper, hashPasswordHelper, hashTokenHelper } from '@/common/helpers/util';
import { EmailQueue } from '@/mail/email-queue.service';
import { EMAIL_PATTERN } from '@/mail/email.constants';
import { AccessTokensService } from '@/module/access-tokens/access-tokens.service';
import { SIGN_IN_METHOD } from '@/module/notifications/notifications.constants';
import { SecurityNotifier } from '@/module/notifications/security-notifier.service';
import { User } from '@/module/user/schemas/user.schema';
import { UserService } from '@/module/user/user.service';
import { ActivationResult } from '@/module/user/user.types';

import {
  ACTIVATION_CODE_TTL_MINUTES,
  GOOGLE_ACCOUNT_MESSAGE,
  INVALID_ACTIVATION_MESSAGE,
  INVALID_CREDENTIALS_MESSAGE,
  INVALID_RESET_LINK_MESSAGE,
  PASSWORD_ACCOUNT_MESSAGE,
  RESEND_COOLDOWN_SECONDS,
  RESEND_TOO_SOON_MESSAGE,
  RESET_TOKEN_BYTES,
  RESET_TOKEN_TTL_MINUTES,
  SAME_PASSWORD_MESSAGE,
  WRONG_CURRENT_PASSWORD_MESSAGE,
} from './auth.constants';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateAuthDto } from './dto/create-auth.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { GoogleUserDto } from './dto/google-user.dto';
import { LoginDto } from './dto/login.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@Injectable()
export class AuthService {
  constructor(
    private userService: UserService,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private jwtService: JwtService,
    private readonly emailQueue: EmailQueue,
    private readonly security: SecurityNotifier,
    private readonly accessTokens: AccessTokensService,
  ) {}

  async validateUser(gmail: string, pass: string): Promise<User | null> {
    const user = await this.userService.findByGmail(gmail);
    if (!user?.password) return null;

    const isValidPassword = await comparePasswordHelper(pass, user.password);
    return isValidPassword ? user : null;
  }

  /**
   * Unknown email and wrong password get the same 401 (`INVALID_CREDENTIALS_MESSAGE`), and "not active yet" is only
   * told to someone who knows the password, so the answer never reveals whether an email is registered.
   */
  async login(loginDto: LoginDto, userAgent?: string) {
    const { gmail, password } = loginDto;

    const user = await this.userService.findByGmail(gmail);

    if (!user) throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);

    if (user.accountType === 'GMAIL') throw new UnauthorizedException(GOOGLE_ACCOUNT_MESSAGE);

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);

    if (user.isActive === false) throw new UnauthorizedException("Account isn't active yet.");

    await this.security.signedIn(user._id, SIGN_IN_METHOD.PASSWORD, userAgent);
    const payload = { username: user.gmail, sub: user._id };
    return {
      access_token: this.jwtService.sign(payload),
    };
  }

  handleRegister = async (registerDto: CreateAuthDto) => {
    return await this.userService.handleRegister(registerDto);
  };

  /** Resend from the "Check your email" page after sign-up. Only names the address, never the code. */
  sendLink = async (gmail: string) => {
    const user = await this.userService.findByGmail(gmail);

    if (!user) throw new UnauthorizedException('Account does not exist.');

    if (user?.accountType === 'GMAIL') throw new UnauthorizedException(GOOGLE_ACCOUNT_MESSAGE);

    if (user.isActive) throw new BadRequestException('Account is already active.');

    await this.sendActivationEmail(user);

    return { gmail: user.gmail };
  };

  /**
   * Resend from an activation link that has expired (screen 11 in the login-flow wireframe). The `codeId` came
   * from the user's inbox, so it is enough to identify them; the reply names the address so the page can say
   * where the new email went. Never returns the code itself.
   */
  resendActivation = async (codeId: string) => {
    const user = await this.userModel.findOne({ codeId });

    if (!user || user.isActive) throw new BadRequestException(INVALID_ACTIVATION_MESSAGE);

    await this.sendActivationEmail(user);

    return { gmail: user.gmail };
  };

  /**
   * Emails the activation link again and restarts its expiry. The cooldown slot is claimed atomically, so double
   * clicks or parallel requests can't bypass it (429 with `retryAfter` when too soon). The code stays the same,
   * so a link the user already has works again too.
   */
  private async sendActivationEmail(user: User & { _id: unknown }) {
    const now = dayjs();
    const claimed = await this.userModel.findOneAndUpdate(
      {
        _id: user._id,
        $or: [
          { lastEmailSentAt: null },
          { lastEmailSentAt: { $lte: now.subtract(RESEND_COOLDOWN_SECONDS, 'second').toDate() } },
        ],
      },
      {
        lastEmailSentAt: now.toDate(),
        codeExpired: now.add(ACTIVATION_CODE_TTL_MINUTES, 'minute').toDate(),
      },
    );

    if (!claimed) {
      const availableAt = dayjs(user.lastEmailSentAt).add(RESEND_COOLDOWN_SECONDS, 'second');
      const retryAfter = Math.max(1, Math.ceil(availableAt.diff(now, 'millisecond') / 1000));
      throw new HttpException(
        { statusCode: HttpStatus.TOO_MANY_REQUESTS, message: RESEND_TOO_SOON_MESSAGE, retryAfter },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    this.emailQueue.send(EMAIL_PATTERN.ACTIVATION, {
      to: user.gmail,
      name: user.fullName ?? user.gmail,
      code: user.codeId ?? '',
    });
  }

  async verifyCode(codeId: string): Promise<ActivationResult> {
    return await this.userService.handleActiveAccount(codeId);
  }

  /**
   * Signed-in email/password users only. Also cancels any reset link that is still pending and revokes every access
   * token, since people change a password when they fear a leak.
   */
  async changePassword(userId: string, { currentPassword, newPassword }: ChangePasswordDto) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new UnauthorizedException('Account does not exist.');
    if (user.accountType === 'GMAIL') throw new BadRequestException(GOOGLE_ACCOUNT_MESSAGE);

    if (!(await comparePasswordHelper(currentPassword, user.password))) {
      throw new BadRequestException(WRONG_CURRENT_PASSWORD_MESSAGE);
    }
    if (currentPassword === newPassword) throw new BadRequestException(SAME_PASSWORD_MESSAGE);

    user.password = await this.hashNewPassword(newPassword);
    user.resetTokenHash = null;
    user.resetTokenExpired = null;
    await user.save();
    await this.accessTokens.revokeAll(user._id);
    await this.security.passwordChanged(user._id);
    return { changed: true };
  }

  /**
   * Emails a single-use reset link to an active email/password account. The answer is the same whether or not
   * the account exists, is a Google account or is in the 60 s cooldown, so it can't be used to find accounts.
   * The cooldown slot and the new token are claimed in one atomic update.
   */
  async forgotPassword({ gmail }: ForgotPasswordDto) {
    const now = dayjs();
    const token = randomBytes(RESET_TOKEN_BYTES).toString('hex');

    const user = await this.userModel.findOneAndUpdate(
      {
        gmail,
        accountType: { $ne: 'GMAIL' },
        isActive: true,
        $or: [
          { lastResetEmailAt: null },
          { lastResetEmailAt: { $lte: now.subtract(RESEND_COOLDOWN_SECONDS, 'second').toDate() } },
        ],
      },
      {
        resetTokenHash: hashTokenHelper(token),
        resetTokenExpired: now.add(RESET_TOKEN_TTL_MINUTES, 'minute').toDate(),
        lastResetEmailAt: now.toDate(),
      },
    );

    if (user) {
      this.emailQueue.send(EMAIL_PATTERN.RESET_PASSWORD, {
        to: user.gmail,
        name: user.fullName ?? user.gmail,
        token,
        minutes: RESET_TOKEN_TTL_MINUTES,
      });
    }
    return { sent: true };
  }

  /**
   * Sets a new password from a reset link. The token works once: it is cleared in the same update. Access tokens are
   * revoked, as on a password change.
   */
  async resetPassword({ token, newPassword }: ResetPasswordDto) {
    const password = await this.hashNewPassword(newPassword);
    const user = await this.userModel.findOneAndUpdate(
      { resetTokenHash: hashTokenHelper(token), resetTokenExpired: { $gt: new Date() } },
      { password, resetTokenHash: null, resetTokenExpired: null },
    );
    if (!user) throw new BadRequestException(INVALID_RESET_LINK_MESSAGE);
    await this.accessTokens.revokeAll(user._id);
    await this.security.passwordChanged(user._id);
    return { reset: true };
  }

  /** `hashPasswordHelper` logs and returns undefined on failure; never store that as a password. */
  private async hashNewPassword(password: string) {
    const hash = await hashPasswordHelper(password);
    if (!hash) throw new InternalServerErrorException();
    return hash;
  }

  /** A Google sign-in finished (the callback): the new-device check, like `login` does for passwords. */
  async googleSignedIn(userId: Types.ObjectId | string | undefined, userAgent: string | undefined) {
    if (userId) await this.security.signedIn(userId, SIGN_IN_METHOD.GOOGLE, userAgent);
  }

  async validateGoogleUser(googleUser: GoogleUserDto) {
    const user = await this.userService.findByGmail(googleUser.gmail);

    if (user) {
      if (user.accountType != 'GMAIL') throw new Error(PASSWORD_ACCOUNT_MESSAGE);
      const payload = { username: user.gmail, sub: user._id };

      return {
        user: user,
        access_token: this.jwtService.sign(payload),
      };
    }

    const newUser = await this.userModel.create({
      gmail: googleUser.gmail,
      fullName: googleUser.fullName,
      accountType: 'GMAIL',
      isActive: true,
      usedStorage: 0,
    });

    return {
      newUser,
      access_token: this.jwtService.sign({ username: newUser.gmail, sub: newUser._id }),
    };
  }
}
