import { AstroError } from "astro/errors";

export const problem = (message: string, hint?: string): AstroError => {
  const error = new AstroError(message, hint);
  error.stack = "";
  return error;
};
