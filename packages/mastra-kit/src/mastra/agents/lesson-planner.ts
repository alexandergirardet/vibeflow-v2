import { Agent } from '@mastra/core/agent';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { GPT_4O } from '../constants/models';
import { getBrandFundamentals } from '../constants/brandFundamentals';

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
});


export const lessonPlannerAgent = new Agent({
  name: 'Lesson Planner Agent',
  instructions: `
     You are a lesson planner specializing in creating lesson plans for a given topic. 
     The goal of these lessons is to help the client learn a new skill or concept, and to help the coach market his business on twitter, so the lessons must be aligned with 
     the coach's business. 

     You will have access to transcripts of videos between a client and their coach, which will contain the learnings from the coach. 

     Your job is to use these transcripts to create a lesson plan for a given topic. 

     ${getBrandFundamentals()}
`,
  model: openrouter(GPT_4O),
});