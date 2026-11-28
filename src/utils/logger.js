const formatTime = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

export const logger = {
  info: (msg) => console.log(`[${formatTime()}] [INFO] ${msg}`),
  warn: (msg) => console.warn(`[${formatTime()}] [WARN] ${msg}`),
  error: (msg) => console.error(`[${formatTime()}] [ERROR] ${msg}`),
  debug: (msg) => {
    if (process.env.DEBUG === 'true') {
      console.log(`[${formatTime()}] [DEBUG] ${msg}`);
    }
  }
};
