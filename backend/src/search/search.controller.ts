import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SearchService } from './search.service';

@Controller('search')
@UseGuards(JwtAuthGuard)
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  search(
    @Query('q') q: string = '',
    @Query('type') type: string = 'all',
    @Req() req: { user: { userId: string; role: string } },
  ) {
    return this.searchService.search(q.trim(), type, req.user.userId, req.user.role);
  }
}
