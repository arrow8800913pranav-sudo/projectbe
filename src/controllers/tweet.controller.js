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
  const tweets = await Tweet.find({ owner: userId }).sort({ createdAt: -1 });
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
  const tweet = await Tweet.findOneAndUpdate(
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
  const tweet = await Tweet.findOneAndDelete({ _id: tweetId, owner: userId });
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
  const userId = req.user._id;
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

    {
      $lookup: {
        from: "users",
        localField: "owner",
        foreignField: "_id",
        as: "ownerDetails",
        pipeline: [
          {
            $project: {
              username: 1,
              avatar: 1,
            },
          },
        ],
      },
    },
    {
      $unwind: "$ownerDetails",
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

const retriveAllTweets = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    query,
    sortBy = "createdAt",
    sortType = "desc",
    userId,
  } = req.query;
  const pipeLine = [];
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

  if (query && typeof query === "string") {
    pipeLine.push({
      $match: {
        $or: [{ content: { $regex: query, $options: "i" } }],
      },
    });
  }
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
  const allowedSortFields = ["createdAt"]; //keeping this as an array if any field is to be added in future
  const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : "createdAt";
  const sortOrder = sortType === "asc" ? 1 : -1;
  pipeLine.push({
    $sort: { [safeSortBy]: sortOrder },
  });

  const tweetAggregate = Tweet.aggregate(pipeLine);

  const options = {
    page: Math.max(1, parseInt(page, 10) || 1),
    limit: Math.min(50, Math.max(10, parseInt(limit, 10) || 10)),
  };

  const result = await Tweet.aggregatePaginate(tweetAggregate, options);
  return res
    .status(200)
    .json(new ApiResponse(200, "Tweets retrieved successfully", result));
});

export {
  createTweet,
  getUserTweets,
  updateTweet,
  deleteTweet,
  retrieveSubscribedTweets,
  retriveAllTweets,
};
