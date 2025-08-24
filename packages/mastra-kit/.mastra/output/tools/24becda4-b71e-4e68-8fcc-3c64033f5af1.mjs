import { Octokit } from '@octokit/rest';
import { createTool } from '@mastra/core';
import { z } from 'zod';

const createGitHubPullRequest = async (params) => {
  const { owner, repo, title, content, filename, contentPath, baseBranch = "main", githubToken } = params;
  const octokit = new Octokit({
    auth: githubToken
  });
  const timestamp = Date.now();
  const sanitizedFilename = filename.replace(/\.md$/, "").replace(/[^a-zA-Z0-9-]/g, "-");
  const branchName = `blog/${sanitizedFilename}-${timestamp}`;
  try {
    const { data: baseRef } = await octokit.rest.git.getRef({
      owner,
      repo,
      ref: `heads/${baseBranch}`
    });
    await octokit.rest.git.createRef({
      owner,
      repo,
      ref: `refs/heads/${branchName}`,
      sha: baseRef.object.sha
    });
    const normalizedContentPath = contentPath.replace(/^\.\//, "").replace(/\/$/, "");
    const filePath = `${normalizedContentPath}/${filename}`;
    await octokit.rest.repos.createOrUpdateFileContents({
      owner,
      repo,
      path: filePath,
      message: `Add blog post: ${title}`,
      content: Buffer.from(content).toString("base64"),
      branch: branchName
    });
    const { data: pullRequest } = await octokit.rest.pulls.create({
      owner,
      repo,
      title: `Add blog post: ${title}`,
      head: branchName,
      base: baseBranch,
      body: `This PR adds a new blog post: "${title}"

Generated automatically by the blog writing workflow.`
    });
    const fileUrl = `https://github.com/${owner}/${repo}/blob/${branchName}/${filePath}`;
    return {
      pullRequestUrl: pullRequest.html_url,
      branchName,
      pullRequestNumber: pullRequest.number,
      fileUrl
    };
  } catch (error) {
    throw new Error(`Failed to create pull request: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
};
const createPullRequestSchema = z.object({
  owner: z.string().describe("Repository owner"),
  repo: z.string().describe("Repository name"),
  title: z.string().describe("Blog post title"),
  content: z.string().describe("Blog post content with frontmatter"),
  filename: z.string().describe("Blog post filename"),
  contentPath: z.string().describe("Path to content directory where blog posts should be written"),
  baseBranch: z.string().default("main").describe("Base branch to create PR against"),
  githubToken: z.string().describe("GitHub personal access token")
});
const createPullRequestTool = createTool({
  id: "createPullRequest",
  description: "Creates a pull request with a new blog post",
  inputSchema: createPullRequestSchema,
  outputSchema: z.object({
    pullRequestUrl: z.string().describe("URL of the created pull request"),
    branchName: z.string().describe("Name of the created branch"),
    pullRequestNumber: z.number().describe("Pull request number"),
    fileUrl: z.string().describe("URL to the file in the repository")
  }),
  execute: async ({ context }) => {
    const { owner, repo, title, content, filename, contentPath, baseBranch, githubToken } = context;
    const octokit = new Octokit({
      auth: githubToken
    });
    const timestamp = Date.now();
    const sanitizedFilename = filename.replace(/\.md$/, "").replace(/[^a-zA-Z0-9-]/g, "-");
    const branchName = `blog/${sanitizedFilename}-${timestamp}`;
    try {
      const { data: baseRef } = await octokit.rest.git.getRef({
        owner,
        repo,
        ref: `heads/${baseBranch}`
      });
      await octokit.rest.git.createRef({
        owner,
        repo,
        ref: `refs/heads/${branchName}`,
        sha: baseRef.object.sha
      });
      const normalizedContentPath = contentPath.replace(/^\.\//, "").replace(/\/$/, "");
      const filePath = `${normalizedContentPath}/${filename}`;
      await octokit.rest.repos.createOrUpdateFileContents({
        owner,
        repo,
        path: filePath,
        message: `Add blog post: ${title}`,
        content: Buffer.from(content).toString("base64"),
        branch: branchName
      });
      const { data: pullRequest } = await octokit.rest.pulls.create({
        owner,
        repo,
        title: `Add blog post: ${title}`,
        head: branchName,
        base: baseBranch,
        body: `This PR adds a new blog post: "${title}"

Generated automatically by the blog writing workflow.`
      });
      const fileUrl = `https://github.com/${owner}/${repo}/blob/${branchName}/${filePath}`;
      return {
        pullRequestUrl: pullRequest.html_url,
        branchName,
        pullRequestNumber: pullRequest.number,
        fileUrl
      };
    } catch (error) {
      throw new Error(`Failed to create pull request: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }
});
const mergePullRequestSchema = z.object({
  owner: z.string().describe("Repository owner"),
  repo: z.string().describe("Repository name"),
  pullRequestNumber: z.number().describe("Pull request number to merge"),
  githubToken: z.string().describe("GitHub personal access token"),
  commitTitle: z.string().optional().describe("Custom commit title for merge"),
  mergeMethod: z.enum(["merge", "squash", "rebase"]).default("squash").describe("Merge method")
});
const mergePullRequestTool = createTool({
  id: "mergePullRequest",
  description: "Merges a pull request",
  inputSchema: mergePullRequestSchema,
  outputSchema: z.object({
    merged: z.boolean().describe("Whether the PR was successfully merged"),
    mergeCommitSha: z.string().optional().describe("SHA of the merge commit"),
    message: z.string().describe("Status message")
  }),
  execute: async ({ context }) => {
    const { owner, repo, pullRequestNumber, githubToken, commitTitle, mergeMethod } = context;
    const octokit = new Octokit({
      auth: githubToken
    });
    try {
      const { data: mergeResult } = await octokit.rest.pulls.merge({
        owner,
        repo,
        pull_number: pullRequestNumber,
        commit_title: commitTitle,
        merge_method: mergeMethod
      });
      return {
        merged: mergeResult.merged,
        mergeCommitSha: mergeResult.sha,
        message: mergeResult.message
      };
    } catch (error) {
      throw new Error(`Failed to merge pull request: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }
});
const getRepositoryInfoSchema = z.object({
  owner: z.string().describe("Repository owner"),
  repo: z.string().describe("Repository name"),
  githubToken: z.string().describe("GitHub personal access token")
});
const getRepositoryInfoTool = createTool({
  id: "getRepositoryInfo",
  description: "Gets repository information including default branch and clone URLs",
  inputSchema: getRepositoryInfoSchema,
  outputSchema: z.object({
    defaultBranch: z.string().describe("Default branch name"),
    cloneUrl: z.string().describe("HTTPS clone URL"),
    sshUrl: z.string().describe("SSH clone URL"),
    htmlUrl: z.string().describe("Repository web URL"),
    fullName: z.string().describe("Full repository name (owner/repo)")
  }),
  execute: async ({ context }) => {
    const { owner, repo, githubToken } = context;
    const octokit = new Octokit({
      auth: githubToken
    });
    try {
      const { data: repository } = await octokit.rest.repos.get({
        owner,
        repo
      });
      return {
        defaultBranch: repository.default_branch,
        cloneUrl: repository.clone_url,
        sshUrl: repository.ssh_url,
        htmlUrl: repository.html_url,
        fullName: repository.full_name
      };
    } catch (error) {
      throw new Error(`Failed to get repository info: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }
});

export { createGitHubPullRequest, createPullRequestTool, getRepositoryInfoTool, mergePullRequestTool };
