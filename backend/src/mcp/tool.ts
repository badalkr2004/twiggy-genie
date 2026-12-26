import type { z } from 'zod';
import type { Diner } from '../guardrails/index.js';

/** One MCP tool. The handler calls a service; rules never live here. */
export interface Tool<I extends z.ZodRawShape = z.ZodRawShape> {
  name: string;
  description: string;
  input: I;
  output: z.ZodRawShape;
  handler: (diner: Diner, args: z.infer<z.ZodObject<I>>) => Promise<object>;
}
export const defineTool = <I extends z.ZodRawShape>(tool: Tool<I>) => tool;
