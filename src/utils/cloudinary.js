import { v2 as cloudinary } from "cloudinary";
import fs from "fs";
import logger from "../utils/logger.js";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploadOnCloudinary = async (email, localFilePath) => {
  try {
    if (!localFilePath) {
      logger.error(
        "[Cloudinary]: Error in try uploading the file, did not recieve local file path..."
      );
      return null;
    }
    const response = await cloudinary.uploader.upload(localFilePath, {
      resource_type: "auto",
      folder: `users/${email}`,
    });
    logger.info("[Cloudinary]: File uploaded successfully to cloudinary");
    return response;
  } catch (error) {
    logger.error({ error }, "[Cloudinary]: Error in uploading file: ");
    return null;
  } finally {
    if (fs.existsSync(localFilePath)) {
      fs.unlinkSync(localFilePath);
    }
  }
};

const deleteFromCloudinary = async (public_id, resource_type) => {
  try {
    if (!public_id) {
      logger.info(
        "[Cloudinary]: Public id not recieved while deleting the file"
      );
      throw new Error("public id was not passed");
    }
    const result = await cloudinary.uploader.destroy(public_id, {
      resource_type,
      invalidate: true,
    });
    logger.info(
      { result },
      "[Cloudinary]: Asset deleted from cloudinary with result: "
    );
    return result;
  } catch (error) {
    logger.error(
      { error },
      "[Cloudinary]: Error caught in catch while deleting asset with error: "
    );
  }
};

export { uploadOnCloudinary, deleteFromCloudinary };
