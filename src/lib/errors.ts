/** A refusal the user should see. `code` is a key under "errors" in the message files. */
export class FormError extends Error {
  constructor(public code: string) {
    super(code);
  }
}
