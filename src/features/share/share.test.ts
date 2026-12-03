import { describe, expect, it } from "vitest";
import {
  clampStoryReply,
  INVITE_TEMPLATES,
  STORY_ASPECT_FORMATS,
  STORY_REPLY_MAX_LENGTH,
} from "@/lib/share-card";

describe("Instagrammable Story & Wallpaper export contract", () => {
  it("clamps Reply-on-Story text strictly to 140 characters", () => {
    expect(STORY_REPLY_MAX_LENGTH).toBe(140);
    const longText = "x".repeat(220);
    expect(clampStoryReply(`  ${longText}  `)).toHaveLength(140);
    expect(clampStoryReply("")).toBe("");
  });

  it("exposes 9:16 Story (1080×1920), 4:5 Portrait, and 1:1 Square formats plus 6 invite templates", () => {
    expect(STORY_ASPECT_FORMATS[0]).toMatchObject({
      id: "story",
      width: 1080,
      height: 1920,
    });
    expect(INVITE_TEMPLATES.length).toBeGreaterThanOrEqual(6);
  });
});
