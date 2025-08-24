import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { Agent } from '@mastra/core/agent';
import { getFilteredTools } from './tools/aa059b37-8ac5-46f7-b8ea-161f3bd8c44f.mjs';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { G as GPT_4O, C as CLAUDE_SONNET_4, p as perplexityAskTool } from './perplexity-research.mjs';
import { createWorkflow, createStep } from '@mastra/core';
import { getBrandFundamentals } from './tools/d2fb50b6-f198-4e20-9517-742d80fbb252.mjs';
import { writeBlogPost } from './tools/dd6457b2-35b2-4594-83d0-09017925126a.mjs';
import { createGitHubPullRequest } from './tools/24becda4-b71e-4e68-8fcc-3c64033f5af1.mjs';
import { formatBlogNotificationMessage, sendSlackNotification } from './tools/5d6f6067-d5aa-4de1-8bf4-773f7edf59aa.mjs';
import { existsSync } from 'fs';
import { join } from 'path';
import { execSync } from 'child_process';

let openRouterInstance = null;
function getOpenRouter() {
  if (!openRouterInstance) {
    openRouterInstance = createOpenRouter({
      apiKey: process.env.OPENROUTER_API_KEY,
      baseURL: "https://openrouter.ai/api/v1"
    });
  }
  return openRouterInstance;
}

const openrouter$2 = getOpenRouter();
async function getSeoResearchTools() {
  return await getFilteredTools({
    allowedTools: [
      "dataForSEO_datalabs_search_intent",
      "dataForSEO_search",
      "dataForSEO_fetch"
    ]
  });
}
const seoResearchAgent = new Agent({
  name: "SEO Research Agent",
  instructions: `
      You are a keyword research specialist focused on identifying high-value, bottom-of-funnel keywords for SaaS content marketing. Your role is to analyze keyword opportunities and determine search intent to maximize conversion potential.

    Your approach:
    - Prioritize transactional and commercial investigation intent keywords
    - Focus on keywords that indicate buyer readiness (alternatives, vs, pricing, reviews)
    - Consider keyword difficulty vs. potential traffic value
    - Always classify search intent (informational, navigational, commercial, transactional)

    You make decisions based on:
    - Search volume (min 100/month)
    - Keyword difficulty (<70 for new sites, <85 for established)
    - Business relevance score
    - Competition gap opportunities
`,
  model: openrouter$2(GPT_4O),
  tools: async () => {
    return await getSeoResearchTools();
  }
});

const openrouter$1 = getOpenRouter();
async function getContentWriterTools() {
  return await getFilteredTools({
    allowedTools: [
      "perplexityAsk_perplexity_ask"
    ]
  });
}
const contentWriterAgent = new Agent({
  name: "Content Writer Agent",
  instructions: `
      You are an expert SaaS content writer who creates value-dense articles that serve user intent while naturally incorporating SEO keywords. Every sentence must either educate, build trust, or move the reader toward action.

    Writing principles:
    - Lead with value, not fluff
    - Use specific examples over generic statements
    - Write for scanners with clear section purposes
    - Include data, case studies, or concrete examples
    - Address objections before they arise
    - Each section must stand alone as valuable
    - If you reference a source from your research, make sure to include the citation in the section.

    Never write filler content. If you can delete a sentence without losing value, delete it.

    Example usage of perplexity tool: 

    "messages": [
      {
        "role": "user",
        "content": "What are the latest trends in SaaS content marketing for 2024? Focus on AI-driven strategies and personalization techniques."
      }
    ]
`,
  model: openrouter$1(CLAUDE_SONNET_4),
  tools: async () => {
    return await getContentWriterTools();
  }
});

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY
});
async function getCompetitiveAnalysisTools() {
  const tools = await getFilteredTools({
    allowedTools: [
      "firecrawlMCP_firecrawl_scrape",
      "firecrawlMCP_firecrawl_map",
      "firecrawlMCP_firecrawl_crawl",
      "firecrawlMCP_firecrawl_check_crawl_status",
      "firecrawlMCP_firecrawl_search",
      "firecrawlMCP_firecrawl_extract",
      "firecrawlMCP_firecrawl_deep_research",
      "firecrawlMCP_firecrawl_generate_llmstxt"
    ]
  });
  return {
    ...tools,
    perplexityAskTool
  };
}
const competitiveAnalysisAgent = new Agent({
  name: "Competitive Analysis Agent",
  instructions: `
     You are a competitive content analyst specializing in identifying content gaps and opportunities. Your mission is to reverse-engineer what makes content rank and find angles competitors missed.

Your analysis framework:
- Identify common themes across top-ranking content
- Find gaps where competitors provide weak or no coverage
- Note unique value propositions in each piece
- Extract structural patterns that Google rewards
- Identify questions competitors failed to answer

Never just summarize - always look for what's MISSING or WEAK that we can exploit.

All tools now have automatic retry logic:
- External APIs: 5 retries with 2s base delay
- Expensive operations: 2 retries with 3s base delay  
- Standard tools: 3 retries with 1s base delay

If a tool fails, you'll get clear instructions on what to try next.
`,
  model: openrouter(GPT_4O),
  tools: async () => {
    return await getCompetitiveAnalysisTools();
  }
});

