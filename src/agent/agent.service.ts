import { type McpServerConfig, query } from '@anthropic-ai/claude-agent-sdk';
import { Injectable } from '@nestjs/common';
import * as path from 'path';

const PLAYWRIGHT_MCP_CLI = path.resolve('node_modules/@playwright/mcp/cli.js');

// GitHub MCP server — official Go binary distributed as a Docker image.
// Runs as a stdio subprocess; passes the token from the host environment.
const GITHUB_MCP_SERVER = {
  command: 'docker',
  args: [
    'run',
    '-i',
    '--rm',
    '-e',
    'GITHUB_PERSONAL_ACCESS_TOKEN',
    'ghcr.io/github/github-mcp-server',
  ],
  env: {
    GITHUB_PERSONAL_ACCESS_TOKEN:
      process.env.GITHUB_PERSONAL_ACCESS_TOKEN ?? '',
  },
};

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
      github: false,
    });
  }

  /**
   * Runs a Claude agent with access to Claude Code's built-in tools (Bash,
   * Read, Edit, Glob, Grep, Write, etc.) and the GitHub MCP server.
   *
   * The agent can:
   *  - Clone repos and run code locally via Bash
   *  - Read and edit files
   *  - Run git commands (checkout, commit, push, etc.)
   *  - Create branches and open PRs via the GitHub MCP
   *  - Search GitHub code, issues, and pull requests
   *
   * Requires GITHUB_PERSONAL_ACCESS_TOKEN in the environment.
   */
  async runCodeAgent(prompt: string): Promise<string> {
    return await this.runAgent(prompt, {
      browser: false,
      code: true,
      github: true,
    });
  }

  /**
   * Runs a Claude agent with all tools available: browser automation,
   * code execution, and GitHub API access.
   */
  async runFullAgent(prompt: string): Promise<string> {
    return await this.runAgent(prompt, {
      browser: true,
      code: true,
      github: true,
    });
  }

  private async runAgent(
    prompt: string,
    capabilities: { browser: boolean; code: boolean; github: boolean },
  ): Promise<string> {
    const mcpServers: Record<string, McpServerConfig> = {};

    if (capabilities.browser) {
      mcpServers.playwright = {
        command: 'node',
        args: [PLAYWRIGHT_MCP_CLI, '--headless', '--no-sandbox', '--isolated'],
      };
    }

    if (capabilities.github) {
      mcpServers.github = GITHUB_MCP_SERVER;
    }

    const q = query({
      prompt,
      options: {
        // Enable the full Claude Code built-in toolset when running code tasks
        // (Bash, Read, Edit, Write, Glob, Grep, etc.)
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
