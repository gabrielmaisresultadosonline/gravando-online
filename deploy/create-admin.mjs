// Cria ou redefine o administrador. A senha vem da variável ADMIN_PASSWORD (nunca de arquivo)
// e é guardada apenas como hash bcrypt. No primeiro acesso o sistema pede a troca da senha.
import bcrypt from "bcryptjs";
import pg from "pg";

const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? "";
if (!process.env.DATABASE_URL || !email) {
  console.error("Defina DATABASE_URL e ADMIN_EMAIL.");
  process.exit(1);
}
if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
  console.error("A senha precisa ter pelo menos 8 caracteres, com letras e números.");
  process.exit(1);
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const hash = await bcrypt.hash(password, 12);
await client.query(
  `INSERT INTO users (name, email, password_hash, role, status, must_change_password)
   VALUES ('Administrador', $1, $2, 'admin', 'active', true)
   ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'admin', status = 'active',
     must_change_password = true, updated_at = now()`,
  [email, hash],
);
await client.query("DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE email = $1)", [email]);
await client.end();
console.log(`Administrador pronto: ${email}`);
