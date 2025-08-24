import { createVectorQueryTool } from "@mastra/rag";
import { pgVector } from "../rag";
import { openai } from "@ai-sdk/openai";

export const vectorQueryTool = createVectorQueryTool({
  vectorStore: pgVector,
  indexName: process.env.VECTOR_INDEX_NAME!,
  model: openai.embedding("text-embedding-3-small"),
  enableFilter: true,
});