import { useSyncExternalStore } from "react";
import { Volume2, User } from "lucide-react";
import { lastRecording, subscribeRecording } from "@/lib/mirror";
import { speak, cancelSpeech } from "@/lib/speech";

/** "Ouça a si mesmo": the learner's own take side by side with the native reference. */
export function VoiceMirror({ text }: { text: string }) {
  const url = useSyncExternalStore(subscribeRecording, lastRecording, () => null);
  if (!url) return null;
  return (
    <div className="mt-3 rounded-2xl bg-card/80 p-3 text-left">
      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">🪞 Espelho de voz</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button onClick={() => { cancelSpeech(); void new Audio(url).play(); }} className="flex items-center justify-center gap-2 rounded-xl bg-secondary py-2 text-sm font-bold text-secondary-foreground"><User className="h-4 w-4" />A tua voz</button>
        <button onClick={() => speak(text)} className="flex items-center justify-center gap-2 rounded-xl bg-secondary py-2 text-sm font-bold text-secondary-foreground"><Volume2 className="h-4 w-4" />Nativa 🇺🇸</button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Ouve as duas. O teu sotaque é parte de ti — e já se entende! 💜</p>
    </div>
  );
}
