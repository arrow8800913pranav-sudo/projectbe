import { isValidObjectId } from "mongoose";
import { Like } from "../models/like.model.js";
import { Video } from "../models/video.model.js";
import { Comment } from "../models/comment.model.js";
import { Tweet } from "../models/tweet.model.js";
import ApiError from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const toggleVideoLike = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  if (!videoId || !isValidObjectId(videoId)) {
    throw new ApiError(400, "Valid videoId is required");
  }
  console.log("\n[LikeController]:\tvideoId: ", videoId);
  const video = await Video.findById(videoId);
  if (!video) {
    throw new ApiError(404, "Video does not exists");
  }
  console.log("\n[LikeController]:\tvideo object found: ", video);
  const userId = req.user._id;
  const likeBody = { video: videoId, likedBy: userId };
  const like = await Like.findOne(likeBody);
  if (like) {
    const removeLike = await Like.deleteOne(likeBody);
    if (!removeLike?.deletedCount) {
      throw new ApiError(500, "Error while removing the like");
    }
    return res
      .status(200)
      .json(new ApiResponse(200, "Like removed successfully"));
  }
  console.log("\n[LikeController]:\tlike does not exist already");
  try {
    const addedLike = await Like.create(likeBody);
    if (!addedLike) {
      throw new ApiError(500, "Error while lliking the video");
    }
    console.log("\n[LikeController]:\tlike created in try: ", addedLike);
    return res
      .status(201)
      .json(new ApiResponse(201, "Liked video successfully"));
  } catch (err) {
    if (err?.code === 11000) {
      console.log("\n[LikeController]:\tlike not created in catch...");
      return res
        .status(200)
        .json(new ApiResponse(200, "Liked video successfully"));
    }
    console.log(
      "\n[LikeController]:\tlike not created in catch and throwing error: ",
      err
    );
    throw err;
  }
});

const toggleCommentLike = asyncHandler(async (req, res) => {
  const { commentId } = req.params;
  if (!commentId || !isValidObjectId(commentId)) {
    throw new ApiError(400, "Valid commentId is required");
  }
  const comment = await Comment.findById(commentId);
  if (!comment) {
    throw new ApiError(404, "comment does not exists");
  }
  const userId = req.user._id;
  const likeBody = { comment: commentId, likedBy: userId };
  const like = await Like.findOne(likeBody);
  if (like) {
    await Like.deleteOne(likeBody);
    return res
      .status(200)
      .json(new ApiResponse(200, "Like removed successfully"));
  }
  try {
    await Like.create(likeBody);
    return res
      .status(201)
      .json(new ApiResponse(201, "Liked comment successfully"));
  } catch (err) {
    if (err?.code === 11000) {
      return res
        .status(200)
        .json(new ApiResponse(200, "Liked comment successfully"));
    }
    throw err;
  }
});

const toggleTweetLike = asyncHandler(async (req, res) => {
  const { tweetId } = req.params;
  if (!tweetId || !isValidObjectId(tweetId)) {
    throw new ApiError(400, "Valid tweetId is required");
  }
  const tweet = await Tweet.findById(tweetId);
  if (!tweet) {
    throw new ApiError(404, "tweet does not exists");
  }
  const userId = req.user._id;
  const likeBody = { tweet: tweetId, likedBy: userId };
  const like = await Like.findOne(likeBody);
  if (like) {
    await Like.deleteOne(likeBody);
    return res
      .status(200)
      .json(new ApiResponse(200, "Like removed successfully"));
  }
  try {
    await Like.create(likeBody);
    return res
      .status(201)
      .json(new ApiResponse(201, "Liked tweet successfully"));
  } catch (err) {
    if (err?.code === 11000) {
      return res
        .status(200)
        .json(new ApiResponse(200, "Liked tweet successfully"));
    }
    throw err;
  }
});

const getLikedVideos = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const likes = await Like.find({
    likedBy: userId,
    video: { $exists: true, $ne: null },
  }).populate({
    path: "video",
    match: { _id: { $exists: true } },
  });
  const validLikes = likes.filter((like) => like.video != null);
  const videos = validLikes.map((like) => like.video);
  return res
    .status(200)
    .json(new ApiResponse(200, "Liked videos fetched successfully", videos));
});

export { toggleCommentLike, toggleTweetLike, toggleVideoLike, getLikedVideos };
