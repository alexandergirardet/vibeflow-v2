import { createTool } from '@mastra/core';
import { z } from 'zod';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { execSync } from 'child_process';

function findProjectRoot() {
  try {
    const gitRoot = execSync("git rev-parse --show-toplevel", {
      encoding: "utf8",
      stdio: "pipe"
    }).trim();
    return gitRoot;
  } catch {
    return process.env.MASTRA_PROJECT_ROOT || process.cwd();
  }
}
const getBrandFundamentals = async (brand) => {
  console.log("Reading brand fundamentals for:", brand);
  const projectRoot = findProjectRoot();
  const brandFundamentalsPath = join(projectRoot, ".vibeflow", "strategy", "brandFundamentals.md");
  if (!existsSync(brandFundamentalsPath)) {
    throw new Error(`Brand fundamentals file not found at ${brandFundamentalsPath}. Please run 'vibeflow init' to create the project structure.`);
  }
  try {
    const brandFundamentals = readFileSync(brandFundamentalsPath, "utf8");
    if (!brandFundamentals.trim()) {
      throw new Error(`Brand fundamentals file is empty at ${brandFundamentalsPath}. Please add your brand strategy content to this file.`);
    }
    console.log("\u2705 Successfully loaded brand fundamentals from file");
    return brandFundamentals;
  } catch (error) {
    if (error instanceof Error && error.message.includes("Brand fundamentals file")) {
      throw error;
    }
    throw new Error(`Failed to read brand fundamentals file: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
};
const getBrandFundamentalsTool = createTool({
  id: "Get Brand Fundamentals",
  description: `Fetches the current brand fundamentals for a given brand`,
  inputSchema: z.object({
    brand: z.string().describe("The brand to fetch the fundamentals for")
  }),
  execute: async ({ context, runtimeContext }) => {
    console.log("runtimeContext", runtimeContext);
    console.log("context", context);
    console.log("Using tool to fetch brand fundamentals");
    return getBrandFundamentals(context.brand);
  }
});

export { getBrandFundamentals, getBrandFundamentalsTool };
