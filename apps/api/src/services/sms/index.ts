import { env } from "../../env";

/**
 * SMS provider abstraction. v1 ships with live sending DISABLED.
 *
 * US COMPLIANCE (A2P 10DLC / TCPA) — required before any real SMS launch:
 *  - Register a 10DLC brand + campaign with carriers via your SMS vendor.
 *  - Only message vendors with consent_status === "opted_in" (logged consent).
 *  - Honor STOP (opt-out) and HELP keywords automatically.
 *  - Keep consent and opt-out logs (we use AuditLog for this).
 *
 * The route-level guard in routes/outreach.ts blocks sending unless ALL of:
 *  OUTREACH_MODE === "live", ENABLE_LIVE_OUTREACH, vendor opted_in, and
 *  A2P_REGISTRATION_CONFIGURED (for SMS channel).
 */
export interface SmsSendResult {
  ok: boolean;
  provider: string;
  message: string;
}

export interface SmsProvider {
  readonly name: string;
  send(to: string, body: string): Promise<SmsSendResult>;
}

export class MockSmsProvider implements SmsProvider {
  readonly name = "mock";
  async send(_to: string, _body: string): Promise<SmsSendResult> {
    return {
      ok: false,
      provider: this.name,
      message: "Live SMS is disabled in this build. You can copy this draft and send it manually.",
    };
  }
}

/**
 * Placeholder for a future Twilio integration. Intentionally NOT implemented
 * in v1 to keep App Store review simple and avoid unsolicited messaging risk.
 */
export class TwilioSmsProvider implements SmsProvider {
  readonly name = "twilio";
  async send(_to: string, _body: string): Promise<SmsSendResult> {
    if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_FROM_NUMBER) {
      return { ok: false, provider: this.name, message: "Twilio credentials are not configured." };
    }
    // TODO(v2): implement via Twilio REST API after A2P 10DLC campaign approval.
    return { ok: false, provider: this.name, message: "Twilio sending is not enabled in v1." };
  }
}

export function getSmsProvider(): SmsProvider {
  return new MockSmsProvider();
}
