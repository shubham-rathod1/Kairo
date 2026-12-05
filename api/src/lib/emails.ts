/**
 * Kairo's account emails, each as a subject, a plain-text body and an HTML body.
 *
 * Deliberately plain: no images, no web fonts, no remote CSS and no tracked links, so nothing loads
 * from a server when the email is opened and it looks the same in Gmail, Outlook and Apple Mail.
 * Table layout with inline styles because many mail apps ignore <style> blocks. Colours follow the app
 * (cool stone surface, ink text, Sunglow gold accent).
 */
import { config } from '../config.js';

export type Email = { subject: string; text: string; html: string };

const C = {
  page: '#F4F5F6',
  card: '#FFFFFF',
  ink: '#15181C',
  muted: '#5F6670',
  hairline: '#E3E6E9',
  gold: '#EDB158',
  goldSoft: '#FBEFD9',
  goldText: '#8A5A00',
};
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Inter, Helvetica, Arial, sans-serif";
const MONO = "'SF Mono', SFMono-Regular, Menlo, Consolas, 'Roboto Mono', 'Courier New', monospace";

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

const support = () => config.MAIL_SUPPORT;

/** The shared frame: wordmark, a card with the content, and a quiet footer. */
function layout(opts: { preheader: string; title: string; body: string }): string {
  const s = esc(support());
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(opts.title)}</title>
</head>
<body style="margin:0;padding:0;background:${C.page};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.page};">
<tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
    <tr><td style="padding:0 4px 20px 4px;font-family:${FONT};">
      <span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${C.gold};vertical-align:middle;"></span>
      <span style="font-size:15px;font-weight:800;letter-spacing:4px;color:${C.ink};vertical-align:middle;padding-left:8px;">KAIRO</span>
    </td></tr>
    <tr><td style="background:${C.card};border:1px solid ${C.hairline};border-radius:16px;padding:32px 28px;font-family:${FONT};color:${C.ink};">
      <h1 style="margin:0 0 12px 0;font-size:22px;line-height:28px;font-weight:700;color:${C.ink};">${esc(opts.title)}</h1>
      ${opts.body}
    </td></tr>
    <tr><td style="padding:20px 8px 0 8px;font-family:${FONT};font-size:12px;line-height:18px;color:${C.muted};text-align:center;">
      Questions? Write to <a href="mailto:${s}" style="color:${C.muted};text-decoration:underline;">${s}</a><br>
      Kairo by Nitara &middot; Automatic security email
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}

const p = (html: string, extra = '') => `<p style="margin:0 0 16px 0;font-size:15px;line-height:23px;color:${C.ink};${extra}">${html}</p>`;
const small = (html: string) => `<p style="margin:0;font-size:13px;line-height:20px;color:${C.muted};">${html}</p>`;

/** The 6-digit password reset code. */
export function resetCodeEmail(code: string, minutes: number): Email {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  const subject = `${spaced} is your Kairo reset code`;
  const text = [
    'Reset your Kairo password',
    '',
    `Your code: ${code}`,
    '',
    `Enter it in the Kairo app within ${minutes} minutes. It works once, and only the newest code works.`,
    '',
    "Didn't ask for this? You can ignore this email. Your password stays the same and nobody can change it without this code.",
    '',
    'Kairo will never ask you for this code by phone, chat or email.',
    '',
    `Questions? ${support()}`,
    'Kairo by Nitara',
  ].join('\n');
  const body = [
    p('Enter this code in the Kairo app to choose a new password.'),
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px 0;">
      <tr><td align="center" style="background:${C.goldSoft};border:1px solid ${C.gold};border-radius:12px;padding:20px 12px;">
        <div style="font-family:${MONO};font-size:34px;line-height:40px;font-weight:700;letter-spacing:10px;color:${C.ink};">${esc(code)}</div>
        <div style="font-family:${FONT};font-size:13px;line-height:18px;color:${C.goldText};padding-top:6px;">Expires in ${minutes} minutes &middot; works once</div>
      </td></tr>
    </table>`,
    p("<strong>Didn't ask for this?</strong> Ignore this email. Your password stays the same, and nobody can change it without this code."),
    `<div style="border-top:1px solid ${C.hairline};margin:4px 0 16px 0;"></div>`,
    small('Kairo will never ask you for this code by phone, chat or email. Only enter it in the app.'),
  ].join('\n');
  return { subject, text, html: layout({ preheader: `Your code is ${spaced}. It expires in ${minutes} minutes.`, title: 'Reset your password', body }) };
}

export type PasswordChange = 'reset' | 'changed' | 'set';

const WHAT: Record<PasswordChange, { subject: string; title: string; line: string }> = {
  reset: { subject: 'Your Kairo password was reset', title: 'Your password was reset', line: 'The password for your Kairo account was just reset with an emailed code.' },
  changed: { subject: 'Your Kairo password was changed', title: 'Your password was changed', line: 'The password for your Kairo account was just changed in the app.' },
  set: { subject: 'A password was added to your Kairo account', title: 'A password was added', line: 'A password was just added to your Kairo account, so it can now also sign in with email.' },
};

/** Security notice after any password change, sent to the account's address. */
export function passwordChangedEmail(kind: PasswordChange, when: Date): Email {
  const w = WHAT[kind];
  const at = `${when.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  const text = [
    w.title,
    '',
    `${w.line} (${at})`,
    'Every other device was signed out.',
    '',
    'If this was you, there is nothing to do.',
    '',
    "If it wasn't you: open Kairo, tap Sign in, then Forgot password to choose a new password right away,",
    `and write to ${support()} so we can help secure your account.`,
    '',
    'Kairo by Nitara',
  ].join('\n');
  const body = [
    p(`${esc(w.line)}`),
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;">
      <tr><td style="background:${C.page};border-radius:10px;padding:12px 14px;font-family:${FONT};font-size:13px;line-height:20px;color:${C.muted};">
        When: <span style="color:${C.ink};">${esc(at)}</span><br>Every other device was signed out.
      </td></tr>
    </table>`,
    p('If this was you, there is nothing to do.'),
    p(
      `<strong>Wasn't you?</strong> Open Kairo, tap <strong>Sign in</strong>, then <strong>Forgot password</strong> to choose a new one right away, and write to <a href="mailto:${esc(support())}" style="color:${C.goldText};">${esc(support())}</a>.`,
      'margin-bottom:0;',
    ),
  ].join('\n');
  return { subject: w.subject, text, html: layout({ preheader: `${w.line} If this wasn't you, reset your password now.`, title: w.title, body }) };
}
