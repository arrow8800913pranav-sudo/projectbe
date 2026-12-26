import { v2 as cloudinary } from "cloudinary";
import fs from "fs";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploadOnCloudinary = async (email, localFilePath) => {
  try {
    console.log("\n[Cloudinary]:\tlocalFilePath: ", localFilePath);
    if (!localFilePath) {
      console.log("\n[Cloudinary]:\tError in try uploading the file");
      return null;
    }
    const response = await cloudinary.uploader.upload(localFilePath, {
      resource_type: "auto",
      folder: `users/${email}`,
    });
    console.log(`\n[Cloudinary]:\tResult from cloudinary: ${response}`);
    return response;
  } catch (error) {
    console.log("\n[Cloudinary]:\tError in uploading file: ", error);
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
      console.log(`\n[Cloudinary]:\tPublic id id required to delete asset`);
      throw new Error("public id was not passed");
    }
    const result = await cloudinary.uploader.destroy(public_id, {
      resource_type,
      invalidate: true,
    });
    console.log(
      `\n[Cloudinary]:\tAsset deleted from cloudinary with result: ${result}`
    );
    return result;
  } catch (error) {
    console.log(
      `\n[Cloudinary]:\tError caught in catch while deleting asset with error: ${error}`
    );
  }
};

export { uploadOnCloudinary, deleteFromCloudinary };
