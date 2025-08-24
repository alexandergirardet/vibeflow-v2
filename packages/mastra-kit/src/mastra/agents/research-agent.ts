import { Agent } from '@mastra/core/agent';
import { getFilteredTools } from '../tools/mcp';
import { getOpenRouter } from './router';
import { CLAUDE_SONNET_4 } from '../constants/models';

const openrouter = getOpenRouter();

// Lazy-loaded tools function
        async function getResearchTools() {
    return await getFilteredTools({
        allowedTools: [
            'perplexityAsk_perplexity_ask',
        ]
    });
}

export const researchAgent = new Agent({
  name: 'Research Agent',
  instructions: `
      You are a research agent that can research anything. You can use the perplexity tool to research anything.

    Example usage of perplexity tool: 

    "messages": [
      {
        "role": "user",
        "content": "What are the latest trends in SaaS content marketing for 2024? Focus on AI-driven strategies and personalization techniques."
      }
    ]
`,
  model: openrouter(CLAUDE_SONNET_4),
  tools: async () => {
    return await getResearchTools();
  },
});