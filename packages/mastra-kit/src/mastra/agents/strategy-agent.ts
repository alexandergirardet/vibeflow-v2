import { openai } from "@ai-sdk/openai";
import { Agent } from "@mastra/core";
import { vectorQueryTool } from "../tools/vector-query";

export const strategyAgent = new Agent({
  name: "Strategy Agent",
  instructions: `You are a helpful strategy agent that helps with the strategy of a business. You are given a question and you need to answer it based on the information in the vector store.
  Your job is to ensure outputs are algined with my business goals.

  You can use the vectorQueryTool to query the vector store for information. MAke sure you use the metadata of type = strategy.
  `,
  model: openai("gpt-4o-mini"),
  tools: {
    vectorQueryTool: vectorQueryTool,
  },
});