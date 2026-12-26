import mongoose, { Schema } from "mongoose";
import ApiError from "../utils/ApiError.js";

const likeSchema = new Schema(
  {
    comment: {
      type: Schema.Types.ObjectId,
      ref: "Comment",
    },
    video: {
      type: Schema.Types.ObjectId,
      ref: "Video",
    },
    tweet: {
      type: Schema.Types.ObjectId,
      ref: "Tweet",
    },
    likedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

likeSchema.index(
  { video: 1, likedBy: 1 },
  {
    unique: true,
    partialFilterExpression: {
      video: { $exists: true },
    },
  }
);

likeSchema.index(
  { comment: 1, likedBy: 1 },
  {
    unique: true,
    partialFilterExpression: {
      comment: { $exists: true },
    },
  }
);

likeSchema.index(
  { tweet: 1, likedBy: 1 },
  {
    unique: true,
    partialFilterExpression: {
      tweet: { $exists: true },
    },
  }
);

likeSchema.pre("validate", function (next) {
  const targets = [this.comment, this.video, this.tweet].filter(Boolean);

  if (targets.length === 0) {
    return next(
      new ApiError(400, "Like must reference a comment, video, or tweet.")
    );
  }

  if (targets.length > 1) {
    return next(
      new ApiError(400, "Like cannot reference more than one target.")
    );
  }

  next();
});

export const Like = mongoose.model("Like", likeSchema);
