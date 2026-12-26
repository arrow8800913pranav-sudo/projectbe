import mongoose, { isValidObjectId } from "mongoose";
import { Video } from "../models/video.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  deleteFromCloudinary,
  uploadOnCloudinary,
} from "../utils/cloudinary.js";

const getAllVideos = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, query, sortBy, sortType, userId } = req.query;
  //TODO: get all videos based on query, sort, pagination
});

const publishAVideo = asyncHandler(async (req, res) => {
  const { title, description } = req.body;
  // TODO: get video, upload to cloudinary, create video
  if (!title || !description) {
    throw new ApiError(400, "title and description is required");
  }

  console.log(`\n[VideoController]:\treq: ${req}`);
  console.log(`\n[VideoController]:\treq file: ${req.files}`);

  const clientVideo = req.files?.videoFile?.[0].path;
  const clientThumbnail = req.files?.thumbnail?.[0].path;
  if (!clientVideo || !clientThumbnail) {
    throw new ApiError(400, "Video and thumbnail is required");
  }

  const videoFile = await uploadOnCloudinary(clientVideo);
  if (!videoFile) {
    throw new ApiError(500, "Error while uploading the video");
  }
  console.log(
    `[VideoController]:\tResponse after uploading video to cloudinary: ${upload}`
  );

  const thumbnail = await uploadOnCloudinary(clientThumbnail);
  if (!thumbnail) {
    throw new ApiError(500, "Error while uploading the thumbnail");
  }
  console.log(
    `[VideoController]:\tResponse after uploading thumbnail to cloudinary: ${upload}`
  );

  const videoObject = {
    videoFile: videoFile?.url,
    thumbnail: thumbnail?.url,
    title,
    description,
    duration: videoFile?.duration,
  };

  const video = await Video.create(videoObject);
  if (!video) {
    throw new ApiError(500, "Error while creating video document");
  }

  return res
    .status(201)
    .json(new ApiResponse(201, "Video uploaded successfully", video));
});

const getVideoById = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  //TODO: get video by id
  if (!videoId || !isValidObjectId(videoId)) {
    throw new ApiError(400, "Valid videoId is required");
  }

  const video = await Video.findById(videoId);
  if (!video) {
    throw new ApiError(404, "Video not found");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, "Video fetched successfully", video));
});

const updateVideo = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  const { title, description } = req.body;
  const clientThumbnail = req.files?.thumbnail?.[0].path;
  const userId = req.user._id;
  if (!videoId || !isValidObjectId(videoId)) {
    throw new ApiError(400, "Valid video id is required");
  }
  if (!title && !description && !clientThumbnail) {
    throw new ApiError(400, "At least one field is required");
  }

  const video = await Video.findOne({
    _id: videoId,
  })
    .select("title description thumbnail owner")
    .populate("owner", "_id email");
  if (!video) {
    throw new ApiError(404, "Video not found");
  }
  if (!video.owner._id.equals(userId)) {
    throw new ApiError(403, "You are not authorized to perform this action");
  }

  const oldPublicId = video.thumbnail?.public_id;
  const oldResourceType = video.thumbnail?.resource_type;

  if (title) video.title = title;
  if (description) video.description = description;
  if (clientThumbnail) {
    const result = await uploadOnCloudinary(video.owner.email, clientThumbnail);
    if (!result) {
      throw new ApiError(500, "Error while uploading file");
    }
    video.thumbnail = {
      url: result.url,
      public_id: result.public_id,
      resource_type: result.resource_type,
    };
  }
  await video.save();

  if (oldPublicId) {
    const cleanExistingFiles = await deleteFromCloudinary(
      oldPublicId,
      oldResourceType
    );
    if (!cleanExistingFiles) {
      console.log(`\n[VideoController]:\tError while deleting previous files`);
    }
  }

  return res
    .status(200)
    .json(new ApiResponse(200, "Video updated successfully", video));
});

const deleteVideo = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  const userId = req.user._id;
  //TODO: delete video
  if (!videoId || !isValidObjectId(videoId)) {
    throw new ApiError(400, "Valid videoId is required");
  }

  const video = await Video.findById(videoId).select("owner");
  if (!video) {
    throw new ApiError(404, "Video not found");
  }

  if (!video.owner.equals(userId)) {
    throw new ApiError(403, "You are not authorized to perform this action");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, "Video deleted successfully"));
});

const togglePublishStatus = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  const userId = req.user._id;
  if (!videoId || !isValidObjectId(videoId)) {
    throw new ApiError(400, "Valid videoId is required");
  }

  const video = await Video.findById(videoId).select("owner");
  if (!video) {
    throw new ApiError(404, "Video not found");
  }

  if (!video.owner.equals(userId)) {
    throw new ApiError(403, "you are not authorized to perform this action");
  }

  await Video.findByIdAndUpdate(
    videoId,
    [{ $set: { isPublished: { $not: $isPublished } } }],
    { new: true }
  );

  return res
    .status(200)
    .json(new ApiResponse(200, "Publish video toggle successful"));
});

export {
  getAllVideos,
  publishAVideo,
  getVideoById,
  updateVideo,
  deleteVideo,
  togglePublishStatus,
};
