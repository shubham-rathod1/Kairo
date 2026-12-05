import { buildApp } from './app.js';
import { config } from './config.js';
import { pool } from './db/client.js';
import { mailConfigStatus } from './lib/mailer.js';
import { startHousekeeping } from './services/housekeeping.js';

const app = await buildApp();
await app.listen({ port: config.PORT, host: '0.0.0.0' });
startHousekeeping(app.log);

// One line to confirm email setup after a deploy (never logs the key itself).
const mail = mailConfigStatus();
if (mail.resendKeySet) app.log.info(mail, 'mail config: Resend key is set');
else app.log.warn(mail, 'mail config: RESEND_API_KEY is NOT set, reset codes will not be emailed');

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    await app.close();
    await pool.end();
    process.exit(0);
  });
}
