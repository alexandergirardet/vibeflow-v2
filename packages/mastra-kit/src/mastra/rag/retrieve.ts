// import { openai } from "@ai-sdk/openai";
// import { embed } from "ai";
// import { PgVector } from "@mastra/pg";
// import dotenv from "dotenv";

// dotenv.config({ path: '/Users/alexandergirardet/Code/vibeflow-v2/packages/mastra-kit/.env' });
 
// // Convert query to embedding
// const { embedding } = await embed({
//   value: "What is the main goal of my business?",
//   model: openai.embedding("text-embedding-3-small"),
// });
 
// // Query vector store
// const pgVector = new PgVector({
//   connectionString: process.env.POSTGRES_CONNECTION_STRING!,
// });
// const results = await pgVector.query({
//   indexName: "myCollection",
//   queryVector: embedding,
//   topK: 10,
// });