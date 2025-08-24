import { MCPClient } from '@mastra/mcp';

let mcpClientInstance = null;
function getMCPClient() {
  if (!mcpClientInstance) {
    mcpClientInstance = new MCPClient({
      timeout: 3e4,
      servers: {
        dataForSEO: {
          command: "npx",
          args: [
            "-y",
            "@smithery/cli@latest",
            "run",
            "@moaiandin/mcp-dataforseo",
            "--key",
            process.env.DATA_FOR_SEO_KEY,
            "--profile",
            "characteristic-walrus-1kqMhO"
          ]
        },
        // Commented out firecrawlMCP - uncomment if needed
        firecrawlMCP: {
          command: "npx",
          args: [
            "-y",
            "firecrawl-mcp"
          ],
          env: {
            FIRECRAWL_API_KEY: process.env.FIRECRAWL_API_KEY
          }
        }
      }
    });
  }
  return mcpClientInstance;
}
const toolCache = /* @__PURE__ */ new Map();
async function getFilteredTools(options) {
  const cacheKey = JSON.stringify(options);
  if (toolCache.has(cacheKey)) {
    return toolCache.get(cacheKey);
  }
  const mcpClient = getMCPClient();
  const allTools = await mcpClient.getTools();
  let filteredTools = {};
  for (const [toolName, toolDef] of Object.entries(allTools)) {
    if (options.serverFilter) {
      const toolServer = toolDef.server;
      if (toolServer && !options.serverFilter.includes(toolServer)) {
        continue;
      }
    }
    if (options.allowedTools && !options.allowedTools.includes(toolName)) {
      continue;
    }
    if (options.blockedTools && options.blockedTools.includes(toolName)) {
      continue;
    }
    if (options.startsWith && !options.startsWith.some((prefix) => toolName.startsWith(prefix))) {
      continue;
    }
    filteredTools[toolName] = toolDef;
  }
  toolCache.set(cacheKey, filteredTools);
  return filteredTools;
}

export { getFilteredTools, getMCPClient };
