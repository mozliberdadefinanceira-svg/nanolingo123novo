import { z } from "zod";
import { countryOf, validPhone } from "./account";

export const authFormSchema = z.object({
  mode: z.enum(["signup", "login"]),
  method: z.enum(["phone", "email"]),
  country: z.string(),
  name: z.string().trim().max(80, "Usa até 80 caracteres no nome."),
  contact: z.string().trim().max(255, "O contacto é demasiado longo."),
  password: z.string().min(1, "Escreve uma palavra-passe."),
  confirmPw: z.string(),
}).superRefine((data, ctx) => {
  const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
  if (data.mode === "signup" && !data.name) issue("name", "Escreve o teu nome.");
  if (!data.contact) issue("contact", data.method === "phone" ? "Escreve o teu número de celular." : "Escreve o teu e-mail.");
  else if (data.method === "email" && !z.email().safeParse(data.contact).success) issue("contact", "Escreve um e-mail válido.");
  else if (data.method === "phone" && (!/^\d+$/.test(data.contact) || !validPhone(data.contact, countryOf(data.country)))) {
    const c = countryOf(data.country);
    issue("contact", `Confirma o celular: em ${c.name}, usa ${c.phoneLengths.join(" ou ")} dígitos, sem o indicativo +${c.dial}.`);
  }
  if (data.mode === "signup") {
    if (!data.confirmPw) issue("confirmPw", "Confirma a tua palavra-passe.");
    else if (data.password !== data.confirmPw) issue("confirmPw", "As palavras-passe não são iguais.");
  }
});