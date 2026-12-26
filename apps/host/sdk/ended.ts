/** Why the server ended a session. Its words are only looked up here and never shown as they came. */
const words = {
  refused: 'the server refused the connection',
  bad_grant: 'the grant is invalid or has expired',
  incompatible: 'this client does not match the server',
  malformed: 'the server could not read a message',
  slow: 'the client fell too far behind',
  flood: 'the client sent too many messages',
  busy: 'the server is too busy',
  late: 'the server took too long to answer',
  replaced: 'the same pilot joined again',
  moved: 'the ship entered a region that this client cannot follow',
  stopping: 'the server is stopping',
  internal: 'the server had a fault',
} as const
export type Reason = keyof typeof words

/** The server ended the session and said why. Test `reason`, and show `message`. */
export class Ended extends Error {
  readonly reason: Reason
  constructor(reason: Reason) {
    super(`connection closed: ${words[reason]}`)
    this.name = 'Ended'
    this.reason = reason
  }
}
const known = (word: string): word is Reason => Object.hasOwn(words, word)
const plain = () => Error('connection closed')

/** From the reason in the close frame. */
export const closing = (word: string): Error => (known(word) ? new Ended(word) : plain())

/** From the error message that comes before some endings. */
const messages = new Map<string, Reason>([
  ['INVALID_GRANT', 'bad_grant'],
  ['INCOMPATIBLE', 'incompatible'],
  ['SESSION_REPLACED', 'replaced'],
  ['MALFORMED', 'malformed'],
])
export function announced(message: string): Error {
  const reason = messages.get(message)
  return reason ? new Ended(reason) : plain()
}
