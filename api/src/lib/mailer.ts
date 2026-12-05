import type { FastifyBaseLogger } from 'fastify';

import { config, isProd } from '../config.js';
import type { Email } from './emails.js';

export interface Mailer {
  /** Never throws: failures are logged with Resend's own reason. Returns whether the email was accepted. */
  send(to: string, email: Email): Promise<boolean>;
}

/** Messages captured in tests instead of being sent. */
export const testOutbox: ({ to: string } & Email)[] = [];

/** Safe summary of the mail setup for the startup log. Never includes the key itself. */
export function mailConfigStatus() {
  const key = config.RESEND_API_KEY?.trim();
  return {
    resendKeySet: Boolean(key),
    resendKeyLooksValid: Boolean(key?.startsWith('re_')),
    mailFrom: config.MAIL_FROM,
  };
}

/** Hides most of an address in logs: shubham@x.com -> sh***@x.com */
function maskEmail(email: string) {
  const [name = '', domain = ''] = email.split('@');
  return `${name.slice(0, 2)}***@${domain}`;
}

/** Resend when configured; otherwise logs the message (never in production). */
export function createMailer(log: FastifyBaseLogger): Mailer {
  if (config.NODE_ENV === 'test') {
    return { send: async (to, email) => (testOutbox.push({ to, ...email }), true) };
  }
  const key = config.RESEND_API_KEY?.trim();
  if (key) {
    return {
      async send(to, { subject, text, html }) {
        try {
          const res = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
            body: JSON.stringify({ from: config.MAIL_FROM, to, subject, text, html, reply_to: config.MAIL_SUPPORT }),
            signal: AbortSignal.timeout(10_000),
          });
          if (res.ok) {
            const { id } = (await res.json().catch(() => ({}))) as { id?: string };
            log.info({ to: maskEmail(to), id }, 'mail sent via Resend');
            return true;
          }
          // Resend explains the problem in the body, e.g. 403 "The nitaraatech.com domain is not verified".
          const body = await res.text().catch(() => '');
          log.error(
            { status: res.status, from: config.MAIL_FROM, to: maskEmail(to), resend: body.slice(0, 500) },
            'MAIL SEND FAILED: Resend rejected the email (check RESEND_API_KEY, MAIL_FROM and that its domain is verified in Resend)',
          );
        } catch (err) {
          log.error({ err, to: maskEmail(to) }, 'MAIL SEND FAILED: could not reach Resend');
        }
        return false;
      },
    };
  }
  return {
    async send(to, { subject, text }) {
      if (isProd) {
        log.error({ to: maskEmail(to) }, 'MAIL SEND FAILED: RESEND_API_KEY is not set in production; email not sent');
        return false;
      }
      // Development only (never production): the text is printed so a local reset code can be read.
      log.info({ to, subject, text }, 'DEV MAIL (not sent)');
      return true;
    },
  };
}
