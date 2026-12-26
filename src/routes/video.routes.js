import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  publishAVideo,
  getVideoById,
  updateVideo,
  deleteVideo,
  togglePublishStatus,
} from "../controllers/video.controller.js";

const router = Router();

router.route("/create").post(verifyJWT, publishAVideo);

router.route("/update/:videoId").patch(verifyJWT, updateVideo);

router.route("/delete").delete(verifyJWT, deleteVideo);

router.route("/retrieve/:videoId").get(verifyJWT, getVideoById);

router.route("/toggle-publish/:videoId").patch(verifyJWT, togglePublishStatus);
