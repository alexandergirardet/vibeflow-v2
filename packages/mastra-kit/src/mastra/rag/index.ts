import { PgVector } from '@mastra/pg';
import dotenv from 'dotenv';

dotenv.config({ path: '/Users/alexandergirardet/Code/vibeflow-v2/packages/mastra-kit/.env' });
    
export const pgVector = new PgVector({
  connectionString: process.env.POSTGRES_CONNECTION_STRING!,
});