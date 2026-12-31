import { Router } from "express";
import {
  createTweet,
  getUserTweets,
  updateTweet,
  deleteTweet,
  retrieveSubscribedTweets,
  retriveAllTweets,
} from "../controllers/tweet.controller.js";
import { toggleTweetLike } from "../controllers/like.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.route("/").post(verifyJWT, createTweet);

router.route("/:tweetId").patch(verifyJWT, updateTweet);

router.route("/:tweetId").delete(verifyJWT, deleteTweet);

router.route("/retrieveSubscribed").get(verifyJWT, retrieveSubscribedTweets);

router.route("/retrieveAllTweets").get(verifyJWT, retriveAllTweets);

router.route("/:userId").get(verifyJWT, getUserTweets);

router.route("/toggleLike/:tweetId").post(verifyJWT, toggleTweetLike);

export default router;
