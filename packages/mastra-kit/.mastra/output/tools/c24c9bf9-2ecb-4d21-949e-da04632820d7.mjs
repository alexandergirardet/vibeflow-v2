export { createBlog } from './5af58aa5-fe3d-44de-b843-ae52ad2fc6a8.mjs';
export { generateImagesWorkflowTool } from './79a4ebcd-b1f5-412f-a36c-2cdacbe5c392.mjs';
export { imageSearch, searchImage } from './2e8d8221-f3ba-4ff7-97b5-6632569fb693.mjs';
export { todoReadTool, todoWriteTool } from './a91dafbe-71a4-4e44-b32c-46e6cf33e49b.mjs';
export { w as writeBlogPostTool } from '../write-blog-post.mjs';
export { discoverRepositoryContextTool } from './ad1c43c4-98b7-49cd-b115-edf695f8f87a.mjs';
export { p as perplexityAskTool } from '../perplexity-research.mjs';
export { createReport, writeBlogPost } from './dd6457b2-35b2-4594-83d0-09017925126a.mjs';
export { createGitHubPullRequest, createPullRequestTool, getRepositoryInfoTool, mergePullRequestTool } from './24becda4-b71e-4e68-8fcc-3c64033f5af1.mjs';
export { formatBlogNotificationMessage, sendSlackNotification, sendSlackNotificationTool } from './5d6f6067-d5aa-4de1-8bf4-773f7edf59aa.mjs';
export { vectorQueryTool } from './db0b2221-512a-4e23-b88c-26cb5ba91154.mjs';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { h as humanInLoopWorkflow } from '../human-in-the-loop.mjs';
import 'path';
import 'fs/promises';
import '@mastra/core';
import '@tavily/core';
import './d7ae1502-1892-45e8-9682-21e1a2abacd0.mjs';
import '@mastra/core/agent';
import './aa059b37-8ac5-46f7-b8ea-161f3bd8c44f.mjs';
import '@mastra/mcp';
import '@openrouter/ai-sdk-provider';
import './d2fb50b6-f198-4e20-9517-742d80fbb252.mjs';
import 'fs';
import 'child_process';
import '@octokit/rest';
import '@mastra/rag';
import '@mastra/pg';
import 'dotenv';
import '@ai-sdk/openai';
import '@mastra/core/workflows';

const activeRuns = /* @__PURE__ */ new Map();
const humanInLoopManagerTool = createTool({
  id: "human-in-loop-manager",
  description: `Manages human-in-the-loop workflows that require user interaction.
    
    This tool can:
    - Start a new human-in-loop workflow
    - Check the status of an active workflow
    - Resume a suspended workflow with user input
    - Provide prompts for what input is needed next`,
  inputSchema: z.object({
    action: z.enum(["start", "status", "resume"]).describe("The action to perform"),
    runId: z.string().optional().describe("The run ID (required for status and resume actions)"),
    value: z.number().optional().describe("Initial value for starting the workflow"),
    confirm: z.boolean().optional().describe("Confirmation input for resuming workflow")
  }),
  outputSchema: z.object({
    runId: z.string().optional().describe("The workflow run ID"),
    status: z.enum(["running", "suspended", "completed", "error"]).describe("Current workflow status"),
    suspendedStep: z.string().optional().describe("The step where workflow is suspended"),
    promptMessage: z.string().optional().describe("Message/prompt for MCP about what input is needed"),
    nextInputRequired: z.object({
      type: z.string(),
      description: z.string(),
      schema: z.any().optional()
    }).optional().describe("Details about the next input required"),
    result: z.any().optional().describe("Final workflow result if completed"),
    error: z.string().optional().describe("Error message if workflow failed")
  }),
  execute: async ({ context, mastra, runtimeContext }) => {
    const { action, runId, value, confirm } = context;
    try {
      switch (action) {
        case "start": {
          if (!value) {
            throw new Error("Value is required to start the workflow");
          }
          console.log(`\u{1F680} Starting human-in-loop workflow with value: ${value}`);
          const run = await humanInLoopWorkflow.createRunAsync({});
          const newRunId = `run_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          const result = await run.start({
            inputData: { value },
            runtimeContext
          });
          activeRuns.set(newRunId, run);
          if (result.status === "suspended") {
            const suspendedStepId = Array.isArray(result.suspended) ? result.suspended[0] : result.suspended;
            console.log(`\u23F8\uFE0F  Workflow suspended at step: ${suspendedStepId}`);
            return {
              runId: newRunId,
              status: "suspended",
              suspendedStep: String(suspendedStepId),
              promptMessage: `Workflow is waiting for your confirmation. The current value is ${value}. Do you want to confirm and continue?`,
              nextInputRequired: {
                type: "boolean",
                description: "Confirmation to continue the workflow",
                schema: z.boolean().describe("true to confirm and continue, false to reject")
              }
            };
          } else if (result.status === "success") {
            activeRuns.delete(newRunId);
            return {
              runId: newRunId,
              status: "completed",
              result: result.result
            };
          } else {
            return {
              runId: newRunId,
              status: "running"
            };
          }
        }
        case "status": {
          if (!runId) {
            throw new Error("runId is required for status check");
          }
          const run = activeRuns.get(runId);
          if (!run) {
            throw new Error(`No active workflow found with runId: ${runId}`);
          }
          return {
            runId,
            status: "suspended",
            promptMessage: "Workflow is still waiting for your confirmation. Please use the resume action with your input.",
            nextInputRequired: {
              type: "boolean",
              description: "Confirmation to continue the workflow"
            }
          };
        }
        case "resume": {
          if (!runId) {
            throw new Error("runId is required for resume");
          }
          if (confirm === void 0) {
            throw new Error("confirm input is required for resume");
          }
          const run = activeRuns.get(runId);
          if (!run) {
            throw new Error(`No active workflow found with runId: ${runId}`);
          }
          console.log(`\u{1F504} Resuming workflow ${runId} with confirmation: ${confirm}`);
          const resumedResult = await run.resume({
            step: "step-2",
            // This should match the suspended step
            resumeData: { confirm }
          });
          activeRuns.delete(runId);
          console.log("\u{1F389} Workflow completed successfully!");
          return {
            runId,
            status: "completed",
            result: resumedResult.result
          };
        }
        default:
          throw new Error(`Unknown action: ${action}`);
      }
    } catch (error) {
      console.error("\u274C Error in human-in-loop manager:", error);
      return {
        runId,
        status: "error",
        error: error instanceof Error ? error.message : "Unknown error occurred"
      };
    }
  }
});

export { humanInLoopManagerTool };