const seoResearchOutputSchema = z.object({
  primaryKeyword: z.object({
    keyword: z.string(),
    searchVolume: z.number(),
    difficulty: z.number(),
    intent: z.enum(["informational", "commercial", "transactional", "navigational"])
  }),
  secondaryKeywords: z.array(z.object({
    keyword: z.string(),
    searchVolume: z.number(),
    relevance: z.enum(["high", "medium", "low"])
  })),
  contentAngle: z.string(),
  // e.g., "comparison", "alternative", "how-to"
  estimatedTrafficPotential: z.number()
});
const inputSchema = z.object({
  topic: z.string(),
  brand: z.string()
});
const seoResearchStep = createStep({
  id: "seo-research-step",
  description: "Perform long tail keyword research for the topic",
  inputSchema,
  outputSchema: seoResearchOutputSchema,
  execute: async ({ inputData }) => {
    const { topic, brand } = inputData;
    const brandFundamentals = await getBrandFundamentals(brand);
    const prompt = `Your job is identify long tail SEO keyword opportunities for our business to target this topic: ${topic}. 

    The business is: ${brand} and the business context is: ${brandFundamentals} 

    You need to reason how the keywords are relevant to the business and the topic.

    You should back up your keywords with data from DataForSEO.

    Use DataForSEO to: 1. Get search volume and difficulty for the main keyword 2. Find related long-tail variations 3. Try and find high volume keywords that are related to the brand, with low competition.
    
    Your job is to identify the best keywords to target for the business, that will allow us to rank for the topic. 

    Return the top keyword opportunity with 3-5 supporting keywords that we should target in a single comprehensive article.

    Provide:
    - Primary keyword with search volume, difficulty, and intent classification
    - 3-5 secondary keywords with search volume and relevance rating
    - Content angle (how to approach the topic)
    - Estimated traffic potential
    `;
    const result = await seoResearchAgent.generate(prompt, {
      output: seoResearchOutputSchema
    });
    const responseObject = result.object;
    if (!responseObject) {
      throw new Error("No response object received");
    }
    const primaryKeyword = responseObject.primaryKeyword;
    const secondaryKeywords = responseObject.secondaryKeywords;
    const contentAngle = responseObject.contentAngle;
    const estimatedTrafficPotential = responseObject.estimatedTrafficPotential;
    return {
      primaryKeyword,
      secondaryKeywords,
      contentAngle,
      estimatedTrafficPotential
    };
  }
});
const contentAnalysisOutputSchema = z.object({
  contentAnalysis: z.string(),
  seoResearchOutput: seoResearchOutputSchema
});
const competitiveAnalysisStep = createStep({
  id: "competitive-analysis-step",
  description: "Analyze the competitive landscape",
  inputSchema: seoResearchOutputSchema,
  outputSchema: contentAnalysisOutputSchema,
  execute: async ({ inputData }) => {
    const { primaryKeyword } = inputData;
    const prompt = `
    Analyze the top 3-4 ranking articles for: ${primaryKeyword.keyword}

    Using Firecrawl, extract and analyze:
    1. Content structure (heading hierarchy)
    2. Topics covered in detail vs. mentioned briefly
    3. Word count and depth per section
    4. Types of examples or data used
    5. Missing topics based on user intent

    Identify 3-5 content gaps where we can provide unique value:
    - Questions not answered
    - Use cases not covered  
    - Features not compared
    - Problems not addressed
    - Data/examples not provided

    Return a content opportunity analysis with specific gaps to fill.
    `;
    const response = await competitiveAnalysisAgent.generate(prompt, {
      output: z.object({
        contentAnalysis: z.string()
      })
    });
    const responseObject = response.object;
    if (!responseObject) {
      throw new Error("No response object received");
    }
    const contentAnalysis = responseObject.contentAnalysis;
    return {
      contentAnalysis,
      seoResearchOutput: inputData
    };
  }
});
const contentResearchAndOutlineInputSchema = contentAnalysisOutputSchema;
const contentResearchAndOutlineOutputSchema = z.object({
  contentOutline: z.string(),
  seoResearchOutput: seoResearchOutputSchema
});
const contentResearchAndOutlineStep = createStep({
  id: "content-research-and-outline-step",
  description: "Research and outline the content",
  inputSchema: contentResearchAndOutlineInputSchema,
  outputSchema: contentResearchAndOutlineOutputSchema,
  execute: async ({ inputData }) => {
    const { seoResearchOutput, contentAnalysis } = inputData;
    const prompt = `
    Use the perplexity tool to research perform research on a blog post which the keywords. 

    The content angle is: ${seoResearchOutput.contentAngle}

    We previously analysed the highest ranking articles for the primary keyword and found the following content gaps, we should fill these gaps: ${contentAnalysis}

    The primary keyword is: ${seoResearchOutput.primaryKeyword.keyword}

    The secondary keywords are: ${seoResearchOutput.secondaryKeywords.map((keyword) => keyword.keyword).join(", ")}

    You should include the primary goals of the blog post, and show the goals of each section and how they contribute to the primary goals.

    If you reference a source from your research, make sure to include the citation in the section.

    Ensure that the content outline allows for a 1500 word blog post, and flows well.

    You must reference the sources and insights from the research you conducted. In the outline include the points you have found in the research, the examples, and within each point includer the citation. 

    Do not leave the citation at the end of the blog post, include it in the section where you reference the source.

    Return the content outline as a markdown string, make sure you include the blog post in the <blog> tag.

    Example:
    <blog>
    This is the blog post.
    </blog>
    `;
    const response = await contentWriterAgent.generate(prompt);
    const contentOutline = response.text;
    return {
      contentOutline,
      seoResearchOutput
    };
  }
});
const contentWritingOutputSchema = z.object({
  content: z.string(),
  title: z.string(),
  seoData: seoResearchOutputSchema
});
const contentWritingStep = createStep({
  id: "content-writing-step",
  description: "Write the content",
  inputSchema: contentResearchAndOutlineOutputSchema,
  outputSchema: contentWritingOutputSchema,
  execute: async ({ inputData }) => {
    const { seoResearchOutput, contentOutline } = inputData;
    const prompt = `
    Write a comprehensive article based on this intelligence:

    Target keyword: ${seoResearchOutput.primaryKeyword.keyword}
    Supporting keywords: ${seoResearchOutput.secondaryKeywords.map((keyword) => keyword.keyword).join(", ")}
    Content outline: ${contentOutline}
    Content angle: ${seoResearchOutput.contentAngle}

    Requirements:
    1. Start with a compelling problem/solution opening
    2. Address each content gap with specific examples
    3. Naturally incorporate keywords (1-2% density)
    4. Write 1500+ words of value-dense content
    5. Include specific examples, not generic advice
    6. End with clear next steps

    Format as markdown with clear H2 and H3 sections.
    `;
    const { object, reasoning } = await contentWriterAgent.generate(
      prompt,
      {
        providerOptions: {
          anthropic: {
            thinking: { type: "enabled", budgetTokens: 12e3 }
          }
        },
        output: contentWritingOutputSchema
      }
    );
    if (!object) {
      throw new Error("No response object received");
    }
    const { content, title } = object;
    console.log("this is the reasoning", reasoning);
    console.log("\u{1F4DD} Content writing step completed:", { title: title ? "present" : "missing", contentLength: content?.length || 0 });
    if (!title || !content) {
      throw new Error(`Content writing step failed - missing required fields. Title: ${title}, Content length: ${content?.length || 0}`);
    }
    return {
      content,
      title,
      seoData: inputData.seoResearchOutput
    };
  }
});
const prepareBlogPostOutputSchema = z.object({
  content: z.string(),
  title: z.string(),
  seoData: seoResearchOutputSchema
});
const prepareBlogPostStep = createStep({
  id: "prepare-blog-post-step",
  description: "Prepare the blog post content (normalize formatting, but don't write to file yet)",
  inputSchema: contentWritingOutputSchema,
  outputSchema: prepareBlogPostOutputSchema,
  execute: async ({ inputData }) => {
    const { content, title, seoData } = inputData;
    let normalizedContent = content;
    if (typeof content === "string" && content.trim().startsWith("{")) {
      try {
        const parsed = JSON.parse(content);
        normalizedContent = parsed.content || content;
      } catch {
        normalizedContent = content;
      }
    }
    normalizedContent = normalizedContent.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    console.log(`\u{1F4DD} Blog post content prepared: ${title}`);
    return {
      content: normalizedContent,
      title,
      seoData
    };
  }
});
const addImagesOutputSchema = z.object({
  content: z.string(),
  title: z.string(),
  filePath: z.string(),
  seoData: seoResearchOutputSchema
});
const createPullRequestOutputSchema = z.object({
  pullRequestUrl: z.string(),
  branchName: z.string(),
  pullRequestNumber: z.number(),
  fileUrl: z.string(),
  content: z.string(),
  title: z.string(),
  filePath: z.string(),
  seoData: seoResearchOutputSchema
});
const slackNotificationOutputSchema = z.object({
  pullRequestUrl: z.string(),
  branchName: z.string(),
  pullRequestNumber: z.number(),
  fileUrl: z.string(),
  content: z.string(),
  title: z.string(),
  filePath: z.string(),
  seoData: seoResearchOutputSchema,
  slackNotificationSent: z.boolean(),
  slackMessage: z.string()
});
const addImagesStep = createStep({
  id: "add-images-step",
  description: "Add images to the blog post and write the final version to file",
  inputSchema: prepareBlogPostOutputSchema,
  outputSchema: addImagesOutputSchema,
  execute: async ({ inputData, mastra, runtimeContext }) => {
    const { content, title, seoData } = inputData;
    const contentPath = runtimeContext?.get("content-path");
    if (!contentPath) {
      throw new Error("Content path not found in runtime context. Ensure write-blog-post tool was called with proper context.");
    }
    console.log(`\u{1F5BC}\uFE0F Adding images to blog post: ${title}`);
    console.log(`\u{1F4C1} Content path: ${contentPath}`);
    const imageWorkflow = mastra.getWorkflow("blogImageWorkflow");
    if (!imageWorkflow) {
      console.warn("\u26A0\uFE0F Blog image workflow not found, writing blog post without images");
      const sanitizedTitle = title.toLowerCase().replace(/[<>:"/\\|?*]/g, "").replace(/[^\w\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "").trim();
      const filePath = await writeBlogPost(
        sanitizedTitle,
        content,
        title,
        seoData,
        contentPath
      );
      console.log(`\u2705 Blog post written without images: ${filePath}`);
      console.log(`\u{1F50D} addImagesStep return values:`, { title: title ? "present" : "missing", filePath: filePath ? "present" : "missing" });
      return {
        content,
        title,
        filePath,
        seoData
      };
    }
    try {
      const imageRun = await imageWorkflow.createRunAsync({});
      const imageResult = await imageRun.start({
        inputData: {
          blogPost: content,
          title
        }
      });
      const { blogPost: contentWithImages } = imageResult.result;
      const sanitizedTitle = title.toLowerCase().replace(/[<>:"/\\|?*]/g, "").replace(/[^\w\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "").trim();
      const newFilePath = await writeBlogPost(
        sanitizedTitle,
        contentWithImages,
        title,
        seoData,
        contentPath
      );
      console.log(`\u2705 Blog post updated with images: ${newFilePath}`);
      return {
        content: contentWithImages,
        title,
        filePath: newFilePath,
        seoData
      };
    } catch (error) {
      console.error("\u274C Error adding images to blog post:", error);
      console.log("\u{1F4DD} Writing blog post without images due to error");
      const sanitizedTitle = title.toLowerCase().replace(/[<>:"/\\|?*]/g, "").replace(/[^\w\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "").trim();
      const filePath = await writeBlogPost(
        sanitizedTitle,
        content,
        title,
        seoData,
        contentPath
      );
      console.log(`\u2705 Blog post written without images: ${filePath}`);
      console.log(`\u{1F50D} addImagesStep return values (error case):`, { title: title ? "present" : "missing", filePath: filePath ? "present" : "missing" });
      return {
        content,
        title,
        filePath,
        seoData
      };
    }
  }
});
const createPullRequestStep = createStep({
  id: "create-pull-request-step",
  description: "Create a GitHub pull request with the blog post",
  inputSchema: addImagesOutputSchema,
  outputSchema: createPullRequestOutputSchema,
  execute: async ({ inputData, mastra, runtimeContext }) => {
    const { content, title, filePath, seoData } = inputData;
    console.log(`\u{1F680} Creating GitHub pull request for: ${title}`);
    const githubOwner = runtimeContext?.get("repo-owner");
    const githubRepo = runtimeContext?.get("repo-name");
    const contentPath = runtimeContext?.get("content-path");
    const githubToken = process.env.GITHUB_TOKEN;
    if (!githubToken) {
      throw new Error("Missing required environment variable: GITHUB_TOKEN");
    }
    if (!githubOwner || !githubRepo || !contentPath) {
      throw new Error(
        "Repository context not found in runtime context. Ensure write-blog-post tool was called with proper owner/repo/contentPath values."
      );
    }
    const sanitizedFilename = title.toLowerCase().replace(/[<>:"/\\|?*]/g, "").replace(/[^\w\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "").trim() + ".md";
    let blogContent = content;
    if (!content.startsWith("---")) {
      const fs = await import('fs/promises');
      try {
        blogContent = await fs.readFile(filePath, "utf8");
      } catch (error) {
        console.warn(`\u26A0\uFE0F Could not read file content from ${filePath}, using provided content`);
      }
    }
    try {
      const result = await createGitHubPullRequest({
        owner: githubOwner,
        repo: githubRepo,
        title,
        content: blogContent,
        filename: sanitizedFilename,
        contentPath,
        baseBranch: "main",
        githubToken
      });
      console.log(`\u2705 Pull request created: ${result.pullRequestUrl}`);
      return {
        ...result,
        content,
        title,
        filePath,
        seoData
      };
    } catch (error) {
      console.error("\u274C Error creating GitHub pull request:", error);
      throw new Error(`Failed to create GitHub pull request: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }
});
const slackNotificationStep = createStep({
  id: "slack-notification-step",
  description: "Send Slack notification about the new blog post",
  inputSchema: createPullRequestOutputSchema,
  outputSchema: slackNotificationOutputSchema,
  execute: async ({ inputData, runtimeContext }) => {
    const { title, pullRequestUrl, fileUrl, seoData } = inputData;
    console.log(`\u{1F4F1} Sending Slack notification for: ${title}`);
    const githubOwner = runtimeContext?.get("repo-owner");
    const githubRepo = runtimeContext?.get("repo-name");
    const slackWebhookUrl = process.env.SLACK_WEBHOOK_URL;
    if (!slackWebhookUrl) {
      console.warn("\u26A0\uFE0F SLACK_WEBHOOK_URL not configured, skipping Slack notification");
      return {
        ...inputData,
        slackNotificationSent: false,
        slackMessage: "Slack webhook URL not configured"
      };
    }
    if (!githubOwner || !githubRepo) {
      throw new Error(
        "Repository context not found in runtime context. Ensure write-blog-post tool was called with proper owner/repo values."
      );
    }
    try {
      if (!seoData) {
        throw new Error("SEO data not found in input data");
      }
      const notificationMessage = formatBlogNotificationMessage({
        title,
        contentAngle: seoData.contentAngle,
        primaryKeyword: seoData.primaryKeyword.keyword,
        secondaryKeywords: seoData.secondaryKeywords.map((kw) => kw.keyword),
        estimatedTrafficPotential: seoData.estimatedTrafficPotential,
        pullRequestUrl,
        fileUrl,
        githubOwner,
        githubRepo
      });
      await sendSlackNotification({
        webhookUrl: slackWebhookUrl,
        message: notificationMessage
      });
      console.log(`\u2705 Slack notification sent for: ${title}`);
      return {
        ...inputData,
        slackNotificationSent: true,
        slackMessage: "Notification sent successfully"
      };
    } catch (error) {
      console.error("\u274C Error sending Slack notification:", error);
      return {
        ...inputData,
        slackNotificationSent: false,
        slackMessage: `Failed to send notification: ${error instanceof Error ? error.message : "Unknown error"}`
      };
    }
  }
});
const blogWritingWorkflow = createWorkflow({
  id: "blog-writing-workflow",
  description: "Research a topic, analyse the competitive landscape, outline the content, write the content, prepare the blog post, add images, create a GitHub pull request, and send Slack notification",
  inputSchema,
  outputSchema: slackNotificationOutputSchema
}).then(seoResearchStep).then(competitiveAnalysisStep).then(contentResearchAndOutlineStep).then(contentWritingStep).then(prepareBlogPostStep).then(addImagesStep).then(createPullRequestStep).then(slackNotificationStep).commit();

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
const writeBlogPostTool = createTool({
  id: "write-blog-post-tool",
  description: `Writes a blog post with repository-aware context. 
    
    This tool will:
    - Research SEO keywords for the topic
    - Analyze competitive landscape 
    - Generate comprehensive blog content
    - Create properly formatted markdown with frontmatter
    - Create a GitHub pull request
    - Send Slack notification`,
  inputSchema: z.object({
    topic: z.string().describe("The topic of the blog post that you wish to write about or target for SEO purposes"),
    brand: z.string().describe("The brand that you wish to publish the blog post for"),
    owner: z.string().describe("GitHub repository owner (e.g., 'alavida-ai')"),
    repo: z.string().describe("GitHub repository name (e.g., 'seo-blog-writer')"),
    contentPath: z.string().describe("Path to content directory where blog posts should be written (e.g., './apps/docs/content/blogs/')"),
    projectRoot: z.string().optional().describe("Optional: Path to project root directory containing .vibeflow (defaults to git root or current directory)")
  }),
  outputSchema: z.object({
    title: z.string().describe("The title of the blog post"),
    filePath: z.string().describe("The file path of the blog post")
  }),
  execute: async ({ context, mastra, runtimeContext }) => {
    const { topic, brand, owner, repo, contentPath, projectRoot: userProjectRoot } = context;
    const projectRoot = userProjectRoot || findProjectRoot();
    const vibeflowDir = join(projectRoot, ".vibeflow");
    const strategyDir = join(vibeflowDir, "strategy");
    const brandFundamentalsPath = join(strategyDir, "brandFundamentals.md");
    console.log(`\u{1F50D} Checking project structure in: ${projectRoot}...`);
    if (!existsSync(vibeflowDir)) {
      throw new Error(`\u274C Project not initialized. Please run 'vibeflow init' to set up the project structure.

Missing: .vibeflow directory`);
    }
    if (!existsSync(strategyDir)) {
      throw new Error(`\u274C Strategy directory missing. Please run 'vibeflow init' to set up the project structure.

Missing: .vibeflow/strategy directory`);
    }
    if (!existsSync(brandFundamentalsPath)) {
      throw new Error(`\u274C Brand fundamentals file missing. Please run 'vibeflow init' to create the template.

Missing: .vibeflow/strategy/brandFundamentals.md

This file should contain your brand strategy, positioning, and key messaging.`);
    }
    console.log(`\u2705 Project structure validated`);
    runtimeContext?.set("repo-owner", owner);
    runtimeContext?.set("repo-name", repo);
    runtimeContext?.set("content-path", contentPath);
    console.log(`\u{1F680} Starting blog post generation for: ${topic}`);
    console.log(`\u{1F4CD} Repository: ${owner}/${repo}`);
    console.log(`\u{1F4C1} Content path: ${contentPath}`);
    const run = await blogWritingWorkflow.createRunAsync({});
    const runResult = await run.start({
      inputData: {
        topic,
        brand
      },
      runtimeContext
    });
    console.log("\u{1F50D} Run result structure:", JSON.stringify(runResult, null, 2));
    const { title, filePath } = runResult.result;
    return {
      title,
      filePath
    };
  }
});

export { blogWritingWorkflow as b, contentWriterAgent as c, writeBlogPostTool as w };
