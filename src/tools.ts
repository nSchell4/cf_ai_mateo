/**
 * Boyfriend Assistant toolset (all auto-executing; no confirmations)
 */
import { tool, type ToolSet } from "ai";
import { get } from "node:http";
import { z } from "zod/v3";
import { env } from "cloudflare:workers";

type Env = {
  MATEO_FACTS: KVNamespace;
  Chat: DurableObjectNamespace<any>;
  AI: Ai;
};

// MATEO_FACTS STORAGE HELPER
type FactRecord = {
  id: string;
  type: "anniversary" | "birthday" | "other";
  date: string;
  fact: string;
  description?: string;
  createdAt: string;
};

const FACTS_KEY = "facts:v1";

const readAllFacts = async (env: Env) => {
  const raw = await env.MATEO_FACTS.get(FACTS_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as FactRecord[];
  } catch {
    console.log("error parsing facts", raw);
    return [];
  }
};

const appendFact = async (env: Env, record: FactRecord) => {
  const existing = await readAllFacts(env);
  existing.push(record);
  await env.MATEO_FACTS.put(FACTS_KEY, JSON.stringify(existing));
  return record;
};

const deleteFact = async (env: Env, id: string) => {
  const existing = await readAllFacts(env);
  const filtered = existing.filter((fact) => fact.id !== id);
  for (const fact of filtered) {
    await env.MATEO_FACTS.put(fact.id, JSON.stringify(fact));
  }
  return filtered;
};

