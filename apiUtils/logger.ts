// Plain console logger — replaced winston (supply-chain cut): all this ever
// did was prefix a timestamp, a level and a padded logger name. Same output
// shape: [2020-05-13 12:33:37] [info] [module]>>>… message {"meta":1}
const LEVELS = ['error', 'warn', 'info', 'debug'] as const;
type Level = (typeof LEVELS)[number];

const threshold = LEVELS.indexOf((process.env.LOG_LEVEL as Level) || 'info');

const formatMeta = (meta: unknown[]) => meta.map((m) => JSON.stringify(m)).join(' ');

// Callers pass strings but also raw Error objects (winston accepted both).
const stringify = (message: unknown) =>
  message instanceof Error
    ? message.stack ?? message.message
    : typeof message === 'string'
    ? message
    : JSON.stringify(message);

const log = (level: Level, name: string, message: unknown, meta: unknown[]) => {
  if (LEVELS.indexOf(level) > threshold) return;
  const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const paddedName = `[${name}]`.padEnd(60, '>');
  const line = `[${timestamp}] [${level}] ${paddedName} ${stringify(message)} ${formatMeta(meta)}`;
  (level === 'error' ? console.error : console.log)(line);
};

export const getLogger = (module: NodeModule | string) => {
  // if no custom name provided, use filename and parent folder
  const name = typeof module === 'string' ? module : module.filename.split('/').slice(-2).join('/');

  return {
    error: (message: unknown, ...meta: unknown[]) => log('error', name, message, meta),
    warn: (message: unknown, ...meta: unknown[]) => log('warn', name, message, meta),
    info: (message: unknown, ...meta: unknown[]) => log('info', name, message, meta),
    debug: (message: unknown, ...meta: unknown[]) => log('debug', name, message, meta),
  };
};
