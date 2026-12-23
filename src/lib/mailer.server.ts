// Envio de e-mail por SMTP (configurado no .env da VPS). Sem SMTP, retorna false.
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  const host = process.env["SMTP_HOST"];
  if (!host) return false;
  try {
    const nodemailer = (await import("nodemailer")).default;
    const port = Number(process.env["SMTP_PORT"] ?? 587);
    const user = process.env["SMTP_USER"];
    const pass = process.env["SMTP_PASS"];
    const transport = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      ...(user && pass ? { auth: { user, pass } } : {}),
    });
    await transport.sendMail({ from: process.env["SMTP_FROM"] ?? user ?? "nao-responda@gravando.online", to, subject, text });
    return true;
  } catch (e) {
    console.error("[mail] falha ao enviar", e instanceof Error ? e.message : e);
    return false;
  }
}
