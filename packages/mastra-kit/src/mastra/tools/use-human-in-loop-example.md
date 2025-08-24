# Human-in-Loop Manager Tool Usage

This tool enables MCP-based human-in-the-loop workflows with suspension and resumption capabilities.

## Basic Usage Pattern

### 1. Start a Workflow
```typescript
const startResult = await humanInLoopManagerTool.execute({
    context: {
        action: "start",
        value: 42
    }
});

// If suspended, startResult will contain:
// {
//     runId: "run_1234567890_abcdef123",
//     status: "suspended",
//     suspendedStep: "step-2",
//     promptMessage: "Workflow is waiting for your confirmation. The current value is 42. Do you want to confirm and continue?",
//     nextInputRequired: {
//         type: "boolean",
//         description: "Confirmation to continue the workflow"
//     }
// }
```

### 2. Check Workflow Status
```typescript
const statusResult = await humanInLoopManagerTool.execute({
    context: {
        action: "status",
        runId: "run_1234567890_abcdef123"
    }
});
```

### 3. Resume Workflow with User Input
```typescript
const resumeResult = await humanInLoopManagerTool.execute({
    context: {
        action: "resume",
        runId: "run_1234567890_abcdef123",
        confirm: true  // or false
    }
});

// If completed, resumeResult will contain:
// {
//     runId: "run_1234567890_abcdef123",
//     status: "completed",
//     result: { value: 42, confirmed: true }
// }
```

## MCP Integration Pattern

The tool is designed to work with MCP systems by:

1. **Returning structured prompts** instead of directly prompting users
2. **Providing clear input requirements** via `nextInputRequired` field
3. **Maintaining workflow state** between suspend/resume cycles
4. **Exposing all necessary operations** (start, status, resume) through a single tool interface

## Key Features

- **Stateful workflow management**: Workflows can be suspended and resumed later
- **Structured input/output**: Clear schemas for all operations
- **Error handling**: Comprehensive error reporting for debugging
- **MCP-friendly**: Returns prompts rather than blocking on user input
- **Extensible**: Easy to adapt for different workflow types

## Notes

- In production, replace the in-memory `activeRuns` Map with persistent storage
- The `runId` is currently generated client-side but should ideally come from the workflow engine
- The tool assumes the workflow has a step with id "step-2" that handles suspension
