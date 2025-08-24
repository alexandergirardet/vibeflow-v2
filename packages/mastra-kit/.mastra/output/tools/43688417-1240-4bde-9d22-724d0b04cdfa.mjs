import { createTool } from '@mastra/core';

const DEFAULT_OPTIONS = {
  maxAttempts: 3,
  baseDelay: 1e3
};
function withRetry(toolConfig, options = {}) {
  const config = { ...DEFAULT_OPTIONS, ...options };
  return createTool({
    id: toolConfig.id,
    description: toolConfig.description,
    inputSchema: toolConfig.inputSchema,
    outputSchema: toolConfig.outputSchema,
    execute: async (params) => {
      let lastError;
      for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
        try {
          console.log(`[${toolConfig.id}] Attempt ${attempt}/${config.maxAttempts}`);
          const result = await toolConfig.execute(params);
          if (attempt > 1) {
            console.log(`[${toolConfig.id}] \u2705 Succeeded on attempt ${attempt}`);
          }
          return result;
        } catch (error) {
          lastError = error;
          const errorMessage = error instanceof Error ? error.message : String(error);
          console.log(`[${toolConfig.id}] \u274C Attempt ${attempt} failed:`, errorMessage);
          if (attempt === config.maxAttempts) {
            const agentMessage = generateAgentErrorMessage(
              toolConfig.id,
              errorMessage,
              attempt,
              config.maxAttempts
            );
            throw new Error(agentMessage);
          }
          const delay = config.baseDelay * Math.pow(2, attempt - 1);
          console.log(`[${toolConfig.id}] \u23F3 Retrying in ${delay}ms...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
      throw lastError;
    }
  });
}
function generateAgentErrorMessage(toolId, errorMessage, attempt, maxAttempts) {
  const isNetworkError = errorMessage.toLowerCase().includes("network") || errorMessage.toLowerCase().includes("connection") || errorMessage.toLowerCase().includes("timeout");
  const isRateLimit = errorMessage.toLowerCase().includes("rate limit") || errorMessage.toLowerCase().includes("429");
  const isAuthError = errorMessage.toLowerCase().includes("unauthorized") || errorMessage.toLowerCase().includes("401") || errorMessage.toLowerCase().includes("403") || errorMessage.toLowerCase().includes("api key");
  let suggestion = "";
  if (isNetworkError) {
    suggestion = "Network issue detected. Try reducing concurrent requests or check connectivity.";
  } else if (isRateLimit) {
    suggestion = "Rate limit hit. Wait longer between requests or use alternative data sources.";
  } else if (isAuthError) {
    suggestion = "Authentication failed. Check API credentials - DO NOT retry immediately.";
  } else {
    suggestion = "Check input parameters and consider using alternative tools if error persists.";
  }
  return `Tool "${toolId}" failed after ${maxAttempts} attempts.

**Agent Instructions:** ${suggestion}

**Error Details:** ${errorMessage}

**Next Steps:** Review the error above and adjust your approach accordingly.`;
}
function wrapTool(tool, options = {}) {
  const toolConfig = {
    id: tool.id,
    description: tool.description,
    inputSchema: tool.inputSchema,
    outputSchema: tool.outputSchema,
    execute: tool.execute
  };
  return withRetry(toolConfig, options);
}

export { withRetry, wrapTool };
