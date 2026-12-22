import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'crypto';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';
import {
  ForgotPasswordDto,
  LoginDto,
  ResetPasswordDto,
  SignupDto,
} from './dto';
import * as bcrypt from 'bcrypt';

const genericResetMessage =
  'If an account exists for this email, you will receive a password reset link.';
const resetTokenLifetime = 30 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
  ) {}

  async signup(dto: SignupDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) throw new ConflictException('Email already registered');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        passwordHash,
        role: dto.role,
      },
      select: { id: true, name: true, email: true, role: true },
    });
    return {
      user,
      accessToken: this.jwt.sign({
        sub: user.id,
        email: user.email,
        role: user.role,
      }),
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    return {
      user: safeUser,
      accessToken: this.jwt.sign({
        sub: user.id,
        email: user.email,
        role: user.role,
      }),
    };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const { transporter, from } = this.createMailTransporter();
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) return { message: genericResetMessage };

    const token = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + resetTokenLifetime);
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpires: expiresAt,
      },
    });

    const resetUrl = new URL(
      '/reset-password',
      process.env.FRONTEND_URL || 'http://localhost:3000',
    );
    resetUrl.searchParams.set('token', token);

    try {
      await transporter.sendMail({
        from,
        to: user.email,
        subject: 'Reset your Dress ERP password',
        text: `Use this link within 30 minutes to reset your password: ${resetUrl}\nIf you did not request this, you can ignore this email.`,
        html: `<p>Use the link below within 30 minutes to reset your Dress ERP password:</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
      });
    } catch (cause) {
      await this.prisma.user.updateMany({
        where: { id: user.id, passwordResetTokenHash: tokenHash },
        data: { passwordResetTokenHash: null, passwordResetExpires: null },
      });
      this.logger.error(
        'Password reset email delivery failed',
        cause instanceof Error ? cause.stack : undefined,
      );
      throw new ServiceUnavailableException(
        'Unable to send a password reset email right now',
      );
    }

    return { message: genericResetMessage };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = createHash('sha256').update(dto.token).digest('hex');
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const result = await this.prisma.user.updateMany({
      where: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpires: { gt: new Date() },
      },
      data: {
        passwordHash,
        passwordResetTokenHash: null,
        passwordResetExpires: null,
      },
    });

    if (result.count !== 1) {
      throw new BadRequestException('Password reset link is invalid or expired');
    }
    return { message: 'Password has been reset. You can now sign in.' };
  }

  private createMailTransporter() {
    const host = process.env.SMTP_HOST?.trim();
    const port = Number(process.env.SMTP_PORT);
    const user = process.env.SMTP_USER?.trim();
    const password = process.env.SMTP_PASSWORD;
    const from = process.env.SMTP_FROM?.trim();

    if (
      !host ||
      !Number.isInteger(port) ||
      port < 1 ||
      !user ||
      !password ||
      !from
    ) {
      throw new ServiceUnavailableException(
        'Password reset email is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM in backend/.env, then restart the backend.',
      );
    }

    return {
      transporter: nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass: password },
      }),
      from,
    };
  }
}
