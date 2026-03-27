import { type McpServerConfig, query } from '@anthropic-ai/claude-agent-sdk';
import { Injectable } from '@nestjs/common';
import * as path from 'path';

const PLAYWRIGHT_MCP_CLI = path.resolve('node_modules/@playwright/mcp/cli.js');

@Injectable()
export class AgentService {
  /**
   * Runs a Claude agent with access to Playwright browser tools via the
   * @playwright/mcp MCP server. The agent can navigate pages, click, type,
   * take screenshots, and more.
   */
  async runBrowserAgent(prompt: string): Promise<string> {
    return await this.runAgent(prompt, {
      browser: true,
      code: false,
    });
  }

  /**
   * Runs a Claude agent with access to Claude Code's built-in tools (Bash,
   * Read, Edit, Glob, Grep, Write, etc.) and the gh CLI for GitHub operations.
   *
   * The agent can:
   *  - Clone repos and run code locally via Bash
   *  - Read and edit files
   *  - Run git commands (checkout, commit, push, etc.)
   *  - Create branches and open PRs via the gh CLI
   *  - Search GitHub code, issues, and pull requests
   *
   * Requires GITHUB_TOKEN in the environment.
   */
  async runCodeAgent(prompt: string): Promise<string> {
    return await this.runAgent(prompt, {
      browser: false,
      code: true,
    });
  }

  /**
   * Runs a Claude agent with all tools available: browser automation
   * and code execution with GitHub CLI access.
   */
  async runFullAgent(prompt: string): Promise<string> {
    return await this.runAgent(prompt, {
      browser: true,
      code: true,
    });
  }

  private async runAgent(
    prompt: string,
    capabilities: { browser: boolean; code: boolean },
  ): Promise<string> {
    const mcpServers: Record<string, McpServerConfig> = {};

    if (capabilities.browser) {
      mcpServers.playwright = {
        command: 'node',
        args: [PLAYWRIGHT_MCP_CLI, '--headless', '--no-sandbox', '--isolated'],
      };
    }

    const q = query({
      prompt,
      options: {
        // Enable the full Claude Code built-in toolset when running code tasks
        // (Bash, Read, Edit, Write, Glob, Grep, etc.)
        // The gh CLI is available via Bash and authenticated via GITHUB_TOKEN.
        tools: capabilities.code
          ? { type: 'preset', preset: 'claude_code' }
          : [],
        mcpServers,
        // No interactive permission prompts — headless in Docker
        permissionMode: 'bypassPermissions',
        allowDangerouslySkipPermissions: true,
        // Dedicated workspace so cloned repos don't land inside /app
        cwd: '/workspace',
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
