import { v2 as cloudinary } from "cloudinary";
import fs from "fs";

const safeUnlink = (filePath) => {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.warn("Temp file cleanup warning:", err.message);
  }
};

const uploadOnCloudinary = async (file) => {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });

  try {
    const result = await cloudinary.uploader.upload(file);
    safeUnlink(file);
    return result.secure_url;
  } catch (error) {
    safeUnlink(file);
    console.error("Cloudinary upload error:", error.message || error);
    return null;
  }
};

export default uploadOnCloudinary;