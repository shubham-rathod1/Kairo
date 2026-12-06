/**
 * Kairo's privacy policy, terms and account-deletion page. One source: the app shows them on the
 * Legal screen, and `node scripts/build-legal.mjs` writes the same text as web pages for the Play listing.
 * Pure and import-free.
 *
 * Before launch, fill in the three values in LEGAL_CONTACT (the owner's name, a support email that is
 * read, and the country whose law applies).
 */

export const LEGAL_CONTACT = {
  /** Who runs Kairo: your full name, or your company's name. */
  owner: 'the Kairo team',
  /** A mailbox you read. Also goes in the Play listing. */
  email: 'support.kairo@nitaraatech.com',
  /** The law that governs the terms. */
  country: 'India',
  /** Last change to these texts. */
  updated: '6 December 2026',
};

export type LegalDoc = 'privacy' | 'terms' | 'delete';

export type LegalSection = { heading?: string; paragraphs: string[] };

const c = LEGAL_CONTACT;

export const LEGAL: Record<LegalDoc, { title: string; sections: LegalSection[] }> = {
  privacy: {
    title: 'Privacy Policy',
    sections: [
      {
        paragraphs: [
          `Last updated ${c.updated}. Kairo is run by ${c.owner} ("we"). This policy explains what Kairo collects, why, who it is shared with and how you can delete it. Questions: ${c.email}.`,
        ],
      },
      {
        heading: 'What we collect',
        paragraphs: [
          'Account: your email address and a securely hashed password.',
          'Your plan answers: name, age, profession, monthly income and currency, height, weight, training level, diet, habits and dreams.',
          'What you log: quests and progress, workouts, meals, water, income and expenses, budget settings, saved foods and exercises.',
          'Journal and chat: what you write or say in your daily log, and the messages you send to Kairo chat. Journal text is encrypted on our server.',
          'Purchases: whether you have Kairo Pro and until when. Payments are handled by Google Play; we never see your card.',
          'We do not collect your location or contacts, and we do not use advertising or ad tracking.',
        ],
      },
      {
        heading: 'Why we use it',
        paragraphs: [
          'To build your plan, show your progress, sync it across your phones, remind you of your quests, and give AI summaries and tips when you use AI features. We do not sell your data or use it for ads.',
          'To keep Kairo working and improve it, we count totals across all accounts on our own server, such as how many people signed up or were active on a day, which features are used, and how fast and reliable the server is. We use no third-party analytics or tracking tools for this.',
        ],
      },
      {
        heading: 'Microphone and speech',
        paragraphs: [
          "When you tap the mic, your phone's speech service (on most Android phones, Google's) turns your voice into text. Kairo receives only the text; it does not record or store audio.",
        ],
      },
      {
        heading: 'AI providers',
        paragraphs: [
          'AI features send the needed text to an AI provider and show you the answer. Journal entries, spending, daily reports and chat go only to providers that do not train on what we send (currently Groq).',
          'Plan building may also use Google Gemini. It then receives your plan answers, never your journal, chat or spending.',
          'Numbers in AI answers come from what you logged; the AI only writes the words around them. AI answers are general guidance, not medical, nutrition or financial advice.',
        ],
      },
      {
        heading: 'Other services we use',
        paragraphs: [
          'Hosting of our server and database; RevenueCat and Google Play for subscriptions; an email service to send password-reset codes; and, if enabled, a crash-reporting service that receives technical details of app errors (no journal or log content).',
        ],
      },
      {
        heading: 'Security',
        paragraphs: ['Data travels over encrypted connections (HTTPS). Passwords are hashed and journal text is encrypted at rest.'],
      },
      {
        heading: 'Keeping and deleting your data',
        paragraphs: [
          'We keep your data while you have an account. Delete your account in the app (Status > Settings > Delete account) or see the account deletion page, and everything is erased from our live database at once. Copies in backups are erased when those backups expire, within 30 days.',
          'You can ask us for a copy of your data or to correct it at any time by emailing us.',
        ],
      },
      {
        heading: 'Children',
        paragraphs: ['Kairo is not meant for children under 13, and we do not knowingly collect their data.'],
      },
      {
        heading: 'Changes',
        paragraphs: ['If we change this policy in a way that matters, we will tell you in the app before it applies.'],
      },
    ],
  },
  terms: {
    title: 'Terms of Use',
    sections: [
      {
        paragraphs: [`Last updated ${c.updated}. By creating an account you agree to these terms. Kairo is run by ${c.owner}. Contact: ${c.email}.`],
      },
      {
        heading: 'Not professional advice',
        paragraphs: [
          'Kairo gives general guidance on habits, training, food and money. It is not medical, nutrition, fitness or financial advice. Check with a doctor before starting a new training or diet plan, especially with a health condition, and with a qualified adviser before financial decisions.',
        ],
      },
      {
        heading: 'Your account',
        paragraphs: ['Keep your password private; you are responsible for what happens in your account. You can delete it at any time in the app.'],
      },
      {
        heading: 'Kairo Pro',
        paragraphs: [
          'New accounts get AI features free for 7 days. After that, AI features need Kairo Pro, a subscription billed by Google Play that renews automatically until you cancel it in Google Play. Deleting your Kairo account does not cancel a Google Play subscription. Refunds follow Google Play rules.',
          'Quests, logging, your plan and the journal notebook stay free.',
        ],
      },
      {
        heading: 'Fair use',
        paragraphs: [
          'Do not misuse Kairo: no attempts to break or overload the service, scrape it, or use the AI for anything other than your own habits, training, food and money. AI features have daily limits.',
        ],
      },
      {
        heading: 'Availability',
        paragraphs: ['We work to keep Kairo running and your data safe, but the app is provided as is, and may change or pause. To the extent the law allows, we are not liable for indirect losses.'],
      },
      {
        heading: 'Law',
        paragraphs: [`These terms are governed by the laws of ${c.country}.`],
      },
    ],
  },
  delete: {
    title: 'Delete your Kairo account',
    sections: [
      {
        heading: 'In the app',
        paragraphs: [
          'Open Kairo, go to Status, tap the gear for Settings, then Delete account. Confirm with your password, or type DELETE if you signed up with Google. Your account and all its data are erased at once, and the app tells you when it is done.',
        ],
      },
      {
        heading: 'Without the app',
        paragraphs: [`Email ${c.email} from the address you signed up with, with the subject "Delete my account". We delete the account and confirm within 7 days.`],
      },
      {
        heading: 'What is deleted',
        paragraphs: [
          'Everything. Your account and sign-in (email, password, Google sign-in link and every signed-in device), your plan answers and plan, quests, XP, levels and streaks, workouts, meals, water, money entries and fixed bills, saved foods and exercises, your journal, Kairo AI chats and AI usage records, and your subscription record with our payments provider. We do not keep an anonymous copy.',
          'The data saved on your phone is wiped at the same time. Copies in our backups are erased when those backups expire, within 30 days, and are never restored into the app.',
          'If you have Kairo Pro, cancel it in Google Play (Play Store > profile > Payments and subscriptions). Deleting your account does not stop Google Play billing.',
        ],
      },
    ],
  },
};

/** Google Play's subscriptions page for an app id, where Kairo Pro is cancelled or changed. */
export const playSubscriptionsUrl = (pkg?: string) => `https://play.google.com/store/account/subscriptions${pkg ? `?package=${pkg}` : ''}`;
