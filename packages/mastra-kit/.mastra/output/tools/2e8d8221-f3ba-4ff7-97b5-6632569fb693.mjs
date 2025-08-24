import { createTool } from '@mastra/core';
import { tavily } from '@tavily/core';
import { z } from 'zod';

const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });
async function imageSearch(query) {
  let images = [];
  const diagramres = await tvly.search(query, {
    searchDepth: "basic",
    includeImages: true,
    includeImageDescriptions: true
  });
  const diagram = diagramres.images[0];
  if (diagram.url) {
    images.push(diagram.url);
  }
  console.log(images);
  return images;
}
const searchImage = createTool({
  id: "search-image",
  description: "Search the web for images based on a query.",
  inputSchema: z.object({
    searchQuery: z.string().describe("The query to search for images.")
  }),
  outputSchema: z.object({
    images: z.array(z.string()).optional().describe("The array of image URLs")
  }),
  execute: async ({ context }) => {
    const images = await imageSearch(context.searchQuery);
    return { images };
  }
});

export { imageSearch, searchImage };
