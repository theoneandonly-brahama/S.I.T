/** Minimal message shape used by the outgoing mail boundary. */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Transport contract behind MailCarrierService. Keeping this small makes the
 * local sink and the SMTP adapter interchangeable without exposing provider
 * details to callers.
 */
export interface MailTransport {
  send(message: MailMessage): Promise<void>;
}
