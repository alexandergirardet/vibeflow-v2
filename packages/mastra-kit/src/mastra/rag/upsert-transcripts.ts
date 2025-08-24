import dotenv from "dotenv";
import fs from "fs";
import path from "path";

dotenv.config({ path: '/Users/alexandergirardet/Code/vibeflow-v2/packages/mastra-kit/.env' });

console.log("process.env.VECTOR_INDEX_NAME!", process.env.VECTOR_INDEX_NAME)

import { openai } from "@ai-sdk/openai";
import { embedMany } from "ai";
import { mastra } from "..";
import { processFile, getMetadata } from "./utils";

// Path to the transcripts directory
const TRANSCRIPTS_DIR = '/Users/alexandergirardet/Code/vibeflow-v2/templates/base/vibeflow/data/transcripts';

console.log("process.env.VECTOR_INDEX_NAME!", process.env.VECTOR_INDEX_NAME)
console.log("process.env.OPENROUTER_API_KEY!", process.env.OPENROUTER_API_KEY)
// Utility function to extract clean title from filename
// Function to read all transcript files and process them
async function processAllTranscripts() {
  try {
    console.log(`Reading transcripts from: ${TRANSCRIPTS_DIR}`);
    
    // Read all files in the transcripts directory
    const files = fs.readdirSync(TRANSCRIPTS_DIR).filter(file => file.endsWith('.txt'));
    console.log(`Found ${files.length} transcript files:`, files);

    // Get the vector store instance from Mastra
    const vectorStore = mastra.getVector("pgVector");
     
    // Create an index for transcript chunks
    await vectorStore.createIndex({
      indexName: process.env.VECTOR_INDEX_NAME!,
      dimension: 1536,
    });

    // Process each transcript file
    for (const filename of files) {
      const filePath = path.join(TRANSCRIPTS_DIR, filename);
      const { title, doc } = await processFile(filePath);
      
      console.log(`Processing transcript: ${title}`);

      const chunks = await doc.chunk({
        strategy: "recursive",
        maxSize: 512,
        overlap: 50
      });
      
      
      console.log(`Created ${chunks.length} chunks for ${title}`);
      
      // Generate embeddings for this transcript
      const { embeddings } = await embedMany({
        model: openai.embedding("text-embedding-3-small"),
        values: chunks.map((chunk) => chunk.text),
      });
      
      // Store embeddings with metadata
      await vectorStore.upsert({
        indexName: process.env.VECTOR_INDEX_NAME!,
        vectors: embeddings,
        metadata: chunks.map((chunk) => getMetadata({
            title: title,
            type: 'transcript',
            source: filename,
            text: chunk.text,
        }),
        })),
      });
      
      console.log(`Successfully upserted ${chunks.length} chunks for "${title}"`);
    }
    
    console.log(`Successfully processed all ${files.length} transcript files`);
    
  } catch (error) {
    console.error('Error processing transcripts:', error);
    throw error;
  }
}
// Execute the transcript processing
async function main() {
  try {
    await processAllTranscripts();
    console.log("All transcripts processed and upserted successfully!");
  } catch (error) {
    console.error("Failed to process transcripts:", error);
    process.exit(1);
  }
}

// Run the main function
main();