import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  getVideoComments,
  addVideoComment,
  updateComment,
  deleteComment,
  getTweetComments,
  addTweetComment,
} from "../controllers/comment.controller.js";
import { toggleCommentLike } from "../controllers/like.controller.js";

const router = Router();

router.route("/video/:videoId").get(verifyJWT, getVideoComments);

router.route("/tweet/:tweetId").get(verifyJWT, getTweetComments);

router.route("/video").post(verifyJWT, addVideoComment);

router.route("/tweet").post(verifyJWT, addTweetComment);

router.route("/").patch(verifyJWT, updateComment);

router.route("/:commentId").delete(verifyJWT, deleteComment);

router.route("/toggleLike/:commentId").post(verifyJWT, toggleCommentLike);

export default router;
