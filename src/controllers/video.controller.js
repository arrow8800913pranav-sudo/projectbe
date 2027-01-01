import mongoose, { isValidObjectId } from "mongoose";
import { Video } from "../models/video.model.js";
import { User } from "../models/user.model.js";
import { Subscription } from "../models/subscription.model.js";
import ApiError from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  deleteFromCloudinary,
  uploadOnCloudinary,
} from "../utils/cloudinary.js";
import logger from "../utils/logger.js";
//TODO: use assets secure url instead of just urls

//for any user's feed
const getAllPublishedVideos = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    query,
    userId,
    sortBy = "createdAt",
    sortType = "desc",
  } = req.query;

  //Retrives all published videos of a user
  const pipeLine = [];

  //all published videos of user
  pipeLine.push({ $match: { isPublished: true } });

  if (userId !== undefined) {
    if (typeof userId !== "string" || !isValidObjectId(userId)) {
      throw new ApiError(400, "Invalid userId");
    }

    pipeLine.push({
      $match: {
        owner: new mongoose.Types.ObjectId(userId),
      },
    });
  }

  //results of search query
  if (query && typeof query === "string") {
    pipeLine.push({
      $match: {
        $or: [
          { title: { $regex: query, $options: "i" } },
          { description: { $regex: query, $options: "i" } },
        ],
      },
    });
  }

  //Add owner channel name, avatar and subsriberCount
  pipeLine.push(
    {
      $lookup: {
        from: "users",
        localField: "owner",
        foreignField: "_id",
        as: "ownerDetails",
        pipeline: [
          {
            $lookup: {
              from: "subscriptions",
              localField: "_id",
              foreignField: "channel",
              as: "subscribers",
            },
          },
          {
            $addFields: {
              subscriberCount: { $size: "$subscribers" },
            },
          },
          {
            $project: {
              username: 1,
              avatar: 1,
              subscriberCount: 1,
            },
          },
        ],
      },
    },
    { $unwind: "$ownerDetails" }
  );

  const allowedSortFields = ["duration", "views", "createdAt"];
  const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : "createdAt";
  const sortOrder = sortType === "asc" ? 1 : -1;
  pipeLine.push({
    $sort: { [safeSortBy]: sortOrder },
  });

  const videoAggregate = Video.aggregate(pipeLine);

  const options = {
    page: Math.max(1, parseInt(page, 10) || 1),
    limit: Math.min(50, Math.max(10, parseInt(limit, 10) || 10)),
  };

  const result = await Video.aggregatePaginate(videoAggregate, options);

  return res
    .status(200)
    .json(new ApiResponse(200, "Videos for feed fetched successfully", result));
});

const publishAVideo = asyncHandler(async (req, res) => {
  const { title, description } = req.body;
  const userId = req.user._id;
  // TODO: get video, upload to cloudinary, create video
  if (!title || !description) {
    throw new ApiError(400, "title and description is required");
  }

  const clientVideo = req.files?.videoFile?.[0].path;
  const clientThumbnail = req.files?.thumbnail?.[0].path;
  if (!clientVideo || !clientThumbnail) {
    throw new ApiError(400, "Video and thumbnail is required");
  }

  const user = await User.findById(userId).select("email");

  const videoFile = await uploadOnCloudinary(user.email, clientVideo);
  if (!videoFile) {
    throw new ApiError(500, "Error while uploading the video");
  }
  logger.info("[VideoController]: Uploaded the video successfully");

  const thumbnail = await uploadOnCloudinary(user.email, clientThumbnail);
  if (!thumbnail) {
    logger.error("[VideoController]: Error in uploading thumbnail");
    const revertVideoUpload = await deleteFromCloudinary(
      videoFile.public_id,
      videoFile.resource_type
    );
    logger.error(
      { response: revertVideoUpload },
      "[VideoController]: Video deleted successfully from cloud"
    );
    throw new ApiError(500, "Error while uploading the thumbnail");
  }
  logger.info(
    "[VideoController]: Uploaded thumbnail to cloudinary successfully"
  );

  const videoObject = {
    videoFile: {
      url: videoFile?.url,
      public_id: videoFile?.public_id,
      resource_type: videoFile?.resource_type,
    },
    thumbnail: {
      url: thumbnail?.url,
      public_id: thumbnail?.public_id,
      resource_type: thumbnail?.resource_type,
    },
    title,
    description,
    duration: videoFile?.duration,
    owner: userId,
  };

  const video = await Video.create(videoObject);
  if (!video) {
    await deleteFromCloudinary(videoFile.public_id, videoFile.resource_type);
    await deleteFromCloudinary(thumbnail.public_id, thumbnail.resource_type);
    throw new ApiError(500, "Error while creating video document");
  }

  return res
    .status(201)
    .json(new ApiResponse(201, "Video uploaded successfully", video));
});

