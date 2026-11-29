/** Invite rules: personal code + link, and a list of who joined. Points are paused. */
export const REFERRAL_KEY = "nanolingo:ref";

export const cleanCode = (raw: string | null | undefined) => (raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
export const inviteLink = (origin: string, code: string) => `${origin}/auth?ref=${encodeURIComponent(code)}`;
/** Phone accounts sign in with a derived address; show it back as a phone number. */
export function displayContact(contact: string | null, method: string) {
  if (!contact) return "";
  const phone = contact.match(/^(\d+)@telefone\.nanolingo\.app$/);
  return method === "phone" && phone ? `+${phone[1]}` : contact;
}
