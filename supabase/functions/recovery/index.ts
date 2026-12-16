// CapEdu Valley: отправка кода восстановления пароля на Gmail (SMTP, пароль приложения Google).
// Деплой (один раз, из папки проекта): supabase functions deploy recovery --no-verify-jwt
// Секреты задаются в Supabase, в репозиторий не попадают:
//   supabase secrets set GMAIL_USER=адрес@gmail.com GMAIL_APP_PASSWORD=xxxxxxxxxxxxxxxx
// SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY Supabase подставляет сам.
// Ответ всегда одинаковый: по нему нельзя понять, есть ли такой игрок и есть ли у него почта.
import nodemailer from 'npm:nodemailer@6';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

// письмо: код крупно, срок и предупреждение, если письма не ждали
export function letter(nick: string, code: string) {
  const text =
    `Привет, ${nick}!\n\n` +
    `Код для смены пароля в CapEdu Valley: ${code}\n\n` +
    `Код действует 15 минут. Если ты не просил(а) восстановление, просто проигнорируй это письмо: пароль не изменится.`;
  const html =
    `<p>Привет, ${nick}!</p>` +
    `<p>Код для смены пароля в CapEdu Valley:</p>` +
    `<p style="font-size:28px;letter-spacing:6px;font-weight:bold">${code}</p>` +
    `<p>Код действует 15 минут. Если ты не просил(а) восстановление, просто проигнорируй это письмо: пароль не изменится.</p>`;
  return { subject: 'CapEdu Valley: код восстановления', text, html };
}

export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch, mail?: Mailer): Promise<Response> {
  const send = mail || gmailMailer(env);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ err: 'bad_act' }, 405);
  let nick = '';
  try {
    const b = await req.json();
    nick = typeof b.nick === 'string' ? b.nick.trim().slice(0, 40) : '';
  } catch (_) { /* пустой запрос — всё равно отвечаем одинаково */ }
  if (nick) {
    try {
      const r = await fetchFn(env.url + '/rest/v1/rpc/recovery_issue', {
        method: 'POST',
        headers: { apikey: env.serviceKey, Authorization: 'Bearer ' + env.serviceKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_nick: nick }),
      });
      const d = r.ok ? await r.json() : null;
      if (d && d.email && d.code) {
        const m = letter(d.nick, d.code);
        try {
          await send(d.email, m.subject, m.text, m.html);
        } catch (e) {
          // почту в лог не пишем: только тип ошибки почтового сервера
          const x = e as { name?: string; code?: string; responseCode?: number };
          console.error('mail failed', x.name, x.code, x.responseCode);
        }
      }
    } catch (e) {
      console.error('recovery failed', (e as Error).name);
    }
  }
  return json({ ok: true });
}

type Env = { url: string; serviceKey: string; gmailUser: string; gmailPass: string };
type Mailer = (to: string, subject: string, text: string, html: string) => Promise<unknown>;

// отправка через SMTP Gmail: адрес и пароль приложения берутся из секретов функции
function gmailMailer(env: Env): Mailer {
  const t = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: env.gmailUser, pass: env.gmailPass },
  });
  return (to, subject, text, html) => t.sendMail({ from: `CapEdu Valley <${env.gmailUser}>`, to, subject, text, html });
}

// в Supabase функция запускается сама; в тестах handle() вызывается напрямую
// deno-lint-ignore no-explicit-any
const D = (globalThis as any).Deno;
if (D && D.env && typeof D.serve === 'function' && !(globalThis as any).__noServe) {
  D.serve((req: Request) => handle(req, {
    url: D.env.get('SUPABASE_URL'),
    serviceKey: D.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    gmailUser: D.env.get('GMAIL_USER'),
    gmailPass: D.env.get('GMAIL_APP_PASSWORD'),
  }));
}
