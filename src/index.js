import "dotenv/config";
import connectDB from "./db/connection.js";
import { app } from "./app.js";
import logger from "./utils/logger.js";

const port = process.env.PORT || 8000;
connectDB()
  .then(() => {
    app.listen(port, () => {
      logger.info(`Server running at: ${port}`);
    });

    app.on("error", (error) => {
      logger.error(`Error while serving the app!: ${error}`);
      throw error;
    });
  })
  .catch((error) => {
    logger.error(`DB connection failed with error: ${error}`);
  });
