import { createVectorQueryTool } from '@mastra/rag';
import { PgVector } from '@mastra/pg';
import dotenv from 'dotenv';
import { openai } from '@ai-sdk/openai';

dotenv.config({ path: "/Users/alexandergirardet/Code/vibeflow-v2/packages/mastra-kit/.env" });
const pgVector = new PgVector({
  connectionString: process.env.POSTGRES_CONNECTION_STRING
});

const vectorQueryTool = createVectorQueryTool({
  vectorStore: pgVector,
  indexName: process.env.VECTOR_INDEX_NAME,
  model: openai.embedding("text-embedding-3-small"),
  enableFilter: true
});

export { vectorQueryTool };
