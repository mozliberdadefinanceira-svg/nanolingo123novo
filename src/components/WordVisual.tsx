import type { Word } from "@/lib/content";

export function WordVisual({ word, size = "large" }: { word: Word; size?: "small" | "large" }) {
  const box = size === "large" ? "h-24 w-24 rounded-3xl" : "h-14 w-14 rounded-2xl";
  if (word.image)
    return <img src={word.image} alt={word.pt} className={`${box} shrink-0 border-2 border-border object-cover`} />;
  return (
    <span aria-hidden="true" className={`${box} grid shrink-0 place-items-center border-2 border-border bg-secondary ${size === "large" ? "text-5xl" : "text-3xl"}`}>
      {word.emoji ?? "📦"}
    </span>
  );
}
