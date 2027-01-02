import { asyncHandler } from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import { User } from "../models/user.model.js";
import {
  uploadOnCloudinary,
  deleteFromCloudinary,
} from "../utils/cloudinary.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import logger from "../utils/logger.js";

const options = {
  secure: true,
  httponly: true,
  sameSite: 'none',
};

const generateAccessRefreshToken = async (userId) => {
  try {
    const user = await User.findById(userId);
    const accessToken = await user.generateAccessToken();
    const refreshToken = await user.generateRefreshToken();

    user.refreshToken = refreshToken;
    await user.save({ validateBeforeSave: false });

    return { accessToken, refreshToken };
  } catch (error) {
    throw new ApiError(500, "Something went wrong while generating tokens");
  }
};

const registerUser = asyncHandler(async (req, res) => {
  const { fullname, email, password, username } = req.body;

  if (
    [fullname, email, password, username].some(
      (field) => typeof field !== "string" || field.trim() === ""
    )
  ) {
    throw new ApiError(400, "All validations are required");
  }

  const existingUser = await User.findOne({
    $or: [{ email }, { username }],
  });

  if (existingUser) {
    throw new ApiError(409, "Email or username already exists");
  }

  const avatarLocalPath = req.files?.avatar?.[0]?.path;
  const coverLocalPath = req.files?.coverImage?.[0]?.path;

  if (!avatarLocalPath) {
    throw new ApiError(400, "Avatar is required");
  }

  const uploadedAvatar = await uploadOnCloudinary(email, avatarLocalPath);

  if (!uploadedAvatar) {
    throw new ApiError(500, "Avatar upload failed");
  }

  const coverImage = coverLocalPath
    ? await uploadOnCloudinary(email, coverLocalPath)
    : null;

  const user = await User.create({
    fullname,
    email,
    password,
    username: username.toLowerCase(),
    avatar: {
      url: uploadedAvatar.url,
      resource_type: uploadedAvatar.resource_type,
      public_id: uploadedAvatar.public_id,
    },
    coverImage: {
      url: coverImage?.url || "",
      public_id: coverImage?.public_id,
      resource_type: coverImage?.resource_type,
    },
  });

  const createdUser = await User.findById(user._id).select(
    "-password -refreshToken"
  );

  if (!createdUser) {
    await deleteFromCloudinary(
      uploadedAvatar.public_id,
      uploadedAvatar.resource_type
    );
    await deleteFromCloudinary(
      coverImage?.public_id,
      coverImage?.resource_type
    );
    throw new ApiError(500, "Something went wrong while registering the user");
  }

  return res
    .status(201)
    .json(new ApiResponse(201, "User created successfully", createdUser));
});

const loginUser = asyncHandler(async (req, res) => {
  //take the payload username and/or email and password
  //validate email, password, username
  //search email and/or useername
  //match the password (compare encrypted password)
  //handle user does not exist, wrong password
  //Generate access, refresh tokens (return email, username if required)

  const { username, email, password } = req.body;
  if (!username && !email) {
    throw new ApiError(400, "User name or email is required");
  }

  const user = await User.findOne({
    $or: [{ username }, { email }],
  });
  if (!user) throw new ApiError(404, "User does not exist");

  const isPasswordCorrect = await user.isPasswordCorrect(password);
  if (!isPasswordCorrect) throw new ApiError(401, "Password is incorrect");

  const { accessToken, refreshToken } = await generateAccessRefreshToken(
    user._id
  );
  const loggedInUser = await User.findById(user._id).select(
    "-password -refreshToken"
  );
  // const options = {
  //   httpOnly: true,
  //   secure: true,
  // };
  return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(
      new ApiResponse(200, "User login successfull", {
        user: loggedInUser,
        accessToken,
        refreshToken,
      })
    );
});

const logoutUser = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(
    req.user._id,
    {
      $unset: {
        refreshToken: 1,
      },
    },
    {
      returnDocument: "after",
    }
  );

  return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(200, "User logout successfull", {}));
});

const refreshAccessToken = asyncHandler(async (req, res) => {
  const incomingRefreshToken =
    req.cookies?.refreshToken || req.body.refreshToken;

  if (!incomingRefreshToken) {
    throw new ApiError(401, "Unauthorized error");
  }

  try {
    const decodedToken = jwt.verify(
      incomingRefreshToken,
      process.env.REFRESH_TOKEN_SECRET
    );

    const user = await User.findById(decodedToken?._id);

    if (!user) {
      throw new ApiError(401, "Invalid refresh token");
    }

    if (incomingRefreshToken !== user.refreshToken) {
      throw new ApiError(401, "Refresh token is expired or used");
    }

    const { accessToken, refreshToken: newRefreshToken } =
      await generateAccessRefreshToken(user._id);

    return res
      .status(200)
      .cookie("accessToken", accessToken, options)
      .cookie("refreshToken", newRefreshToken, options)
      .json(
        new ApiResponse(200, "Session renewed successfully", {
          accessToken,
          refreshToken: newRefreshToken,
        })
      );
  } catch (error) {
    throw new ApiError(401, "Invalid refresh token");
  }
});

const changeCurrentPassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  if (!oldPassword || !newPassword) {
    throw new ApiError(400, "Both Old and new passwords are required");
  }

  const user = await User.findById(req.user?._id);
  const isPasswordCorrect = await user.isPasswordCorrect(oldPassword);

  if (!isPasswordCorrect) {
    throw new ApiError(400, "Invalid old password");
  }

  user.password = newPassword;
  await user.save({ validateBeforeSave: false });

  return res
    .status(200)
    .json(new ApiResponse(200, "Password changed successfully", {}));
});

const getCurrentUser = asyncHandler(async (req, res) => {
  return res
    .status(200)
    .json(new ApiResponse(200, "User details fetched successfully", req.user));
});

const updateUserDetails = asyncHandler(async (req, res) => {
  const { fullname, email, username } = req.body;

  if (!fullname && !email && !username) {
    throw new ApiError(400, "at least field is required");
  }

  const userId = req.user._id;
  const [existingEmail, existingUsername] = await Promise.all([
    email
      ? User.exists({ _id: { $ne: userId }, email })
      : Promise.resolve(null),
    username
      ? User.exists({ _id: { $ne: userId }, username })
      : Promise.resolve(null),
  ]);

  if (existingEmail) {
    throw new ApiError(409, "Email already exists");
  }
  if (existingUsername) {
    throw new ApiError(409, "Username already exists");
  }

  const fieldsToUpdate = {
    fullname,
    email,
    username,
  };
  const setPayload = Object.fromEntries(
    Object.entries(fieldsToUpdate).filter(([, value]) => {
      return value != null && value !== "";
    })
  );

  let user;
  try {
    user = await User.findByIdAndUpdate(
      userId,
      {
        $set: setPayload,
      },
      { returnDocument: "after", runValidators: true }
    ).select("-password -refreshToken");
  } catch (error) {
    logger.error({ error }, "[UserController]: Error while updating user");
    if (error?.code ?? error.errorResponse.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      const value = error.keyValue[field];
      throw new ApiError(409, `${field}: ${value} is already taken`);
    }
    throw new ApiError(500, "Error while updating user");
  }
  if (!user) {
    throw new ApiError(404, "User not found");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, "details updated successfully", user));
});

const updateAvatar = asyncHandler(async (req, res) => {
  //Extract and Check image locally
  const avatarLocalPath = req.file?.path;
  const userId = req.user._id;
  if (!avatarLocalPath) {
    throw new ApiError(400, "Avatar file is missing");
  }

  //Find user for existing assets and email records extraction
  const existingUser = await User.findById(userId)
    .select("avatar email")
    .lean();
  if (!existingUser) {
    throw new ApiError(404, "Error while finding the user");
  }

  //Upload modified assets first and check
  const uploadedAvatar = await uploadOnCloudinary(
    existingUser.email,
    avatarLocalPath
  );
  if (!uploadedAvatar?.url || !uploadedAvatar?.public_id) {
    throw new ApiError(502, "Failed to upload avatar to Cloudinary");
  }

  //Update the user records in DB first
  const avatarBody = {
    url: uploadedAvatar.url,
    public_id: uploadedAvatar.public_id,
    resource_type: uploadedAvatar.resource_type,
  };

  const user = await User.findByIdAndUpdate(
    userId,
    {
      $set: {
        avatar: avatarBody,
      },
    },
    {
      returnDocument: "after",
    }
  ).select("avatar");

  //Clean up old assets
  const oldPublicId = existingUser.avatar.public_id;
  const oldResourceType = existingUser.avatar.resource_type;

  if (oldPublicId) {
    const deleteOldAssetResult = await deleteFromCloudinary(
      oldPublicId,
      oldResourceType
    );

    if (!deleteOldAssetResult) {
      logger.info("[UserController]: Error while cleaning up old assets");
    }
  }

  return res
    .status(200)
    .json(new ApiResponse(200, "Avatar image updated successfully", user));
});

const updateCoverImage = asyncHandler(async (req, res) => {
  const coverLocalPath = req.file?.path;
  const userId = req.user._id;
  if (!coverLocalPath) {
    throw new ApiError(400, "Avatar file is missing");
  }

  const existingUser = await User.findById(userId)
    .select("coverImage email")
    .lean();
  if (!existingUser) {
    throw new ApiError(404, "Error while finding the user");
  }

  const cover = await uploadOnCloudinary(existingUser.email, coverLocalPath);
  if (!cover.url || !cover.public_id) {
    throw new ApiError(502, "Error in uploading the file");
  }

  const coverImageBody = {
    url: cover.url,
    public_id: cover.public_id,
    resource_type: cover.resource_type,
  };
  const user = await User.findByIdAndUpdate(
    userId,
    {
      $set: {
        coverImage: coverImageBody,
      },
    },
    {
      returnDocument: "after",
    }
  ).select("coverImage");

  const oldPublicId = existingUser.coverImage.public_id;
  const oldResourceType = existingUser.coverImage.resource_type;
  if (oldPublicId) {
    const deleteOldAssetResult = await deleteFromCloudinary(
      oldPublicId,
      oldResourceType
    );
    if (!deleteOldAssetResult) {
      logger.info("[UserController]: Error while deleting old assets");
    }
  }

  return res
    .status(200)
    .json(new ApiResponse(200, "Cover image updated successfully", user));
});

