import dotenv from "dotenv";

dotenv.config({ path: '/Users/alexandergirardet/Code/vibeflow-v2/packages/mastra-kit/.env' });

console.log("process.env.VECTOR_INDEX_NAME!", process.env.VECTOR_INDEX_NAME)

import { openai } from "@ai-sdk/openai";
import { embedMany } from "ai";
import { MDocument } from "@mastra/rag";
import { mastra } from "..";
import { getMetadata, processFile } from "./utils";

console.log("process.env.VECTOR_INDEX_NAME!", process.env.VECTOR_INDEX_NAME)
console.log("process.env.OPEOPENROUTER_API_KEYN!", process.env.OPENROUTER_API_KEY)

const { title, doc } = await processFile("/Users/alexandergirardet/Code/vibeflow-v2/templates/base/vibeflow/strategy/brandFundamentals.md");
  

  const chunks = await doc.chunk({
    strategy: "recursive",
    maxSize: 512,
    overlap: 50
  });

  // Generate embeddings
  const { embeddings } = await embedMany({
    model: openai.embedding("text-embedding-3-small"),
    values: chunks.map((chunk) => chunk.text),
  });
   
  // Get the vector store instance from Mastra
  const vectorStore = mastra.getVector("pgVector");
   
  // Create an index for paper chunks
  await vectorStore.createIndex({
    indexName: process.env.VECTOR_INDEX_NAME!,
    dimension: 1536,
  });
   
  // Store embeddings
  await vectorStore.upsert({
    indexName: process.env.VECTOR_INDEX_NAME!,
    vectors: embeddings,
    metadata: chunks.map((chunk) => getMetadata({
      title: title,
      type: "strategy",
      source: "brandFundamentals",
      text: chunk.text,
    })),
  });

  console.log("Embeddings upserted successfully")