const getVideoById = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  if (!videoId || !isValidObjectId(videoId)) {
    throw new ApiError(400, "Valid videoId is required");
  }

  const [video] = await Video.aggregate([
    {
      $match: {
        _id: new mongoose.Types.ObjectId(videoId),
      },
    },
    {
      $lookup: {
        from: "users",
        localField: "owner",
        foreignField: "_id",
        as: "ownerDetails",
        pipeline: [
          {
            $lookup: {
              from: "subscriptions",
              localField: "_id",
              foreignField: "channel",
              as: "subscribers",
            },
          },
          {
            $addFields: {
              subscriberCount: { $size: "$subscribers" },
            },
          },
          {
            $project: {
              username: 1,
              avatar: 1,
              subscriberCount: 1,
            },
          },
        ],
      },
    },
    {
      $unwind: {
        path: "$ownerDetails",
        preserveNullAndEmptyArrays: true,
      },
    },
  ]);
  if (!video) {
    throw new ApiError(404, "Video not found");
  }
  if (!video.isPublished) {
    throw new ApiError(404, "Video not found or unpublished");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, "Video fetched successfully", video));
});

const updateVideo = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  const { title, description } = req.body ?? {};
  const clientThumbnail = req.files?.thumbnail?.[0].path;
  const userId = req.user._id;
  if (!videoId || !isValidObjectId(videoId)) {
    throw new ApiError(400, "Valid video id is required");
  }
  if (!title && !description && !clientThumbnail) {
    throw new ApiError(400, "At least one field is required");
  }

  const video = await Video.findById(videoId)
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
  let result; //To store response of video uploaded to cloud

  if (title) video.title = title;
  if (description) video.description = description;
  if (clientThumbnail) {
    result = await uploadOnCloudinary(video.owner.email, clientThumbnail);
    if (!result) {
      throw new ApiError(500, "Error while uploading file");
    }
    video.thumbnail = {
      url: result.url,
      public_id: result.public_id,
      resource_type: result.resource_type,
    };
  }

  const updated = await video.save();
  if (!updated) {
    const cleanNewThumbnail = await deleteFromCloudinary(
      result.public_id,
      result.resource_type
    );
    if (!cleanNewThumbnail) {
      logger.info("[VideoController]: Error while deleting previous files");
    }
    throw new ApiError(500, "Error in updating the video");
  }

  if (clientThumbnail && oldPublicId) {
    const cleanExistingFiles = await deleteFromCloudinary(
      oldPublicId,
      oldResourceType
    );
    if (!cleanExistingFiles) {
      logger.info("[VideoController]: Error while deleting previous files");
    }
  }

  return res
    .status(200)
    .json(new ApiResponse(200, "Video updated successfully", video));
});

const deleteVideo = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  const userId = req.user._id;
  if (!videoId || !isValidObjectId(videoId)) {
    throw new ApiError(400, "Valid videoId is required");
  }

  const video = await Video.findById(videoId).select(
    "videoFile thumbnail owner"
  );
  if (!video) {
    throw new ApiError(404, "Video not found");
  }
  if (!video.owner.equals(userId)) {
    throw new ApiError(403, "You are not authorized to perform this action");
  }

  const deleteVideo = await Video.deleteOne({ _id: videoId });
  if (!deleteVideo.deletedCount) {
    throw new ApiError(500, "Error while deleting video");
  }

  const deleteVideoFromCloud = await deleteFromCloudinary(
    video.videoFile.public_id,
    video.videoFile.resource_type
  );
  const deleteThumbnailFromCloud = await deleteFromCloudinary(
    video.thumbnail.public_id,
    video.thumbnail.resource_type
  );
  if (deleteVideoFromCloud && deleteThumbnailFromCloud) {
    logger.info("[VideoController]: delete video and thumbnail successful");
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

  const video = await Video.findById(videoId).select("isPublished owner");
  if (!video) {
    throw new ApiError(404, "Video not found");
  }

  if (!video.owner.equals(userId)) {
    throw new ApiError(403, "you are not authorized to perform this action");
  }

  video.isPublished = !video.isPublished;
  const updatedVideo = await video.save();
  if (!updatedVideo) {
    throw new ApiError(500, "Error while updating video");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(200, "Publish video toggle successful", updatedVideo)
    );
});

