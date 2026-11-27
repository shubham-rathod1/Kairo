import type { FastifyBaseLogger } from 'fastify';

import { config, isProd } from '../config.js';

export interface Mailer {
  send(to: string, subject: string, text: string): Promise<void>;
}

/** Messages captured in tests instead of being sent. */
export const testOutbox: { to: string; subject: string; text: string }[] = [];

/** Resend when configured; otherwise logs the message (never in production). */
export function createMailer(log: FastifyBaseLogger): Mailer {
  if (config.NODE_ENV === 'test') {
    return { send: async (to, subject, text) => void testOutbox.push({ to, subject, text }) };
  }
  if (config.RESEND_API_KEY) {
    return {
      async send(to, subject, text) {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { authorization: `Bearer ${config.RESEND_API_KEY}`, 'content-type': 'application/json' },
          body: JSON.stringify({ from: config.MAIL_FROM, to, subject, text }),
        });
        if (!res.ok) log.error({ status: res.status }, 'mail send failed');
      },
    };
  }
  return {
    async send(to, subject, text) {
      if (isProd) {
        log.error('RESEND_API_KEY missing in production; email not sent');
        return;
      }
      log.info({ to, subject, text }, 'DEV MAIL (not sent)');
    },
  };
}
