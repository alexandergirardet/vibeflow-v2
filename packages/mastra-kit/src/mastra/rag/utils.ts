import { MDocument } from "@mastra/rag";
import fs from "fs";

export function extractTitle(filename: string): string {
    // Remove file extension and clean up the filename
    return filename
      .replace('.txt', '')
      .replace('.md', '')
      .replace(/_transcript_(named|grouped)$/, '')
      .replace(/[_]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  
  export async function processFile(filePath: string): Promise<{ title: string; doc: MDocument }> {
    const title = extractTitle(filePath);
    const content = fs.readFileSync(filePath, 'utf-8');
    const doc = MDocument.fromText(content);
    return { title, doc };
  }

export interface Metadata {
    title: string;
    type: 'transcript' | 'strategy';
    source: string;
    text: string;
}

export function getMetadata({ title, type, source, text }: Metadata): Metadata {
    return { title, type, source, text };
}