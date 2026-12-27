import mongoose, { isValidObjectId } from "mongoose";
import { Tweet } from "../models/tweet.model.js";
import { Subscription } from "../models/subscription.model.js";
import ApiError from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const createTweet = asyncHandler(async (req, res) => {
  const { rawContent } = req.body;
  const content = typeof rawContent === "string" ? rawContent.trim() : "";
  if (!content) {
    throw new ApiError(400, "Content is required");
  }
  const userId = req.user._id;
  const tweet = await Tweet.create({ content, owner: userId });
  if (!tweet) {
    throw new ApiError(500, "Failed to create tweet");
  }
  return res
    .status(201)
    .json(new ApiResponse(201, "Tweet created successfully", tweet));
});

const getUserTweets = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  if (!userId) {
    throw new ApiError(400, "User id is required");
  }
  const tweets = await Tweet.find({ owner: userId });
  return res
    .status(200)
    .json(new ApiResponse(200, "User tweets fetched successfully", tweets));
});

const updateTweet = asyncHandler(async (req, res) => {
  const { tweetId } = req.params;
  const { rawContent } = req.body;
  const content = typeof rawContent === "string" ? rawContent.trim() : "";
  if (!content || !tweetId || !isValidObjectId(tweetId)) {
    throw new ApiError(400, "Content and valid tweetId are required");
  }

  const userId = req.user._id;
  const tweet = await Tweet.findByIdAndUpdate(
    { _id: tweetId, owner: userId },
    { $set: { content } },
    { new: true, runValidators: true }
  );
  if (!tweet) {
    throw new ApiError(
      403,
      "Tweet not found or you are not authorized to update"
    );
  }
  return res
    .status(200)
    .json(new ApiResponse(200, "Tweet updated successfully", tweet));
});

const deleteTweet = asyncHandler(async (req, res) => {
  const { tweetId } = req.params;
  if (!tweetId || !isValidObjectId(tweetId)) {
    throw new ApiError(400, "Valid tweet id is required");
  }
  const userId = req.user._id;
  const tweet = await Tweet.findByIdAndDelete({ _id: tweetId, owner: userId });
  if (!tweet) {
    throw new ApiError(
      403,
      "Tweet not found or you are authorized to delete it"
    );
  }
  return res
    .status(200)
    .json(new ApiResponse(200, "Tweet deleted successfully", tweet));
});

const retrieveSubscribedTweets = asyncHandler(async (req, res) => {
  console.log("\n[TweetController]:\tretrive subscribed tweets called");
  const userId = req.user._id;
  console.log("\n[TweetController]:\tExtracted user id: ", userId);
  const pipeline = [
    // 1. Match subscription docs where the current user is the subscriber
    {
      $match: {
        subscriber: new mongoose.Types.ObjectId(userId),
        channel: { $ne: new mongoose.Types.ObjectId(userId) },
      },
    },

    // 2. Join tweets where tweet.owner matches this subscription's channel
    {
      $lookup: {
        from: "tweets",
        localField: "channel",
        foreignField: "owner",
        as: "tweets",
      },
    },

    // 3. Flatten the tweets array so each tweet becomes its own document
    {
      $unwind: "$tweets",
    },

    // 4. Promote the joined tweet to the top level (and optionally attach channel info)
    {
      $replaceRoot: {
        newRoot: "$tweets",
      },
    },

    // 5.newest tweets first
    {
      $sort: {
        createdAt: -1,
      },
    },
  ];
  const tweets = await Subscription.aggregate(pipeline);
  if (!tweets) {
    throw new ApiError(500, "Error while fetching the tweets");
  }
  return res
    .status(200)
    .json(
      new ApiResponse(200, "Subscribed tweets fetched successfully", tweets)
    );
});

export {
  createTweet,
  getUserTweets,
  updateTweet,
  deleteTweet,
  retrieveSubscribedTweets,
};
