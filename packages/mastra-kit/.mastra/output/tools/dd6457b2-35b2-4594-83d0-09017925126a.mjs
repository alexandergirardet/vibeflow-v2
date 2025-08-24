import * as fs from 'fs/promises';
import * as path from 'path';

async function createReport(filename, content, format = "markdown", outputDir = "reports") {
  const extension = format === "markdown" ? ".md" : ".txt";
  const baseFilename = filename.endsWith(".md") || filename.endsWith(".txt") ? filename.substring(0, filename.lastIndexOf(".")) : filename;
  const reportsDir = path.resolve(process.cwd(), outputDir);
  await fs.mkdir(reportsDir, { recursive: true });
  let counter = 0;
  let uniqueFilename = `${baseFilename}${extension}`;
  let outputPath = path.join(reportsDir, uniqueFilename);
  while (true) {
    try {
      await fs.stat(outputPath);
      counter++;
      uniqueFilename = `${baseFilename}-${counter}${extension}`;
      outputPath = path.join(reportsDir, uniqueFilename);
    } catch (error) {
      break;
    }
  }
  await fs.writeFile(outputPath, content, "utf8");
  return outputPath;
}
function generateMetaDescription(content, maxLength = 160) {
  const cleanContent = content.replace(/#{1,6}\s+/g, "").replace(/\*\*(.*?)\*\*/g, "$1").replace(/\*(.*?)\*/g, "$1").replace(/\[(.*?)\]\(.*?\)/g, "$1").replace(/```[\s\S]*?```/g, "").replace(/`(.*?)`/g, "$1").replace(/<[^>]*>/g, "").replace(/\n+/g, " ").trim();
  const sentences = cleanContent.split(/[.!?]+/).filter((s) => s.trim().length > 20);
  let description = sentences[0]?.trim() || "";
  if (description.length < 80 && sentences[1]) {
    description += ". " + sentences[1].trim();
  }
  if (description.length > maxLength) {
    description = description.substring(0, maxLength);
    const lastSpace = description.lastIndexOf(" ");
    if (lastSpace > 0) {
      description = description.substring(0, lastSpace);
    }
    description += "...";
  }
  return description || "Discover insights and actionable strategies in this comprehensive guide.";
}
function extractFeaturedImage(content) {
  const markdownImageMatch = content.match(/!\[.*?\]\((https?:\/\/[^\s)]+)\)/);
  if (markdownImageMatch) {
    return markdownImageMatch[1];
  }
  const htmlImageMatch = content.match(/<img[^>]+src=["']([^"']+)["'][^>]*>/);
  if (htmlImageMatch) {
    return htmlImageMatch[1];
  }
  return null;
}
async function writeBlogPost(filename, content, title, seoData, contentPath) {
  const baseFilename = filename.endsWith(".md") || filename.endsWith(".txt") ? filename.substring(0, filename.lastIndexOf(".")) : filename;
  const defaultContentPath = "docs/content/blogs";
  const resolvedContentPath = contentPath || defaultContentPath;
  const blogsDir = path.resolve(process.cwd(), resolvedContentPath);
  await fs.mkdir(blogsDir, { recursive: true });
  let counter = 0;
  let uniqueFilename = `${baseFilename}.md`;
  let outputPath = path.join(blogsDir, uniqueFilename);
  while (true) {
    try {
      await fs.stat(outputPath);
      counter++;
      uniqueFilename = `${baseFilename}-${counter}.md`;
      outputPath = path.join(blogsDir, uniqueFilename);
    } catch (error) {
      break;
    }
  }
  const metaDescription = generateMetaDescription(content);
  const featuredImage = extractFeaturedImage(content);
  const publishDate = (/* @__PURE__ */ new Date()).toISOString();
  const slug = uniqueFilename.replace(".md", "");
  let frontmatter = `---
title: "${title}"
description: "${metaDescription}"
date: ${publishDate.split("T")[0]}
publishedAt: ${publishDate}
slug: "${slug}"
draft: false
author:
  name: "Send.it Team"
  url: "https://send.it"
  image: "https://send.it/logo.png"`;
  if (featuredImage) {
    frontmatter += `
image: "${featuredImage}"
featuredImage:
  url: "${featuredImage}"
  alt: "${title}"
  width: 1200
  height: 630`;
  }
  if (seoData) {
    const keywords = [
      seoData.primaryKeyword.keyword,
      ...seoData.secondaryKeywords.map((k) => k.keyword)
    ];
    frontmatter += `
keywords: ${JSON.stringify(keywords)}
seo:
  title: "${title}"
  description: "${metaDescription}"
  keywords: ${JSON.stringify(keywords)}
  primaryKeyword: "${seoData.primaryKeyword.keyword}"
  searchVolume: ${seoData.primaryKeyword.searchVolume}
  difficulty: ${seoData.primaryKeyword.difficulty}
  intent: "${seoData.primaryKeyword.intent}"
  contentAngle: "${seoData.contentAngle}"
  estimatedTrafficPotential: ${seoData.estimatedTrafficPotential}
  canonical: "https://send.it/blog/${slug}"
openGraph:
  title: "${title}"
  description: "${metaDescription}"
  type: "article"
  url: "https://send.it/blog/${slug}"
  siteName: "Send.it Blog"
  locale: "en_US"`;
    if (featuredImage) {
      frontmatter += `
  images:
    - url: "${featuredImage}"
      width: 1200
      height: 630
      alt: "${title}"`;
    }
    frontmatter += `
twitter:
  card: "summary_large_image"
  site: "@senditapp"
  creator: "@senditapp"
  title: "${title}"
  description: "${metaDescription}"`;
    if (featuredImage) {
      frontmatter += `
  image: "${featuredImage}"`;
    }
    frontmatter += `
article:
  publishedTime: ${publishDate}
  modifiedTime: ${publishDate}
  author: "Send.it Team"
  section: "Technology"
  tags: ${JSON.stringify(keywords)}
schema:
  type: "BlogPosting"
  headline: "${title}"
  description: "${metaDescription}"
  datePublished: ${publishDate}
  dateModified: ${publishDate}
  author:
    type: "Organization"
    name: "Send.it"
    url: "https://send.it"
  publisher:
    type: "Organization"
    name: "Send.it"
    url: "https://send.it"
    logo: "https://send.it/logo.png"
  mainEntityOfPage: "https://send.it/blog/${slug}"`;
    if (featuredImage) {
      frontmatter += `
  image: "${featuredImage}"`;
    }
    frontmatter += `
targeting:
  secondaryKeywords:`;
    seoData.secondaryKeywords.forEach((keyword) => {
      frontmatter += `
    - keyword: "${keyword.keyword}"
      searchVolume: ${keyword.searchVolume}
      relevance: "${keyword.relevance}"`;
    });
  }
  frontmatter += `
---

`;
  const fullContent = frontmatter + content;
  await fs.writeFile(outputPath, fullContent, "utf8");
  return outputPath;
}

export { createReport, writeBlogPost };