//get my channel videos
const getMyVideos = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    query,
    sortBy = "createdAt",
    sortType = "desc",
  } = req.query;
  const userId = req.user._id;

  //Retrives all published videos of a user
  const pipeLine = [];

  //sort by user
  pipeLine.push({
    $match: {
      owner: new mongoose.Types.ObjectId(userId),
    },
  });

  //results of search query
  if (query && typeof query === "string") {
    pipeLine.push({
      $match: {
        $or: [
          { title: { $regex: query, $options: "i" } },
          { description: { $regex: query, $options: "i" } },
        ],
      },
    });
  }

  //Add owner channel name, avatar and subsriberCount
  pipeLine.push(
    {
      $lookup: {
        from: "users",
        localField: "owner",
        foreignField: "_id",
        as: "ownerDetails",
        pipeline: [
          {
            $lookup: {
              from: "subscriptions",
              localField: "_id",
              foreignField: "channel",
              as: "subscribers",
            },
          },
          {
            $addFields: {
              subscriberCount: { $size: "$subscribers" },
            },
          },
          {
            $project: {
              username: 1,
              avatar: 1,
              subscriberCount: 1,
            },
          },
        ],
      },
    },
    { $unwind: "$ownerDetails" }
  );

  const allowedSortFields = ["duration", "views", "createdAt"];
  const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : "createdAt";
  const sortOrder = sortType === "asc" ? 1 : -1;
  pipeLine.push({
    $sort: { [safeSortBy]: sortOrder },
  });

  const videoAggregate = Video.aggregate(pipeLine);

  const options = {
    page: Math.max(1, parseInt(page, 10) || 1),
    limit: Math.min(50, Math.max(10, parseInt(limit, 10) || 10)),
  };

  const result = await Video.aggregatePaginate(videoAggregate, options);

  return res
    .status(200)
    .json(new ApiResponse(200, "Videos for user fetched successfully", result));
});

//get subscribed channels videos
const getAllSubscribedVideos = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    query,
    sortBy = "createdAt",
    sortType = "desc",
  } = req.query;

  const subscriberId = req.user._id;

  // 1. Get all channel IDs the current user has subscribed to
  const subscriptions = await Subscription.find({
    subscriber: new mongoose.Types.ObjectId(subscriberId),
  }).select("channel -_id");

  const channelIds = subscriptions.map((sub) => sub.channel);

  // Early exit if user has no subscriptions
  if (!channelIds.length) {
    return res.status(200).json(
      new ApiResponse(200, "Subscribed videos fetched successfully", {
        docs: [],
        totalDocs: 0,
        limit: Math.min(50, Math.max(10, parseInt(limit, 10) || 10)),
        page: Math.max(1, parseInt(page, 10) || 1),
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
      })
    );
  }

  const pipeLine = [];

  // Filter by subscribed channels (owners)
  pipeLine.push({
    $match: {
      owner: { $in: channelIds },
    },
  });

  // All published videos
  pipeLine.push({ $match: { isPublished: true } });

  // Results of search query
  if (query && typeof query === "string" && query.trim()) {
    pipeLine.push({
      $match: {
        $or: [
          { title: { $regex: query.trim(), $options: "i" } },
          { description: { $regex: query.trim(), $options: "i" } },
        ],
      },
    });
  }

  // Add owner channel name, avatar and subscriberCount
  pipeLine.push(
    {
      $lookup: {
        from: "users",
        localField: "owner",
        foreignField: "_id",
        as: "ownerDetails",
        pipeline: [
          {
            $lookup: {
              from: "subscriptions",
              localField: "_id",
              foreignField: "channel",
              as: "subscribers",
            },
          },
          {
            $project: {
              username: 1,
              avatar: 1,
            },
          },
        ],
      },
    },
    { $unwind: "$ownerDetails" }
  );

  const allowedSortFields = ["duration", "views", "createdAt"];
  const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : "createdAt";
  const sortOrder = sortType === "asc" ? 1 : -1;

  pipeLine.push({
    $sort: { [safeSortBy]: sortOrder, _id: -1 },
  });

  const videoAggregate = Video.aggregate(pipeLine);

  const options = {
    page: Math.max(1, parseInt(page, 10) || 1),
    limit: Math.min(50, Math.max(10, parseInt(limit, 10) || 10)),
  };

  const result = await Video.aggregatePaginate(videoAggregate, options);

  return res
    .status(200)
    .json(new ApiResponse(200, "Videos for user fetched successfully", result));
});

const toggleFromWatchList = asyncHandler(async (req, res) => {
  const { isAdd, videoId } = req.params;
  if (isAdd !== "add" && isAdd !== "delete") {
    throw new ApiError(400, "Action must be add or delete");
  }
  if (!videoId || !isValidObjectId(videoId)) {
    throw new ApiError(400, "Valid videoid is required");
  }

  const video = await Video.findById(videoId);
  if (!video) {
    throw new ApiError(404, "Video not found");
  }

  const userId = req.user._id;
  const update =
    isAdd === "add"
      ? { $addToSet: { watchhistory: videoId } }
      : { $pull: { watchhistory: videoId } };
  const user = await User.findByIdAndUpdate(userId, update, {
    returnDocument: "after",
  }).select("watchhistory");

  if (!user) {
    throw new ApiError(404, "user not found");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        "toggle video history from user's watchhistory",
        user
      )
    );
});

export {
  getAllPublishedVideos,
  publishAVideo,
  getVideoById,
  updateVideo,
  deleteVideo,
  togglePublishStatus,
  getMyVideos,
  getAllSubscribedVideos,
  toggleFromWatchList,
};
