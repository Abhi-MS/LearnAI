import { z } from "zod";
import { MAX_CATEGORY_LENGTH, MAX_TOPIC_LENGTH } from "../topic-limits";

export const generatedPlanSchema = z.object({
  categories: z.array(z.object({
    name: z.string().trim().min(1).max(MAX_CATEGORY_LENGTH),
    topics: z.array(z.string().trim().min(1).max(MAX_TOPIC_LENGTH)).length(2),
    suggestedTopic: z.string().trim().min(1).max(MAX_TOPIC_LENGTH).optional(),
  })).length(3),
}).superRefine(({ categories }, ctx) => {
  if (new Set(categories.map((category) => category.name.toLowerCase())).size !== 3) {
    ctx.addIssue({ code: "custom", message: "Categories must be distinct." });
  }
  for (const category of categories) {
    if (new Set(category.topics.map((topic) => topic.toLowerCase())).size !== 2) {
      ctx.addIssue({ code: "custom", message: "Topics must be distinct within each category." });
    }
    if (category.suggestedTopic && category.topics.some((topic) => topic.toLowerCase() === category.suggestedTopic?.toLowerCase())) {
      ctx.addIssue({ code: "custom", message: "Suggested topic must differ from starter topics." });
    }
  }
});
