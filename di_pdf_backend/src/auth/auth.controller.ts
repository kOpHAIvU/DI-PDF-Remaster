import { Controller, Get, Post, Body, UseGuards, Query, Req, Res, UseFilters, Logger, Request } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import { Public } from '@/common/decorator/customize';

import { GOOGLE_SIGNIN_ERROR } from './auth.constants';
import { AuthService } from './auth.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateAuthDto } from './dto/create-auth.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { ResendActivationDto } from './dto/resend-activation.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { SendLinkDto } from './dto/send-link.dto';
import { GoogleAuthGuard } from './guards/google-auth/google-auth.guard';
import { UnauthorizedRedirectFilter } from './passport/unauthorized-exception.filter';

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly authService: AuthService,
    private jwtService: JwtService,
  ) {}

  @Post('login')
  @Public()
  async handleLogin(@Body() loginDto: LoginDto, @Request() req) {
    return await this.authService.login(loginDto, req.headers?.['user-agent']);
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
  verifyCode(@Query() query: any) {
    return this.authService.verifyCode(query.codeId);
  }

  @Post('change-password')
  changePassword(@Request() req, @Body() body: ChangePasswordDto) {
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
  async googleCallback(@Req() req, @Res() res) {
    if (!req.user) {
      this.logger.warn('Google authentication failed, redirecting to sign in');
      return res.redirect(`${process.env.FE_URI}/auth/signin?error=${GOOGLE_SIGNIN_ERROR.FAILED}`);
    }
    const payload = {
      username: req.user.user?.gmail ? req.user.user?.gmail : req.user.newUser?.gmail,
      sub: req.user.user?._id ? req.user.user?._id : req.user.newUser?._id,
    };
    const jwt = this.jwtService.sign(payload);
    await this.authService.googleSignedIn(payload.sub, req.headers?.['user-agent']);
    res.redirect(`${process.env.FE_URI}/auth/activate?token=${jwt}`);
  }
}
