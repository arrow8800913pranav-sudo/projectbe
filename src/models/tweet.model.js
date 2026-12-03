import monggose, { Schema } from "mongoose";

const tweetSchema = new Schema(
  {
    content: {
      type: string,
      required: true,
    },
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

export const Tweet = new mongoose.model("Tweet", tweetSchema);
