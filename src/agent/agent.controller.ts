import { Body, Controller, Post } from '@nestjs/common';
import { AgentService } from './agent.service';

class RunAgentDto {
  prompt: string;
}

@Controller('agent')
export class AgentController {
  constructor(private readonly agentService: AgentService) {}

  @Post('browser')
  runBrowserAgent(@Body() body: RunAgentDto): Promise<string> {
    return this.agentService.runBrowserAgent(body.prompt);
  }

  @Post('code')
  runCodeAgent(@Body() body: RunAgentDto): Promise<string> {
    return this.agentService.runCodeAgent(body.prompt);
  }

  @Post('full')
  runFullAgent(@Body() body: RunAgentDto): Promise<string> {
    return this.agentService.runFullAgent(body.prompt);
  }
}
