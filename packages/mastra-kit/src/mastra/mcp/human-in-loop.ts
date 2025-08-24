import { MCPServer } from "@mastra/mcp";
import { writeBlogPostTool } from "../tools/write-blog-post";
import { discoverRepositoryContextTool } from "../tools/discover-repository-context";
import { promptHandlers } from "./prompts";
import { humanInLoopWorkflow } from "../workflows/human-in-the-loop";

export const humanInLoopMCP = new MCPServer({
    name: "human-in-loop-mcp",
    version: "0.1.0",
    description: "An MCP server for human in loop workflow",
    workflows: {
        humanInLoopWorkflow: humanInLoopWorkflow,
    },
    tools: {},
    releaseDate: new Date().toISOString()
});