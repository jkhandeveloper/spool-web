import { z } from 'zod';

/**
 * Shapes of the CMS content. Every admin save is validated against these, so
 * pages can render the stored data without defensive checks. Shared by the
 * server (API routes) and the React admin (client-side validation).
 */

const text = (max: number) => z.string().trim().max(max);

/** Absolute http(s) URL, site path, mailto: link, #anchor, or empty. */
export const linkSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) => v === '' || /^(https?:\/\/|\/|mailto:|#)/i.test(v),
    'Must start with https://, /, mailto: or #',
  );

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || /^https?:\/\//i.test(v), 'Must be a full http(s) URL');

const cta = z.object({ label: text(40), href: linkSchema });

export const FEATURE_ICONS = [
  'journal',
  'session',
  'summary',
  'goal',
  'calendar',
  'meditation',
  'insights',
  'lock',
  'heart',
  'shield',
  'export',
  'bell',
] as const;
export type FeatureIcon = (typeof FEATURE_ICONS)[number];

export const SettingsSchema = z.object({
  siteName: text(60).min(1),
  tagline: text(160),
  /** The person or company that operates Spool; used in the legal pages. */
  legalName: text(120).min(1),
  legalAddress: text(300),
  contactEmail: z.email().max(200),
  supportEmail: z.email().max(200),
  appStoreUrl: optionalUrl,
  playStoreUrl: optionalUrl,
  dashboardUrl: optionalUrl,
  seo: z.object({
    title: text(70).min(1),
    description: text(170),
  }),
  announcement: z.object({
    enabled: z.boolean(),
    text: text(200),
    link: linkSchema,
  }),
  social: z.object({
    instagram: optionalUrl,
    x: optionalUrl,
    linkedin: optionalUrl,
  }),
  /** Footer notice: Spool is not a crisis service. */
  crisisNote: text(400),
});

export const HomeSchema = z.object({
  hero: z.object({
    eyebrow: text(80),
    title: text(140).min(1),
    subtitle: text(400),
    primaryCta: cta,
    secondaryCta: cta,
    note: text(160),
  }),
  intro: z.object({
    title: text(140),
    body: text(1200),
  }),
  features: z.object({
    title: text(140),
    subtitle: text(400),
    items: z
      .array(
        z.object({
          icon: z.enum(FEATURE_ICONS),
          title: text(80).min(1),
          body: text(400),
        }),
      )
      .max(12),
  }),
  howItWorks: z.object({
    title: text(140),
    subtitle: text(400),
    steps: z.array(z.object({ title: text(80).min(1), body: text(400) })).max(8),
  }),
  privacy: z.object({
    title: text(140),
    body: text(800),
    points: z.array(text(200).min(1)).max(10),
    link: cta,
  }),
  quote: z.object({
    enabled: z.boolean(),
    text: text(300),
    attribution: text(100),
  }),
  faq: z.object({
    title: text(140),
    items: z.array(z.object({ question: text(200).min(1), answer: text(1500) })).max(24),
  }),
  cta: z.object({
    title: text(140),
    body: text(400),
  }),
});

export type Settings = z.infer<typeof SettingsSchema>;
export type Home = z.infer<typeof HomeSchema>;

export const BLOCKS = { settings: SettingsSchema, home: HomeSchema } as const;
export type BlockKey = keyof typeof BLOCKS;
export const isBlockKey = (key: string): key is BlockKey => Object.hasOwn(BLOCKS, key);

/** Slugs that would collide with built-in routes. */
export const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'contact',
  'index',
  'images',
  'robots.txt',
  'sitemap.xml',
  'favicon.png',
  'apple-touch-icon.png',
  '_astro',
]);

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single dashes')
  .refine((s) => !RESERVED_SLUGS.has(s), 'This address is reserved');

export const PageInputSchema = z.object({
  slug: slugSchema,
  title: text(160).min(1),
  description: text(300),
  body: z.string().max(100_000),
  published: z.boolean(),
  showInHeader: z.boolean(),
  showInFooter: z.boolean(),
  sortOrder: z.number().int().min(-1000).max(1000),
});
export type PageInput = z.infer<typeof PageInputSchema>;

export const CONTACT_TOPICS = {
  support: 'App support',
  privacy: 'Privacy & data',
  delete: 'Delete my account',
  feedback: 'Feedback & ideas',
  press: 'Press & partnerships',
  general: 'Something else',
} as const;

export const ContactSchema = z.object({
  name: text(120).min(1, 'Please tell us your name'),
  email: z.email('Please enter a valid email').max(200),
  topic: z.enum(Object.keys(CONTACT_TOPICS) as [keyof typeof CONTACT_TOPICS]),
  message: text(5000).min(10, 'Please write a little more (10+ characters)'),
});

export const AdminUserInputSchema = z.object({
  email: z.email().max(200).transform((e) => e.toLowerCase()),
  name: text(100),
  password: z.string().min(10, 'Use at least 10 characters').max(200),
});

export const PasswordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(10, 'Use at least 10 characters').max(200),
});

/** First validation issue as `path: message`, for API error responses. */
export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return 'Invalid input';
  const where = issue.path.join('.');
  return where ? `${where}: ${issue.message}` : issue.message;
}
