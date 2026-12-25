import type { SaveSessionRequest } from '@/api/client';

/** A finished session that the server has not confirmed yet. */
export interface PendingSession {
  id: string;
  body: SaveSessionRequest;
  /** Set when the server refused it, so retrying will not help. */
  rejection: string | null;
}

/** Refusals that will not change on retry. Login, rate limit and server errors are temporary. */
const isPermanentFailure = (status: number) =>
  status >= 400 && status < 500 && ![401, 403, 408, 429].includes(status);

export interface SendResult {
  sent: string[];
  rejected: Record<string, string>;
}

/**
 * Sends sessions oldest first and stops at the first temporary failure. The id is chosen on the
 * phone and saving is a replace, so sending one again after a lost reply is safe. It also stops when
 * someone else signs in, or the rest would go to their account.
 */
export async function sendPending(
  pending: PendingSession[],
  send: (session: PendingSession) => Promise<unknown>,
  isSameUser: () => boolean,
): Promise<SendResult> {
  const result: SendResult = { sent: [], rejected: {} };
  for (const session of pending) {
    if (session.rejection) {
      continue;
    }
    if (!isSameUser()) {
      break;
    }
    try {
      await send(session);
      result.sent.push(session.id);
    } catch (error) {
      const status = (error as { status?: unknown }).status;
      if (typeof status !== 'number' || !isPermanentFailure(status)) {
        break;
      }
      result.rejected[session.id] = (error as Error).message;
    }
  }
  return result;
}
