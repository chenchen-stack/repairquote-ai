/**
 * In-app legal documents (Markdown). Served by GET /legal/privacy and
 * GET /legal/terms, and bundled into the mobile app for offline display.
 * Replace the contact email and company details before App Store submission.
 */

export const PRIVACY_POLICY_MD = `# Privacy Policy

_Last updated: June 2026_

RepairQuote AI ("the App") helps landlords and homeowners organize home repair
requests and compare repair quote estimates. This policy explains what data we
collect, why, and how you can control it.

## What we collect

- **Account data**: email address, name, optional phone number, and a hashed
  password. We never store your password in plain text.
- **Property data**: addresses and notes you add for your properties.
- **Repair request data**: descriptions, photos, urgency, availability,
  budget ranges, and contact preferences you enter.
- **Vendor interaction data**: outreach drafts, replies you paste into the
  app, and parsed quote information.
- **Device permissions**: camera/photo library access only when you choose to
  attach photos; location only if you grant it to help search nearby vendors.
  Location is optional — you can always type an address manually.

## Why we collect it

- To structure your repair request and generate quote comparisons.
- To search vendor data sources you ask us to search.
- To keep a history of your repair requests.
- To provide support and maintain security (audit logs).

## AI processing

Repair descriptions and pasted vendor replies may be processed by an AI
provider (an OpenAI-compatible API) to summarize issues, draft outreach
messages, and parse quotes. We send only the minimum text needed. In demo
mode, no data leaves your device or our server.

## Third-party data sources

When you search for vendors, we may query official APIs (Google Places API,
Yelp Fusion API) through our backend. We do not scrape websites. We store only
the minimal vendor fields needed to display results, consistent with each
provider's terms.

## What we do NOT do

- We do not sell your personal data.
- We do not automatically send SMS or emails to vendors without your action.
- We do not share your full property address with vendors until you choose a
  vendor and confirm.

## Data export and deletion

- You can request an export of your data from Settings → Data Export.
- You can delete your account from Settings → Delete Account. Personal data
  is deleted or irreversibly anonymized. Records required for legal or audit
  purposes are retained in anonymized form.

## Contact

Questions or requests: support@repairquote.example.com
`;

export const TERMS_OF_SERVICE_MD = `# Terms of Service

_Last updated: June 2026_

By using RepairQuote AI you agree to these terms.

## What RepairQuote AI is

RepairQuote AI is an organization and quote-comparison tool for home repairs.
It helps you describe a repair, find vendor candidates from compliant data
sources, draft outreach messages, record replies, and compare estimates.

## What RepairQuote AI is NOT

- It is **not a marketplace**. We do not employ, contract, vet, license, or
  insure any vendor.
- It is **not a guarantee of service**. Vendor availability, workmanship,
  licensing, insurance, and final pricing are solely between you and the
  vendor.
- Quotes shown in the app are **estimates** extracted from vendor replies and
  may change after inspection.

## Your responsibilities

- Provide accurate information in repair requests.
- Review every AI-generated draft before sending it to anyone.
- Comply with applicable laws when contacting vendors, including telephone
  and SMS consent rules (e.g., TCPA in the United States).
- Do not use the app to send unsolicited bulk messages.

## AI-generated content

AI outputs (summaries, drafts, parsed quotes, rankings) can be wrong. You are
responsible for verifying details before making decisions. Emergency issues
(gas leaks, electrical fires, major flooding) should be reported to emergency
services or your utility provider — do not rely on this app for emergencies.

## Account termination

You may delete your account at any time from Settings. We may suspend
accounts that abuse the service.

## Limitation of liability

To the maximum extent permitted by law, RepairQuote AI is provided "as is"
without warranties, and we are not liable for damages arising from vendor
work, pricing disputes, or reliance on AI-generated content.

## Contact

support@repairquote.example.com
`;
