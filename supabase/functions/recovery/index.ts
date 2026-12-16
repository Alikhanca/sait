// CapEdu Valley: отправка кода восстановления пароля через Resend.
// Деплой (один раз, из папки проекта): supabase functions deploy recovery --no-verify-jwt
// Секреты задаются в Supabase, в репозиторий не попадают:
//   supabase secrets set RESEND_API_KEY=re_... RECOVERY_FROM="CapEdu Valley <noreply@ваш-домен>"
// SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY Supabase подставляет сам.
// Ответ всегда одинаковый: по нему нельзя понять, есть ли такой игрок и есть ли у него почта.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } });

export type Env = { url: string; serviceKey: string; resendKey: string; from: string };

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

export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch): Promise<Response> {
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
        const s = await fetchFn('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + env.resendKey, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: env.from, to: [d.email], subject: m.subject, text: m.text, html: m.html }),
        });
        // почту в лог не пишем: только статус ответа почтового сервиса
        if (!s.ok) console.error('resend status', s.status);
      }
    } catch (e) {
      console.error('recovery failed', (e as Error).name);
    }
  }
  return json({ ok: true });
}

// в Supabase функция запускается сама; в тестах handle() вызывается напрямую
// deno-lint-ignore no-explicit-any
const D = (globalThis as any).Deno;
if (D && D.env && typeof D.serve === 'function' && !(globalThis as any).__noServe) {
  D.serve((req: Request) => handle(req, {
    url: D.env.get('SUPABASE_URL'),
    serviceKey: D.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    resendKey: D.env.get('RESEND_API_KEY'),
    from: D.env.get('RECOVERY_FROM'),
  }));
}
