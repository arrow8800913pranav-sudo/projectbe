import mongoose, { isValidObjectId } from "mongoose";
import { Comment } from "../models/comment.model.js";
import { Video } from "../models/video.model.js";
import { Tweet } from "../models/tweet.model.js";
import ApiError from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// without using aggregate pagination
// const getVideoComments = asyncHandler(async (req, res) => {
//   const { videoId } = req.params;
//   if (!videoId || !isValidObjectId(videoId)) {
//     throw new ApiError(400, "Valid video id is required");
//   }

//   const { page = 1, limit = 10 } = req.query;
//   const limitNum = Math.min(100, parseInt(limit, 10) || 10);
//   const pageNum = Math.max(1, parseInt(page, 10) || 1);
//   const skip = (pageNum - 1) * limitNum;

//   const [ comments, total ] = await Promise.all([
//     Comment.find({ video: videoId })
//       .sort({ createdAt: -1, id: -1 })
//       .skip(skip)
//       .limit(limitNum),
//     Comment.countDocuments({ video: videoId }),
//   ]);

//   const responseBody = {
//     comments,
//     pagination: {
//       page: pageNum,
//       limit: limitNum,
//       total: total,
//       totalPages: Math.ceil(total / limitNum),
//     },
//   };

//   return res
//     .status(200)
//     .json(new ApiResponse(200, "comments fetched successfully", responseBody));
// });

const getVideoComments = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  if (!videoId || !isValidObjectId(videoId)) {
    throw new ApiError(400, "Valid video id is required");
  }

  const { page = 1, limit = 10 } = req.query;
  const limitNum = Math.min(100, parseInt(limit, 10) || 10);
  const pageNum = Math.max(1, parseInt(page, 10) || 1);

  const pipeline = Comment.aggregate([
    { $match: { video: new mongoose.Types.ObjectId(videoId) } },
    { $sort: { createdAt: -1, _id: -1 } },
  ]);

  const result = await Comment.aggregatePaginate(pipeline, {
    page: pageNum,
    limit: limitNum,
  });
  result.docs = await Comment.populate(result.docs, {
    path: "owner",
    select: "_id username avatar",
  });

  return res
    .status(200)
    .json(new ApiResponse(200, "Comments fetched successfully", result));
});

const getTweetComments = asyncHandler(async (req, res) => {
  const { tweetId } = req.params;
  if (!tweetId || !isValidObjectId(tweetId)) {
    throw new ApiError(400, "Valid tweet id is required");
  }

  const { page = 1, limit = 10 } = req.query;
  const limitNum = Math.min(100, parseInt(limit, 10) || 10);
  const pageNum = Math.max(1, parseInt(page, 10) || 1);

  const pipeline = Comment.aggregate([
    { $match: { tweet: new mongoose.Types.ObjectId(tweetId) } },
    { $sort: { createdAt: -1, _id: -1 } },
  ]);

  const result = await Comment.aggregatePaginate(pipeline, {
    page: pageNum,
    limit: limitNum,
  });
  result.docs = await Comment.populate(result.docs, {
    path: "owner",
    select: "_id username avatar",
  });

  return res
    .status(200)
    .json(new ApiResponse(200, "Comments fetched successfully", result));
});

const addVideoComment = asyncHandler(async (req, res) => {
  const { videoId, rawContent } = req.body;
  if (!videoId || !isValidObjectId(videoId)) {
    throw new ApiError(400, "Valid videoId is required");
  }

  const content = typeof rawContent === "string" ? rawContent.trim() : "";
  if (!content) {
    throw new ApiError(400, "Not empty content as string is required");
  }

  const video = await Video.findById(videoId);
  if (!video) {
    throw new ApiError(404, "Video does not exist");
  }

  const owner = req.user._id;

  const comment = await Comment.create({ content, video: video._id, owner });
  await comment.populate({ path: "owner", select: "_id username avatar" });
  return res
    .status(201)
    .json(new ApiResponse(201, "Comment added successfully", comment));
});

const addTweetComment = asyncHandler(async (req, res) => {
  const { tweetId, rawContent } = req.body;
  if (!tweetId || !isValidObjectId(tweetId)) {
    throw new ApiError(400, "Valid tweet Id is required");
  }

  const content = typeof rawContent === "string" ? rawContent.trim() : "";
  if (!content) {
    throw new ApiError(400, "non empty content as string is required");
  }

  const owner = req.user._id;

  const tweet = await Tweet.findById(tweetId);
  if (!tweet) {
    throw new ApiError(404, "Tweet does not exist");
  }

  const comment = await Comment.create({ content, tweet: tweet._id, owner });
  await comment.populate({ path: "owner", select: "_id username avatar" });

  return res
    .status(201)
    .json(new ApiResponse(201, "Comment added successfully", comment));
});

const updateComment = asyncHandler(async (req, res) => {
  const { commentId, rawContent } = req.body;
  if (!commentId || !isValidObjectId(commentId)) {
    throw new ApiError(400, "Valid commentId is required");
  }

  const content = typeof rawContent === "string" ? rawContent.trim() : "";
  if (!content) {
    throw new ApiError(400, "Non empty content as string is required");
  }

  const userId = req.user._id;
  const updatedComment = await Comment.findOneAndUpdate(
    { _id: commentId, owner: userId },
    { $set: { content: content } },
    { returnDocument: "after", runValidators: true }
  );
  if (!updatedComment) {
    throw new ApiError(
      403,
      "Comment not found or you are not authorized to update this comment"
    );
  }
  await updatedComment.populate({ path: "owner", select: "_id username avatar" });

  return res
    .status(200)
    .json(new ApiResponse(200, "Comment updated successfully", updatedComment));
});

const deleteComment = asyncHandler(async (req, res) => {
  const { commentId } = req.params;
  if (!commentId || !isValidObjectId(commentId)) {
    throw new ApiError(400, "Valid commentId is required");
  }

  const userId = req.user._id;
  const comment = await Comment.findOneAndDelete({
    _id: commentId,
    owner: userId,
  });
  if (!comment) {
    throw new ApiError(
      403,
      "Comment not found or you are not authorized to delete this comment"
    );
  }
  return res
    .status(200)
    .json(new ApiResponse(200, "comment deleted successfully"));
});

export {
  getVideoComments,
  getTweetComments,
  addVideoComment,
  addTweetComment,
  updateComment,
  deleteComment,
};