const getUserChannelDetails = asyncHandler(async (req, res) => {
  const { username } = req.params;
  if (!username?.trim()) {
    throw new ApiError(400, "username is missing");
  }

  const channel = await User.aggregate([
    {
      $match: {
        username: username.toLowerCase(),
      },
    },
    {
      $lookup: {
        from: "subscriptions",
        localField: "_id",
        foreignField: "channel",
        as: "subscribers",
      },
    },
    {
      $lookup: {
        from: "subscriptions",
        localField: "_id",
        foreignField: "subscriber",
        as: "subscribedTo",
      },
    },
    {
      $addFields: {
        subscribersCount: {
          $size: "$subscribers",
        },
        subscribedToCount: {
          $size: "$subscribedTo",
        },
        isSubscribed: {
          $cond: {
            if: { $in: [req.user?._id, "$subscribers.subscriber"] },
            then: true,
            else: false,
          },
        },
      },
    },
    {
      $project: {
        fullname: 1,
        username: 1,
        subscribersCount: 1,
        subscribedToCount: 1,
        isSubscribed: 1,
        avatar: 1,
        coverImage: 1,
        email: 1,
      },
    },
  ]);

  if (!channel.length) {
    throw new ApiError(404, "Channel not found");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(200, "Channel details fetched successfully", channel[0])
    );
});

const getWatchHistory = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const user = await User.findById(userId)
    .select("watchhistory")
    .populate("watchhistory");
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  logger.info({ user }, "[UserController]: User watchhistory fetched");
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        "watch history fetched successfully",
        user.watchhistory
      )
    );
});

const initiateFrogotPassword = asyncHandler(async (req, res) => {
  //Retireve params
  const { email } = req.params;
  if (!email) {
    throw new ApiError(400, "Email is required");
  }
  //Find user from DB
  const user = await User.findOne({ email });
  if (!user) {
    throw new ApiError(404, "User does not exist");
  }
  //Generate raw token to share with client
  const rawToken = await crypto.randomBytes(24).toString("hex");
  if (!rawToken) {
    logger.info("[UserController]: Some issue with generating rawToken");
    throw new ApiError(500, "Internal server error");
  }
  //Hash the token for DB
  const hashedToken = await crypto
    .createHash("sha256")
    .update(rawToken)
    .digest("hex");
  //15 minutes of expiry for DB
  const expiredAt = Date.now() + 15 * 60 * 1000;
  //save required to DB
  user.resetPasswordToken = hashedToken;
  user.ResetPasswordTokenExpiresAt = expiredAt;
  await user.save({ validateBeforeSave: false });

  return res
    .status(200)
    .json(new ApiResponse(200, "Email sent for reset password", rawToken));
});

const resetFrogotPassword = asyncHandler(async (req, res) => {
  const { rawToken } = req.params;
  const { password } = req.body;

  if (!rawToken) {
    throw new ApiError(401, "Access unauthorized");
  }
  if (!password) {
    throw new ApiError(400, "New password required");
  }

  const hashedToken = await crypto
    .createHash("sha256")
    .update(rawToken)
    .digest("hex");
  if (!hashedToken) {
    logger.info("[UserController]: hashedToken value is empty");
    throw new ApiError(500, "Internal server error");
  }

  const user = await User.findOne({ resetPasswordToken: hashedToken });
  if (!user) {
    throw new ApiError(401, "Access unathorized");
  }

  if (user.ResetPasswordTokenExpiresAt < Date.now()) {
    user.resetPasswordToken = undefined;
    user.ResetPasswordTokenExpiresAt = undefined;
    throw new ApiError(401, "Invalid or expired token");
  }

  user.password = password;
  user.resetPasswordToken = undefined;
  user.ResetPasswordTokenExpiresAt = undefined;
  await user.save({ validateBeforeSave: false });

  return res
    .status(200)
    .json(new ApiResponse(200, "Reset password successful"));
});

export {
  registerUser,
  loginUser,
  logoutUser,
  refreshAccessToken,
  changeCurrentPassword,
  getCurrentUser,
  updateUserDetails,
  updateAvatar,
  updateCoverImage,
  getUserChannelDetails,
  getWatchHistory,
  initiateFrogotPassword,
  resetFrogotPassword,
};
