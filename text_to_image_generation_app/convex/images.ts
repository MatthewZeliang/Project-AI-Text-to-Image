import { v } from "convex/values";
import { query, mutation, action, internalQuery, internalMutation, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { getAuthUserId } from "@convex-dev/auth/server";
import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: process.env.CONVEX_OPENAI_BASE_URL,
  apiKey: process.env.CONVEX_OPENAI_API_KEY,
});

export const getUserGenerations = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }

    const generations = await ctx.db
      .query("imageGenerations")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(20);

    return Promise.all(
      generations.map(async (generation) => ({
        ...generation,
        imageUrl: generation.storageId 
          ? await ctx.storage.getUrl(generation.storageId)
          : null,
      }))
    );
  },
});

export const createGeneration = mutation({
  args: {
    prompt: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Must be logged in to generate images");
    }

    const generationId = await ctx.db.insert("imageGenerations", {
      userId,
      prompt: args.prompt,
      status: "pending",
    });

    // Schedule the image generation
    await ctx.scheduler.runAfter(0, internal.images.generateImage, {
      generationId,
    });

    return generationId;
  },
});

export const generateImage = internalAction({
  args: {
    generationId: v.id("imageGenerations"),
  },
  handler: async (ctx, args) => {
    try {
      // Get the generation request
      const generation = await ctx.runQuery(internal.images.getGeneration, {
        generationId: args.generationId,
      });

      if (!generation) {
        throw new Error("Generation not found");
      }

      // Generate image using DALL-E
      const response = await openai.images.generate({
        model: "dall-e-3",
        prompt: generation.prompt,
        n: 1,
        size: "1024x1024",
        quality: "standard",
      });

      const imageUrl = response.data?.[0]?.url;
      if (!imageUrl) {
        throw new Error("No image URL returned from OpenAI");
      }

      // Download the image
      const imageResponse = await fetch(imageUrl);
      if (!imageResponse.ok) {
        throw new Error("Failed to download generated image");
      }

      const imageBlob = await imageResponse.blob();
      
      // Upload to Convex storage
      const storageId = await ctx.storage.store(imageBlob);

      // Update the generation record
      await ctx.runMutation(internal.images.updateGeneration, {
        generationId: args.generationId,
        storageId,
        status: "completed",
      });

    } catch (error) {
      console.error("Image generation failed:", error);
      
      // Update the generation record with error
      await ctx.runMutation(internal.images.updateGeneration, {
        generationId: args.generationId,
        status: "failed",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },
});

export const getGeneration = internalQuery({
  args: {
    generationId: v.id("imageGenerations"),
  },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.generationId);
  },
});

export const updateGeneration = internalMutation({
  args: {
    generationId: v.id("imageGenerations"),
    storageId: v.optional(v.id("_storage")),
    status: v.union(v.literal("pending"), v.literal("completed"), v.literal("failed")),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { generationId, ...updates } = args;
    await ctx.db.patch(generationId, updates);
  },
});
