import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Diner } from '../guardrails/index.js';
import { AppError } from '../shared/errors.js';
import { tools } from './tools/index.js';

export function createMcpServer(diner: Diner) {
  const server = new McpServer({ name: 'twiggy', version: '1.0.0' });
  for (const tool of tools) {
    server.registerTool(
      tool.name,
      { description: tool.description, inputSchema: tool.input, outputSchema: tool.output },
      async (args: any) => {
        try {
          const text = JSON.stringify(await tool.handler(diner, args));
          return { content: [{ type: 'text' as const, text }], structuredContent: JSON.parse(text) };
        } catch (error) {
          if (!(error instanceof AppError)) throw error;
          return { isError: true, content: [{ type: 'text' as const, text: error.message }] };
        }
      },
    );
  }
  return server;
}
