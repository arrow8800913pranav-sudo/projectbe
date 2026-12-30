import pino from "pino";
const isProduction = process.env.NODE_ENV === "production";

const logger = pino(
  {
    level: process.env.LOG_LEVEL || "info",
    // Format timestamps as readable ISO strings
    timestamp: pino.stdTimeFunctions.isoTime,
    // Redact sensitive keys automatically
    redact: {
      paths: ["req.headers.authorization", "password", "token", "*.password"],
      censor: "[REDACTED]",
    },
    // Use pino-pretty only in non-production environments
    transport: isProduction
      ? undefined
      : {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:standard",
            ignore: "pid,hostname",
            singleLine: true,
          },
        },
  },
  pino.transport({
    target: "pino/file",
    options: { destination: "./logs/app.log", mkdir: true },
  })
);

export default logger;
