/** One hardware owner across recognition, offline practice and saved voice capsules. */
let owner: symbol | null = null;
export function acquireMicrophone(): (() => void) | null {
  if (owner) return null;
  const token = Symbol("microphone");
  owner = token;
  return () => { if (owner === token) owner = null; };
}