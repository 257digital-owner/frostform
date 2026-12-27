#!/usr/bin/env node
// Launcher for MCP client configs. MCP clients can start in any folder, so this
// loads the repo's own tsx and TypeScript entry instead of relying on npx or the
// client's working folder. Run it with: node /absolute/path/to/frostform/server/mcp-stdio.mjs
import { register } from 'tsx/esm/api';

register();
await import('./mcp-stdio.ts');
