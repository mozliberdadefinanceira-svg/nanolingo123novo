import { describe, expect, it } from "vitest";
import { claimReward, gameAchievement, REWARDS, rewardWords } from "@/lib/rewards";
import { bookWords } from "@/lib/mentor";
import { DEFAULT } from "@/lib/progress";

describe("collectible game rewards", () => {
  it("unlocks a surprise for a combo and not an isolated correct answer", () => {
    expect(gameAchievement({ combo: 1, score: 10, previousHigh: 0, finished: false })).toBeNull();
    expect(gameAchievement({ combo: 3, score: 30, previousHigh: 0, finished: false })).toBe("combo");
  });
  it("unlocks record and victory chests, but not an empty round", () => {
    expect(gameAchievement({ combo: 0, score: 100, previousHigh: 80, finished: true })).toBe("record");
    expect(gameAchievement({ combo: 0, score: 60, previousHigh: 80, finished: true, won: true })).toBe("win");
    expect(gameAchievement({ combo: 0, score: 0, previousHigh: 0, finished: true, won: true })).toBeNull();
  });
  it("claims each achievement once without duplicates", () => {
    const first = claimReward(undefined, "run:combo", 0);
    expect(first.reward?.id).toBe("voice-gold");
    const again = claimReward(first.collection, "run:combo", 0.9);
    expect(again.reward).toBeNull();
    expect(again.collection.ids).toEqual(["voice-gold"]);
    expect(claimReward(first.collection, "run:finish", 0).reward?.id).toBe("movie-master");
  });
  it("saves American expressions in the shared B2 notebook", () => {
    const collection = { ids: ["rain-check", "voice-gold"], claims: ["game:finish"] };
    expect(rewardWords(collection).map((word) => word.en)).toEqual(["Can I take a rain check?"]);
    expect(bookWords({ ...DEFAULT, rewards: collection }).some((word) => word.id === "reward-rain-check")).toBe(true);
    expect(REWARDS.filter((reward) => reward.kind === "title").map((reward) => reward.kind === "title" ? reward.title : "")).toEqual(expect.arrayContaining(["Voz de Ouro", "Mestre dos Filmes"]));
  });
  it("stops awarding rather than duplicating a complete collection", () => {
    const result = claimReward({ ids: REWARDS.map((reward) => reward.id), claims: [] }, "next", 0.5);
    expect(result.reward).toBeNull();
    expect(result.collection.ids).toHaveLength(REWARDS.length);
  });
});