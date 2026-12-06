import { describe, expect, it } from 'vitest';

import { passwordChangedEmail, resetCodeEmail } from './emails.js';

describe('account emails', () => {
  it('reset code email shows the code, expiry and the ignore note, in HTML and text', () => {
    const e = resetCodeEmail('042917', 10);
    expect(e.subject).toBe('042 917 is your Kairo reset code');
    for (const body of [e.text, e.html]) {
      expect(body).toContain('042917');
      expect(body).toMatch(/10 minutes/);
      expect(body).toMatch(/Didn.t ask for this/);
      expect(body).toContain('support.kairo@nitaraatech.com');
    }
  });

  it('loads nothing remote: no images, no web links, no tracking', () => {
    for (const e of [resetCodeEmail('123456', 10), passwordChangedEmail('changed', new Date())]) {
      expect(e.html).not.toMatch(/<img|https?:\/\/|<link|@import|url\(/i);
    }
  });

  it('password change notice says when and what to do if it was not you', () => {
    const e = passwordChangedEmail('reset', new Date('2026-12-05T19:30:00Z'));
    expect(e.subject).toBe('Your Kairo password was reset');
    expect(e.text).toContain('2026-12-05 19:30 UTC');
    expect(e.html).toMatch(/Forgot password/);
    expect(passwordChangedEmail('set', new Date()).subject).toMatch(/added/);
  });
});
