import { Controller, Get, Logger } from '@nestjs/common';
import { AppService } from './app.service';

const BOOT_TIME = new Date().toISOString();

@Controller()
export class AppController {
  private readonly logger = new Logger(AppController.name);

  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  getHealth() {
    const uptimeSeconds = Math.floor(process.uptime());
    this.logger.log(`Health check received - uptime=${uptimeSeconds}s`);

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptimeSeconds,
      bootTime: BOOT_TIME,
      pid: process.pid,
    };
  }
}

