import { isValidObjectId } from "mongoose";
import { Subscription } from "../models/subscription.model.js";
import ApiError from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { User } from "../models/user.model.js";

const toggleSubscription = asyncHandler(async (req, res) => {
  const { channelId } = req.body;
  if (!channelId || !isValidObjectId(channelId)) {
    throw new ApiError(400, "Valid channel id is required");
  }

  const subscriber = req.user._id;
  const subscription = await Subscription.findOne({
    subscriber,
    channel: channelId,
  });
  if (subscription) {
    const deleted = await Subscription.deleteOne({ _id: subscription._id });
    if (!deleted.deletedCount) {
      throw new ApiError(500, "Error while unsubscribing");
    }
    return res
      .status(200)
      .json(new ApiResponse(200, "Unsubscribed successfully"));
  }

  const channel = await User.findById(channelId);
  if (!channel) {
    throw new ApiError(404, "Channel not found");
  }

  const subscribe = await Subscription.create({ subscriber, channel });
  if (!subscribe) {
    throw new ApiError(500, "Error while subscribing");
  }
  return res
    .status(201)
    .json(new ApiResponse(201, "Subscribed successfully", subscribe));
});

// controller to return subscriber list of channel hyala koni subscribe kelay
const getUserChannelSubscribers = asyncHandler(async (req, res) => {
  const { channelId } = req.params;
  if (!channelId) {
    throw new ApiError(400, "Channel id is required");
  }
  if (!isValidObjectId(channelId)) {
    throw new ApiError(400, "invalid channel id");
  }

  const subscriberList = await Subscription.find({
    channel: channelId,
  }).populate("channel", "fullname username avatar");
  if (!subscriberList) {
    throw new ApiError(404, "Error while fetching the subscriber list");
  }
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        "subscriber list fetched successfully",
        subscriberList
      )
    );
});

// controller to return channel list to which user has subscribed hyane konala subscribe kelay
const getSubscribedChannels = asyncHandler(async (req, res) => {
  const { subscriberId } = req.params;
  if (!subscriberId) {
    throw new ApiError(400, "Channel id is required");
  }
  if (!isValidObjectId(subscriberId)) {
    throw new ApiError(400, "invalid channel id");
  }

  const channelList = await Subscription.find({ subscriber: subscriberId });
  if (!channelList || channelList.length === 0) {
    throw new ApiError(404, "No channels found");
  }
  return res
    .status(200)
    .json(
      new ApiResponse(200, "channel list fetched successfully", channelList)
    );
});

export { toggleSubscription, getUserChannelSubscribers, getSubscribedChannels };
