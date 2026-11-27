/**
 * Give an account Pro (or take it away) by hand, until Play Billing does it.
 *   pnpm set-plan someone@example.com pro
 *   pnpm set-plan someone@example.com free
 */
import { eq } from 'drizzle-orm';

import { db, pool } from '../src/db/client.js';
import { users } from '../src/db/schema.js';

const [email, plan] = process.argv.slice(2);
if (!email || (plan !== 'pro' && plan !== 'free')) {
  console.error('usage: pnpm set-plan <email> <pro|free>');
  process.exit(1);
}
const rows = await db.update(users).set({ plan, updatedAt: new Date() }).where(eq(users.email, email.toLowerCase())).returning({ id: users.id });
console.log(rows.length ? `${email} is now ${plan}` : `no account for ${email}`);
await pool.end();
