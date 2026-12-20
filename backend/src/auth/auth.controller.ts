import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
  UnauthorizedException,
} from "@nestjs/common";

import type { Request, Response } from "express";
import { AuthGuard } from "@nestjs/passport";

import { AuthService } from "./auth.service";
import { LoginDto } from "./dto/login.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { ForgotPasswordDto } from "./dto/forgot-password.dto";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  private readonly COOKIE = "refresh_token";

  private readonly cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/api/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };

  @Post("login")
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { refreshToken, ...result } = await this.auth.login(
      dto.email,
      dto.password,
      dto.role,
    );

    res.cookie(this.COOKIE, refreshToken, this.cookieOptions);

    return result;
  }

  @Post("refresh")
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const raw = req.cookies?.[this.COOKIE];

    if (!raw) {
      throw new UnauthorizedException();
    }

    const { accessToken, refreshToken } = await this.auth.refresh(raw);

    res.cookie(this.COOKIE, refreshToken, this.cookieOptions);

    return { accessToken };
  }

  @Post("logout")
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.[this.COOKIE]);

    res.clearCookie(this.COOKIE, {
      path: this.cookieOptions.path,
      secure: this.cookieOptions.secure,
      sameSite: this.cookieOptions.sameSite,
      httpOnly: this.cookieOptions.httpOnly,
    });

    return { ok: true };
  }

  @UseGuards(AuthGuard("jwt"))
  @Get("me")
  me(@Req() req: Request) {
    return req.user;
  }

  @Post("forgot-password")
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.auth.forgotPassword(dto.email);

    return {
      message: "Si ce compte existe, un email a été envoyé.",
    };
  }

  @Post("reset-password")
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { refreshToken, ...result } = await this.auth.resetPassword(
      dto.token,
      dto.password,
    );

    res.cookie(this.COOKIE, refreshToken, this.cookieOptions);

    return result;
  }
}
