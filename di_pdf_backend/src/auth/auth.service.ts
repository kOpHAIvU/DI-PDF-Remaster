import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ClientProxy } from '@nestjs/microservices';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import dayjs from 'dayjs';
import { Model } from 'mongoose';

import { comparePasswordHelper, hashPasswordHelper, hashTokenHelper } from '@/common/helpers/util';
import { User } from '@/module/user/schemas/user.schema';
import { UserService } from '@/module/user/user.service';

import {
  GOOGLE_ACCOUNT_MESSAGE,
  INVALID_RESET_LINK_MESSAGE,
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
    @Inject('EMAIL_SERVICE') private client: ClientProxy,
  ) {}

  async validateUser(gmail: string, pass: string): Promise<User | null> {
    const user = await this.userService.findByGmail(gmail);

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const isValidPassword = await comparePasswordHelper(pass, user.password);

    if (!user || !isValidPassword) return null;

    return user;
  }

  async login(loginDto: LoginDto) {
    const { gmail, password } = loginDto;

    const user = await this.userService.findByGmail(gmail);

    if (!user) throw new UnauthorizedException('Account does not exist.');

    if (user?.accountType === 'GMAIL') throw new UnauthorizedException(GOOGLE_ACCOUNT_MESSAGE);

    if (user?.isActive === false) throw new UnauthorizedException("Account isn't active yet.");

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Wrong password.');
    }

    const payload = { username: user.gmail, sub: user._id };
    return {
      access_token: this.jwtService.sign(payload),
    };
  }

  handleRegister = async (registerDto: CreateAuthDto) => {
    return await this.userService.handleRegister(registerDto);
  };

  sendLink = async (registerDto: CreateAuthDto) => {
    const user = await this.userService.findByGmail(registerDto.gmail);

    if (!user) throw new UnauthorizedException('Account does not exist.');

    if (user?.accountType === 'GMAIL') throw new UnauthorizedException(GOOGLE_ACCOUNT_MESSAGE);

    if (user.codeExpired) {
      const currentTime = new Date();
      const codeExpiryTime = new Date(user.codeExpired);

      if (currentTime > codeExpiryTime) {
        throw new UnauthorizedException('The code has expired.');
      }
    }

    // Claim the send slot atomically so double clicks / parallel requests can't bypass the cooldown.
    const now = dayjs();
    const claimed = await this.userModel.findOneAndUpdate(
      {
        _id: user._id,
        $or: [
          { lastEmailSentAt: null },
          { lastEmailSentAt: { $lte: now.subtract(RESEND_COOLDOWN_SECONDS, 'second').toDate() } },
        ],
      },
      { lastEmailSentAt: now.toDate() },
    );

    if (!claimed) {
      const availableAt = dayjs(user.lastEmailSentAt).add(RESEND_COOLDOWN_SECONDS, 'second');
      const retryAfter = Math.max(1, Math.ceil(availableAt.diff(now, 'millisecond') / 1000));
      throw new HttpException(
        { statusCode: HttpStatus.TOO_MANY_REQUESTS, message: RESEND_TOO_SOON_MESSAGE, retryAfter },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    this.client.emit('send_activation_email', {
      to: user.gmail,
      name: user.fullName ?? user.gmail,
      code: user.codeId,
    });

    // this.mailerService.sendMail({
    //   to: user.gmail,
    //   subject: 'Activate your DI-PDF account',
    //   template: 'register',
    //   context: {
    //     url: process.env.FE_URI,
    //     name: user?.fullName ?? user.gmail,
    //     activationCode: user.codeId,
    //   },
    //   attachments: [
    //     {
    //       filename: 'logo.png',
    //       path: process.cwd() + '/src/mail/assets/logo.png',
    //       cid: 'logo',
    //     },
    //   ],
    // });

    return { user };
  };

  async verifyCode(codeId: string): Promise<{ access_token: string }> {
    return await this.userService.handleActiveAccount(codeId);
  }

  /** Signed-in email/password users only. Also cancels any reset link that is still pending. */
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
      this.client.emit('send_reset_password_email', {
        to: user.gmail,
        name: user.fullName ?? user.gmail,
        token,
        minutes: RESET_TOKEN_TTL_MINUTES,
      });
    }
    return { sent: true };
  }

  /** Sets a new password from a reset link. The token works once: it is cleared in the same update. */
  async resetPassword({ token, newPassword }: ResetPasswordDto) {
    const password = await this.hashNewPassword(newPassword);
    const user = await this.userModel.findOneAndUpdate(
      { resetTokenHash: hashTokenHelper(token), resetTokenExpired: { $gt: new Date() } },
      { password, resetTokenHash: null, resetTokenExpired: null },
    );
    if (!user) throw new BadRequestException(INVALID_RESET_LINK_MESSAGE);
    return { reset: true };
  }

  /** `hashPasswordHelper` logs and returns undefined on failure; never store that as a password. */
  private async hashNewPassword(password: string) {
    const hash = await hashPasswordHelper(password);
    if (!hash) throw new InternalServerErrorException();
    return hash;
  }

  async validateGoogleUser(googleUser: GoogleUserDto) {
    const user = await this.userService.findByGmail(googleUser.gmail);

    if (user) {
      if (user.accountType != 'GMAIL') throw new Error('This account have a password');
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
