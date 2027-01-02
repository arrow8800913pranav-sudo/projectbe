import mongoose from "mongoose";
import logger from "../utils/logger.js";

const disconnect = async () => {
  try {
    await mongoose.connection.close();
    logger.info("[Disconnect]: Disconnected successfully from database!");
    process.exit(0);
  } catch (error) {
    logger.error({ error }, "Error while disconnecting from database!");
    process.exit(1);
  }
};

export default disconnect;
