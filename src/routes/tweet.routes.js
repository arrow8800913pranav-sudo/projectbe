import { Router } from "express";
import {
  createTweet,
  getUserTweets,
  updateTweet,
  deleteTweet,
  retrieveSubscribedTweets,
} from "../controllers/tweet.controller.js";
import { toggleTweetLike } from "../controllers/like.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.route("/create").post(verifyJWT, createTweet);

router.route("/retrieve/:userId").get(verifyJWT, getUserTweets);

router.route("/update").patch(verifyJWT, updateTweet);

router.route("/delete").delete(verifyJWT, deleteTweet);

router.route("/retrieveSubscribed").get(verifyJWT, retrieveSubscribedTweets);

router.route("/toggleLike").post(verifyJWT, toggleTweetLike);

export default router;
