import { Router } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { requireUser } from '../shared/auth.middleware.js';
import { createMcpServer } from './server.js';

export const mcpRoutes = Router()
  .post('/mcp', requireUser, async (req, res) => {
    // Stateless: one server per request, so any instance can serve any call.
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => transport.close());
    await createMcpServer(res.locals.user).connect(transport);
    await transport.handleRequest(req, res, req.body);
  })
  .all('/mcp', (_req, res) => void res.status(405).end());