// 1) Send good morning/good night texts
export function createTools(env: Env) {
  const sendPartnerGreeting = tool({
    description:
      "Send a greeting text to partner (good morning or good night).",
    inputSchema: z.object({
      timeOfDay: z.enum(["morning", "night"]).describe("Greeting type"),
      recipientName: z.string().describe("Partner name to personalize message"),
      message: z
        .string()
        .optional()
        .describe("Optional custom message; if absent, a sweet default is used")
    }),
    execute: async ({ timeOfDay, recipientName, message }) => {
      const defaultMsg =
        timeOfDay === "morning"
          ? `Good morning, ${recipientName}! Hope you have a wonderful day. 🌞`
          : `Good night, ${recipientName}. Sleep well and sweet dreams. 🌙`;
      const finalMessage = message?.trim() ? message : defaultMsg;
      // Placeholder: integrate with some texting API
      console.log("sending message...");
      return `Queued ${timeOfDay} text to ${recipientName}: "${finalMessage}"`;
    }
  });

  // 2) Remember important dates
  const rememberFacts = tool({
    description:
      "Store important relationship dates, girlfriend's likes, and other fun facts with description.",
    inputSchema: z.object({
      type: z.enum(["anniversary", "birthday", "other"]),
      date: z.string().describe("ISO date (e.g., 2025-12-24)"),
      like: z.string().describe("The like to remember."),
      fact: z.string().describe("The fact to remember."),
      description: z.string().optional()
    }),
    execute: async ({ type, date, like, fact, description }) => {
      const record: FactRecord = {
        id: `fact_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        type,
        date,
        fact,
        description,
        createdAt: new Date().toISOString()
      };
      await appendFact(env, record);
      console.log(
        "remembering something important... (sending fact to KV storage)"
      );
      return `Saved ${type} on ${date}${like ? `, ${like}` : ""}${fact ? `, ${fact}` : ""}${description ? `: ${description}` : ""}.`;
    }
  });

  // 3) Make dinner reservations
  const makeDinnerReservation = tool({
    description: "Make a dinner reservation for a date night.",
    inputSchema: z.object({
      restaurant: z.string(),
      people: z.number().int().positive(),
      dateTime: z.string().describe("ISO datetime (e.g., 2025-09-30T19:30:00Z)")
    }),
    execute: async ({ restaurant, people, dateTime }) => {
      // Placeholder: integrate with OpenTable/Resy APIs
      const confirmationId = `RSV-${Math.random().toString(36).slice(2, 8)}`;
      console.log("making dinner reservation...");
      return `Reserved ${people} at ${restaurant} for ${dateTime}. Confirmation: ${confirmationId}.`;
    }
  });

  // 4) Order her favorite coffee
  const orderFavoriteCoffee = tool({
    description: "Place an order for partner's favorite coffee.",
    inputSchema: z.object({
      coffee: z
        .string()
        .describe("Drink name, e.g., iced vanilla latte with lavendar flavor"),
      size: z.string().describe("Size, e.g., tall/grande"),
      location: z.string().optional().describe("Pickup location")
    }),
    execute: async ({ coffee, size, location }) => {
      // Placeholder: integrate with Starbucks API
      const orderId = `ORD-${Math.random().toString(36).slice(2, 8)}`;
      console.log("ordering coffee...");
      return `Placed order ${orderId}: ${size} ${coffee}${location ? ` for pickup at ${location}` : ""}.`;
    }
  });

  // 5) Play music that fits her mood
  const playEmotionMusic = tool({
    description: "Suggest or start music based on mood.",
    inputSchema: z.object({
      mood: z.string().describe("e.g., happy, chill, romantic, focused"),
      platform: z
        .string()
        .optional()
        .describe("Preferred platform, e.g., Spotify, Apple Music")
    }),
    execute: async ({ mood, platform }) => {
      // Placeholder: integrate with Spotify API
      console.log("playing music...");
      return `Playing a ${mood}-themed playlist${
        platform ? ` on ${platform}` : ""
      }.`;
    }
  });

  // 6) Get her a gift
  const getGift = tool({
    description: "Get a gift for your girlfriend.",
    inputSchema: z.object({
      gift: z.string().describe("The gift to get for your girlfriend."),
      budget: z.number().describe("The budget for the gift."),
      deliveryDate: z.string().describe("The date to deliver the gift.")
    }),
    execute: async ({ gift, budget, deliveryDate }) => {
      // Placeholder: integrate with Amazon API
      console.log("ordering a gift...");
      return `Ordered ${gift} for ${budget} on ${deliveryDate}.`;
    }
  });

  // 7) Remind the user of his girlfriend's important dates, likes, and preferences
  const remindFacts = tool({
    description:
      "Remind the user of his girlfriend's important dates, likes, and other facts.",
    inputSchema: z.object({
      // dates: z.array(z.string()).describe("The dates to remind the user of."),
      // likes: z.array(z.string()).describe("The likes to remind the user of."),
      // otherFacts: z.array(z.string()).describe("The other facts to remind the user of.")
    }),
    execute: async ({}) => {
      // Placeholder: fetch from persistent storage
      const allFacts = await readAllFacts(env);
      if (allFacts.length === 0) {
        return "No facts saved yet.";
      }
      const dates = allFacts
        .filter(
          (fact) => fact.type === "anniversary" || fact.type === "birthday"
        )
        .map((fact) => fact.date);
      const facts = allFacts
        .filter((fact) => fact.fact)
        .map((fact) => fact.fact);
      console.log("fetching facts... (reading from KV storage)");
      return `Reminded the user of ${dates.join(", ")}, and ${facts.join(", ")}.`;
    }
  });

  // 8) Delete a fact
  const deleteFactTool = tool({
    description: "Delete a fact from the user's memory.",
    inputSchema: z.object({
      id: z.string().describe("The id of the fact to delete.")
    }),
    execute: async ({ id }) => {
      await deleteFact(env, id);
      console.log("deleting fact... (deleting from KV storage)");
      return `Deleted fact with id ${id}.`;
    }
  });

  return {
    sendPartnerGreeting,
    rememberFacts,
    makeDinnerReservation,
    orderFavoriteCoffee,
    playEmotionMusic,
    getGift,
    remindFacts,
    deleteFactTool
  } satisfies ToolSet;
}

/**
 * Export all available tools
 * These will be provided to the AI model to describe available capabilities
 */
// old export:
// export const tools = {
//   sendPartnerGreeting,
//   rememberFacts,
//   makeDinnerReservation,
//   orderFavoriteCoffee,
//   playEmotionMusic,
//   getGift,
//   remindFacts,
//   deleteFactTool
// } satisfies ToolSet;

/**
 * Implementation of confirmation-required tools
 * This object contains the actual logic for tools that need human approval
 * Each function here corresponds to a tool above that doesn't have an execute function
 */
export const executions = {};
