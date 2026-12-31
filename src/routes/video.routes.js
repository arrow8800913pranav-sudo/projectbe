import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  publishAVideo,
  getVideoById,
  updateVideo,
  deleteVideo,
  togglePublishStatus,
  getAllPublishedVideos,
  getMyVideos,
  getAllSubscribedVideos,
} from "../controllers/video.controller.js";
import { toggleVideoLike } from "../controllers/like.controller.js";
import { upload } from "../middlewares/multer.middleware.js";

const router = Router();

router.route("/").post(
  verifyJWT,
  upload.fields([
    { name: "videoFile", maxCount: 1 },
    { name: "thumbnail", maxCount: 1 },
  ]),
  publishAVideo
);

router
  .route("/:videoId")
  .patch(
    verifyJWT,
    upload.fields([{ name: "thumbnail", maxCount: 1 }]),
    updateVideo
  );

router.route("/:videoId").delete(verifyJWT, deleteVideo);

router.route("/").get(verifyJWT, getAllPublishedVideos);

router.route("/my-channel").get(verifyJWT, getMyVideos);

router.route("/subscribed-videos").get(verifyJWT, getAllSubscribedVideos);

router.route("/:videoId").get(verifyJWT, getVideoById);

router.route("/toggle-publish/:videoId").patch(verifyJWT, togglePublishStatus);

router.route("/toggleLike/:videoId").post(verifyJWT, toggleVideoLike);

export default router;
