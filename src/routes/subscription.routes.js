import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  toggleSubscription,
  getUserChannelSubscribers,
  getSubscribedChannels,
} from "../controllers/subscription.controller.js";

const router = Router();

router.route("/").post(verifyJWT, toggleSubscription);

router
  .route("/subscribers/:channelId")
  .get(verifyJWT, getUserChannelSubscribers);

router.route("/channels/:subscriberId").get(verifyJWT, getSubscribedChannels);

export default router;
