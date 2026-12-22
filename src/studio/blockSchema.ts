import { z } from 'zod';
import { elementSchema } from '../model/schema.js';

const blockHeight = z.number().min(0).max(20_000);

// Frames are relative to the top of the block.
export const blockSchema = z.object({
  name: z.string().trim().min(1).max(80),
  direction: z.enum(['ltr', 'rtl']),
  height: z.object({ desktop: blockHeight, mobile: blockHeight }),
  elements: z.array(elementSchema).min(1).max(200),
});

export type Block = z.infer<typeof blockSchema>;
export type SavedBlock = Block & { id: string };
