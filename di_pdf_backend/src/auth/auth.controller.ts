import { Controller, Get, Post, Body, UseGuards, Query, Req, Res, UseFilters, Logger, Request } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import { Public } from '@/common/decorator/customize';
import { AuthenticatedRequest, PublicRequest } from '@/common/types/request.types';

import { GOOGLE_SIGNIN_ERROR } from './auth.constants';
import { AuthService } from './auth.service';
import { GoogleCallbackRequest } from './auth.types';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateAuthDto } from './dto/create-auth.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { ResendActivationDto } from './dto/resend-activation.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { SendLinkDto } from './dto/send-link.dto';
import { GoogleAuthGuard } from './guards/google-auth/google-auth.guard';
import { UnauthorizedRedirectFilter } from './passport/unauthorized-exception.filter';

import type { Response } from 'express';

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly authService: AuthService,
    private jwtService: JwtService,
  ) {}

  @Post('login')
  @Public()
  async handleLogin(@Body() loginDto: LoginDto, @Request() req: PublicRequest) {
    return await this.authService.login(loginDto, req.headers['user-agent']);
  }

  @Post('register')
  @Public()
  register(@Body() registerDto: CreateAuthDto) {
    return this.authService.handleRegister(registerDto);
  }

  @Post('send-link')
  @Public()
  sendLink(@Body() dto: SendLinkDto) {
    return this.authService.sendLink(dto.gmail);
  }

  @Post('resend-activation')
  @Public()
  resendActivation(@Body() dto: ResendActivationDto) {
    return this.authService.resendActivation(dto.codeId);
  }

  @Post('verify-code')
  @Public()
  verifyCode(@Query('codeId') codeId: unknown) {
    // A repeated `codeId` arrives as an array: answer it like any other invalid link.
    return this.authService.verifyCode(typeof codeId === 'string' ? codeId : '');
  }

  @Post('change-password')
  changePassword(@Request() req: AuthenticatedRequest, @Body() body: ChangePasswordDto) {
    return this.authService.changePassword(req.user._id, body);
  }

  @Post('forgot-password')
  @Public()
  forgotPassword(@Body() body: ForgotPasswordDto) {
    return this.authService.forgotPassword(body);
  }

  @Post('reset-password')
  @Public()
  resetPassword(@Body() body: ResetPasswordDto) {
    return this.authService.resetPassword(body);
  }

  @Get('google/login')
  @Public()
  @UseGuards(GoogleAuthGuard)
  googleLogin() {
    // GoogleAuthGuard redirects to Google before this handler runs.
  }

  @Get('google/callback')
  @Public()
  @UseGuards(GoogleAuthGuard)
  @UseFilters(UnauthorizedRedirectFilter)
  async googleCallback(@Req() req: GoogleCallbackRequest, @Res() res: Response) {
    const account = req.user?.user ?? req.user?.newUser;
    if (!account) {
      this.logger.warn('Google authentication failed, redirecting to sign in');
      return res.redirect(`${process.env.FE_URI}/auth/signin?error=${GOOGLE_SIGNIN_ERROR.FAILED}`);
    }
    const payload = { username: account.gmail, sub: account._id };
    const jwt = this.jwtService.sign(payload);
    await this.authService.googleSignedIn(payload.sub, req.headers['user-agent']);
    res.redirect(`${process.env.FE_URI}/auth/activate?token=${jwt}`);
  }
}
