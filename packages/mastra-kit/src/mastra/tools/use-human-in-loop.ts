import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { humanInLoopWorkflow } from "../workflows/human-in-the-loop";

// Store for active workflow runs - in production, this should be persistent storage
const activeRuns = new Map<string, any>();

export const humanInLoopManagerTool = createTool({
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
                    
                    console.log(`🚀 Starting human-in-loop workflow with value: ${value}`);
                    
                    const run = await humanInLoopWorkflow.createRunAsync({});
                    const newRunId = `run_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
                    
                    const result = await run.start({
                        inputData: { value },
                        runtimeContext
                    });
                    
                    // Store the run for later reference
                    activeRuns.set(newRunId, run);
                    
                    if (result.status === "suspended") {
                        const suspendedStepId = Array.isArray(result.suspended) ? result.suspended[0] : result.suspended;
                        console.log(`⏸️  Workflow suspended at step: ${suspendedStepId}`);
                        
                        return {
                            runId: newRunId,
                            status: "suspended" as const,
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
                            status: "completed" as const,
                            result: (result as any).result
                        };
                    } else {
                        return {
                            runId: newRunId,
                            status: "running" as const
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
                    
                    // Note: In a real implementation, you'd query the workflow engine for current status
                    // For now, we assume it's still suspended if it's in our activeRuns
                    return {
                        runId,
                        status: "suspended" as const,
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
                    
                    if (confirm === undefined) {
                        throw new Error("confirm input is required for resume");
                    }
                    
                    const run = activeRuns.get(runId);
                    if (!run) {
                        throw new Error(`No active workflow found with runId: ${runId}`);
                    }
                    
                    console.log(`🔄 Resuming workflow ${runId} with confirmation: ${confirm}`);
                    
                    const resumedResult = await run.resume({
                        step: "step-2", // This should match the suspended step
                        resumeData: { confirm }
                    });
                    
                    // Clean up completed workflow
                    activeRuns.delete(runId);
                    
                    console.log("🎉 Workflow completed successfully!");
                    
                    return {
                        runId,
                        status: "completed" as const,
                        result: resumedResult.result
                    };
                }
                
                default:
                    throw new Error(`Unknown action: ${action}`);
            }
        } catch (error) {
            console.error("❌ Error in human-in-loop manager:", error);
            return {
                runId,
                status: "error" as const,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    }
});