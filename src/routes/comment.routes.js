import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  getVideoComments,
  addComment,
  updateComment,
  deleteComment,
} from "../controllers/comment.controller.js";
import { toggleCommentLike } from "../controllers/like.controller.js";

const router = Router();

router.route("/:videoId").get(verifyJWT, getVideoComments);

router.route("/").post(verifyJWT, addComment);

router.route("/").patch(verifyJWT, updateComment);

router.route("/:commentId").delete(verifyJWT, deleteComment);

router.route("/toggleLike/:commentId").post(verifyJWT, toggleCommentLike);

export default router;
