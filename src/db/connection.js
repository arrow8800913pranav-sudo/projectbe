import mongoose from "mongoose";
import { DB_NAME } from "../constants.js";
import logger from "../utils/logger.js";

const connectDB = async () => {
  try {
    const connectionInstance = await mongoose.connect(
      `${process.env.CONNECTION_STRING}/${DB_NAME}`
    );
    logger.info(
      `MongoDB connected with Host Name: ${connectionInstance.connection.host}`
    );
  } catch (err) {
    logger.error(err, "Error");
    process.exit(1);
  }
};

export default connectDB;