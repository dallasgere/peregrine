import { query } from '@anthropic-ai/claude-agent-sdk';
import { Injectable } from '@nestjs/common';
import * as path from 'path';

const PLAYWRIGHT_MCP_CLI = path.resolve('node_modules/@playwright/mcp/cli.js');

@Injectable()
export class AgentService {
  /**
   * Runs a Claude agent with access to Playwright browser tools via the
   * @playwright/mcp MCP server. The agent can navigate pages, click, type,
   * take screenshots, and more.
   *
   * @param prompt - The task prompt to send to the agent
   * @returns The agent's final text result
   */
  async runBrowserAgent(prompt: string): Promise<string> {
    const q = query({
      prompt,
      options: {
        mcpServers: {
          playwright: {
            command: 'node',
            args: [
              PLAYWRIGHT_MCP_CLI,
              '--headless',
              '--no-sandbox',
              '--isolated',
            ],
          },
        },
        // No interactive permission prompts — this runs headlessly in Docker
        permissionMode: 'bypassPermissions',
        allowDangerouslySkipPermissions: true,
      },
    });

    for await (const message of q) {
      if (message.type === 'result') {
        if (message.subtype === 'success') {
          return message.result;
        }
        const errors = (message as { errors?: string[] }).errors ?? [];
        throw new Error(`Agent failed: ${errors.join(', ')}`);
      }
    }

    throw new Error('Agent query ended without a result message');
  }
}
