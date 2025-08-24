import "dotenv/config";

import { Mastra } from "@mastra/core";
import { researchAgent, contentWriterAgent, competitiveAnalysisAgent, imageSearchAgent, strategyAgent, transcriptAgent   } from "./agents";
import { blogWritingWorkflow, blogImageWorkflow, humanInLoopWorkflow } from "./workflows";
import { humanInLoopMCP,  seoBlogsMCP } from "./mcp";
import { DefaultStorage } from "@mastra/libsql";


export const mastra = new Mastra({
  agents: { strategyAgent, transcriptAgent }, 
  workflows: { blogWritingWorkflow, blogImageWorkflow, humanInLoopWorkflow },
  mcpServers: {
    seoBlogsMCP: seoBlogsMCP,
    humanInLoopMCP: humanInLoopMCP,
  },
  storage: new DefaultStorage({
    url: "file:storage.db",
  }),
});