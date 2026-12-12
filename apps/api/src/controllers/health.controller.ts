import { Controller, Get, Inject } from '@nestjs/common';
import { Database } from '../database';
@Controller('api/health')
export class HealthController {
  constructor(@Inject(Database) readonly db: Database) {}
  @Get() async health() {
    await this.db.connection.db!.admin().ping();
    return { status: 'ok', database: 'mongodb' };
  }
}
