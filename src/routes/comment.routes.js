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

router.route("/retrieve/:videoId").get(verifyJWT, getVideoComments);

router.route("/create").post(verifyJWT, addComment);

router.route("/update").patch(verifyJWT, updateComment);

router.route("/delete").delete(verifyJWT, deleteComment);

router.route("/toggleLike").post(verifyJWT, toggleCommentLike);

export default router;
