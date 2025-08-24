import { NewAgentNetwork } from '@mastra/core/network/vNext';
import { Memory } from '@mastra/memory';
import { LibSQLStore } from '@mastra/libsql';
import { researchAgent, strategyAgent, transcriptAgent } from '../agents';
import { getOpenRouter } from '../agents/router';
import { CLAUDE_SONNET_4 } from '../constants/models';

const openRouter = getOpenRouter();
 
const memory = new Memory({
  storage: new LibSQLStore({
    url: 'file:../mastra.db', // Or your database URL
  }),
});
 
 
export const courseNetwork = new NewAgentNetwork({
  id: 'course-network',
  name: 'Course network',
  instructions:
    `You create course content. You can query the vector store for information about our transcripts and strategy. The transcripts are the content of the course and the strategy contains information about our target audience. You can also use the vectorQueryTool to query the vector store for information.
    Your objective is to create a full course content based on the transcripts and strategy. You will ask questions to the strategyAgent and the transcriptAgent to get the information you need. And create a full course content based on the transcripts and strategy.
    `,
  model: openRouter(CLAUDE_SONNET_4),
  agents: {
    strategyAgent,
    transcriptAgent,
    researchAgent, 
  },
  memory: memory,
});
 