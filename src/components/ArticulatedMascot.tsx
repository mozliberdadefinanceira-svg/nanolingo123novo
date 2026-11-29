import { useId } from "react";
import { MASCOT_ASSETS } from "@/lib/mentor";
import { cn } from "@/lib/utils";

/** Independently pivot the original artwork; no replacement character or generated face. */
export function ArticulatedMascot({ speaking, listening, celebrating, className }: { speaking: boolean; listening: boolean; celebrating: boolean; className?: string | undefined }) {
  const id = useId().replace(/:/g, "");
  const image = <image href={MASCOT_ASSETS.full} width="778" height="841" />;
  const regions = {
    torso: "270,398 504,390 556,586 522,677 279,677 214,575",
    head: "124,0 561,0 586,319 545,384 462,416 299,409 228,383 207,326 126,322",
    arm: "174,327 239,320 268,383 302,422 302,518 224,542 146,504 144,388",
    book: "511,368 668,382 673,607 518,614 484,562 480,462",
    leftThigh: "284,662 405,674 368,750 245,750",
    leftFoot: "241,712 375,714 393,841 184,841 185,772",
    rightThigh: "415,673 509,662 536,754 427,754",
    rightFoot: "427,712 536,712 626,794 622,841 400,841 398,761",
  };
  const part = (name: keyof typeof regions, cls: string) => <g className={cls}><g clipPath={`url(#${id}-${name})`}>{image}</g></g>;
  return <svg viewBox="100 0 600 860" role="img" aria-label="NanoLingo com o livro B2" className={cn("nano-rig", className)} data-speaking={speaking} data-listening={listening} data-celebrating={celebrating}>
    <defs>
      {Object.entries(regions).map(([name, points]) => <clipPath id={`${id}-${name}`} key={name}><polygon points={points} /></clipPath>)}
      <clipPath id={`${id}-mouth`}><path d="M366 314 Q409 329 471 296 Q474 365 418 379 Q378 375 366 314" /></clipPath>
      <clipPath id={`${id}-eye-left`}><ellipse cx="322" cy="270" rx="58" ry="62" /></clipPath>
      <clipPath id={`${id}-eye-right`}><ellipse cx="489" cy="237" rx="48" ry="61" /></clipPath>
    </defs>
    <g className="nano-pose"><g className="nano-body">
      {part("leftThigh", "nano-thigh-left")}{part("leftFoot", "nano-foot-left")}
      {part("rightThigh", "nano-thigh-right")}{part("rightFoot", "nano-foot-right")}
      {part("torso", "nano-torso")}{part("arm", "nano-arm")}{part("book", "nano-book")}
      <g className="nano-head">
        <g clipPath={`url(#${id}-head)`}>{image}</g>
        <path className="nano-face-patch" d="M366 314 Q409 329 471 296 Q474 365 418 379 Q378 375 366 314" />
        <ellipse className="nano-face-patch" cx="322" cy="270" rx="58" ry="62" />
        <ellipse className="nano-face-patch" cx="489" cy="237" rx="48" ry="61" />
        <g className="nano-mouth"><g clipPath={`url(#${id}-mouth)`}>{image}</g></g>
        <g className="nano-eye-left"><g clipPath={`url(#${id}-eye-left)`}>{image}</g></g>
        <g className="nano-eye-right"><g clipPath={`url(#${id}-eye-right)`}>{image}</g></g>
      </g>
    </g></g>
  </svg>;
}