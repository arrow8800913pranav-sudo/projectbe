import { v2 as cloudinary } from "cloudinary";
import fs from "fs";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploadOnCloudinary = async (localFilePath) => {
  try {
    if (!localFilePath) {
      console.log("\n[Cloudinary]:\tError in uploading the file");
      return null;
    }

    const response = await cloudinary.uploader.upload(localFilePath, {
      resource_type: "auto",
    });
    console.log("\n[Cloudinary]:\tResult from cloudinary: ", response, "\n");
    console.log("\n[Cloudinary]:\tFile has been uploaded: ", response.url);
    return response;
  } catch (error) {
    console.log("\n[Cloudinary]:\tError in uploading file: ", error);
    if (fs.existsSync(localFilePath)) {
      fs.unlinkSync(localFilePath);
    }
    return null;
  } finally {
    await fs.unlinkSync(localFilePath).catch((unlinkError) => {
      if (unlinkError.code !== "ENOENT") {
        console.log("\n[Cloudinary]:\tFailed to delete temp file: ", unlinkError);
      }
    });
  }
};

export { uploadOnCloudinary };
