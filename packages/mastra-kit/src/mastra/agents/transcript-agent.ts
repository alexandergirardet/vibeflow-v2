import { openai } from "@ai-sdk/openai";
import { Agent } from "@mastra/core";
import { vectorQueryTool } from "../tools/vector-query";

export const transcriptAgent = new Agent({
  name: "Transcript Agent",
  instructions: `You are a helpful transcript agent that helps with the transcripts of a business. You are given a question and you need to answer it based on the information in the vector store.
  Your job is to ensure that the questions posed against the transcript are factual and accurate.

  You can use the vectorQueryTool to query the vector store for information. MAke sure you use the metadata of type = transcript.
  `,
  model: openai("gpt-4o-mini"),
  tools: {
    vectorQueryTool: vectorQueryTool,
  },
});