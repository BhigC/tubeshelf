import { z } from 'zod';

export interface QuizItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonStep {
  id: string;
  title: string;
  startSec: number;
  endSec: number;
  summary: string;
  quiz: QuizItem;
}

export interface ShoppableItem {
  id: string;
  name: string;
  brand: string;
  priceUsd: number;
  timestampSec: number;
  stepId: string;
  affiliateUrl: string;
  category: string;
  isSponsored: boolean;
  sponsorCpaUsd: number;
  clicks: number;
  purchases: number;
}

export interface ClassroomRoom {
  id: string;
  slug: string;
  youtubeId: string;
  youtubeUrl: string;
  title: string;
  creatorName: string;
  category: string;
  thumbnailUrl: string;
  durationSec: number;
  steps: LessonStep[];
  items: ShoppableItem[];
  earningsUsd: number;
  totalOrders: number;
  activeLearners: number;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  roomSlug: string;
  itemIds: string[];
  isBundle: boolean;
  subtotalUsd: number;
  discountUsd: number;
  totalUsd: number;
  creatorShareUsd: number;
  platformShareUsd: number;
  poolShareUsd: number;
  buyerName: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  sender: string;
  role: 'creator' | 'learner' | 'system';
  text: string;
  timestampSec: number;
  createdAt: string;
}

export const GenerateRoomRequestSchema = z.object({
  youtubeUrl: z.string().trim().min(1),
});

export const CreateOrderRequestSchema = z.object({
  roomSlug: z.string().trim().min(1),
  itemIds: z.array(z.string().min(1)).min(1),
  isBundle: z.boolean().default(false),
  buyerName: z.string().trim().min(1).max(60).optional(),
});

export const SponsorSlotRequestSchema = z.object({
  roomSlug: z.string().trim().min(1),
  timestampSec: z.number().int().min(0),
  name: z.string().trim().min(2).max(80),
  brand: z.string().trim().min(1).max(60),
  priceUsd: z.number().positive(),
  sponsorCpaUsd: z.number().positive(),
  affiliateUrl: z
    .string()
    .url()
    .refine((val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    }, 'Affiliate URL must use http or https')
    .optional(),
});
