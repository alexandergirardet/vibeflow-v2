import path__default from 'path';
import fs__default from 'fs/promises';

async function createBlog(title, content, format = "markdown") {
  const reportsDir = path__default.resolve(process.cwd(), "blogs");
  await fs__default.mkdir(reportsDir, { recursive: true });
  let outputPath = path__default.join(reportsDir, title + ".md");
  const blog = {
    title,
    content,
    format
  };
  while (true) {
    try {
      await fs__default.stat(outputPath);
      outputPath = path__default.join(reportsDir, title + ".md");
    } catch (error) {
      break;
    }
  }
  await fs__default.writeFile(outputPath, JSON.stringify(blog, null, 2), "utf8");
  return outputPath;
}

export { createBlog };
