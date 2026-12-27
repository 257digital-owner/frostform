#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createFrostformMcpServer, defaultOutputDir } from './mcp';

const outputDir = defaultOutputDir();
const server = createFrostformMcpServer({ mode: 'stdio', outputDir });
const transport = new StdioServerTransport();
await server.connect(transport);

// stdout carries the MCP protocol, so status messages go to stderr.
console.error(`Frostform MCP server is running on stdio. Files are saved to ${outputDir}`);
