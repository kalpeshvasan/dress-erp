import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { SignupDto, LoginDto } from './dto';
@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}
  // Restrict or disable public signup before deploying to production.
  @Post('signup') signup(@Body() dto: SignupDto) { return this.auth.signup(dto); }
  @Post('login') login(@Body() dto: LoginDto) { return this.auth.login(dto); }
}
