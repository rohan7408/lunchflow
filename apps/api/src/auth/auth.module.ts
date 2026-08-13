import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';

import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { parseTtlMs } from './token.util';
import { TokensService } from './tokens.service';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_ACCESS_SECRET');
        if (
          process.env.NODE_ENV === 'production' &&
          (!secret || secret.includes('change-me'))
        ) {
          throw new Error(
            'JWT_ACCESS_SECRET must be set to a secure secret value in production.',
          );
        }
        return {
          secret: secret || 'dev-only-change-me',
          signOptions: {
            expiresIn:
              parseTtlMs(config.get<string>('JWT_ACCESS_TTL', '15m')) / 1000,
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, TokensService, PasswordService, JwtStrategy],
  exports: [AuthService, PasswordService],
})
export class AuthModule {}
