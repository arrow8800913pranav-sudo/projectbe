import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  publishAVideo,
  getVideoById,
  updateVideo,
  deleteVideo,
  togglePublishStatus,
} from "../controllers/video.controller.js";
import { upload } from "../middlewares/multer.middleware.js";

const router = Router();

router
  .route("/")
  .post(
    verifyJWT,
    upload.fields(
      { name: "video", maxCount: 1 },
      { name: "thumbnail", maxCount: 1 }
    ),
    publishAVideo
  );

router
  .route("/:videoId")
  .patch(verifyJWT, upload.single("thumbnail"), updateVideo);

router.route("/:videoId").delete(verifyJWT, deleteVideo);

router.route("/").get(verifyJWT, getVideoById);

router.route("/toggle-publish/:videoId").patch(verifyJWT, togglePublishStatus);

export default router;
