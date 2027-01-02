import "dotenv/config";
import connectDB from "./db/connection.js";
import { app } from "./app.js";
import logger from "./utils/logger.js";
import disconnect from "./db/disconnect.js";

const port = process.env.PORT || 8000;
connectDB()
  .then(() => {
    const server = app.listen(port, () => {
      logger.info(`Server running at: ${port}`);
    });

    app.on("error", (error) => {
      logger.error(`Error while serving the app!: ${error}`);
      throw error;
    });

    const gracefulShutDown = async (signal) => {
      logger.info({ signal }, "[Index]: Shutting server down with signal: ");

      server.close(async (err) => {
        if (err) {
          logger.error({ err }, "[Index]: Error while shutting server down...");
        }
        logger.info("[Index]: Attempting to disconnect from DB...");
        await disconnect();
      });
    };
    process.on("SIGINT", () => gracefulShutDown("SIGINT"));
    process.on("SIGTERM", () => gracefulShutDown("SIGTERM"));
  })
  .catch((error) => {
    logger.error(`DB connection failed with error: ${error}`);
    process.exit(1);
  });
