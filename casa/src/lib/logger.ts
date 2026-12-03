/**
 * Logger utility — only logs in development.
 * Use this instead of console.* in production code paths.
 */
const isDev = import.meta.env.DEV;

export const logger = {
  error: (message: string, error?: unknown) => {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.error(message, error);
    }
  },
  warn: (message: string, data?: unknown) => {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.warn(message, data);
    }
  },
  info: (message: string, data?: unknown) => {
    if (isDev) {
      // eslint-disable-next-line no-console
      console.info(message, data);
    }
  },
};
