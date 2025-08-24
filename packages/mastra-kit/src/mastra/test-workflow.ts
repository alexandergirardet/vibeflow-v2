import { mastra } from "./index";
import * as readline from 'readline';

// Create interface for user input
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Helper function to get user input
function askUser(question: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      resolve(answer);
    });
  });
}

const run = await mastra.getWorkflow("humanInLoopWorkflow").createRunAsync();
    
  const result = await run.start({
    inputData: {
      value: 10,
    },
  });

  if (result.status === "suspended") {
    console.log("⏸️  Workflow suspended! Waiting for your input...");
    console.log(`Suspended at step: ${result.suspended[0]}`);
    
    // Ask user for confirmation
    const userResponse = await askUser("Do you want to confirm and continue? (yes/no): ");
    const confirm = userResponse.toLowerCase().includes('yes') || userResponse.toLowerCase().includes('y');
    
    console.log(`\n✅ You chose: ${confirm ? 'CONFIRM' : 'REJECT'}`);
    console.log("🔄 Resuming workflow...\n");
    
    const resumedResult = await run.resume({
      step: result.suspended[0],
      resumeData: {
        confirm: confirm  // This matches the resumeSchema
      }
    });
    
    console.log("🎯 Final workflow result:");
    console.log(JSON.stringify(resumedResult, null, 2));
    
    console.log("\n🎉 Workflow completed successfully!");
  }