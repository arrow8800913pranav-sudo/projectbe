# API contract

Compact reference for the Express + MongoDB API. Source of truth: `src/routes`,
`src/controllers`, and `src/models`.

## Basics

- Base URL: `http://localhost:8000/api/v1` (`PORT` overrides `8000`).
- JSON request/response unless an endpoint says `multipart/form-data`.
- Protected endpoints accept `accessToken` cookie or `Authorization: Bearer <token>`.
  Login sets access/refresh cookies and also returns both tokens in `data`.
- Success: `{ statusCode, message, data?, success: true }`.
- Error: `{ statusCode, message, success: false, errors? }`; development may add `stack`.
- Uploads are stored in Cloudinary. MongoDB URL is `CONNECTION_STRING` plus database
  name `url-shortner`.

`auth` below means a valid access token is required. IDs are MongoDB ObjectIds.
Fields marked `file` are multipart file parts.

## Endpoints

### Users — `/users`

| Method + path | Auth | Input / purpose |
| --- | --- | --- |
| `POST /register` | — | Multipart: `fullname`, `email`, `password`, `username`, `avatar` (required file), `coverImage` (optional file). |
| `POST /login` | — | JSON: `username` or `email`, and `password`. |
| `GET /forgot-password/:email` | — | Starts reset; returns reset token in `data`. |
| `POST /reset-password/:rawToken` | — | JSON: `password`. |
| `POST /refresh-token` | — | Refresh token cookie or JSON `refreshToken`. |
| `POST /logout` | auth | Clears token cookies and stored refresh token. |
| `POST /change-password` | auth | JSON: `oldPassword`, `newPassword`. |
| `GET /current-user` | auth | Current user. |
| `PATCH /update-account` | auth | JSON: `fullname`, `email` (both required). |
| `PATCH /avatar` | auth | Multipart file: `avatar`. |
| `PATCH /cover-image` | auth | Multipart file: `coverImage`. |
| `GET /c/:username` | auth | Channel profile and subscription counts/status. |
| `GET /watch-history` | auth | Current user's watch history. |

### Videos — `/videos`

| Method + path | Auth | Input / purpose |
| --- | --- | --- |
| `GET /` | auth | Published videos; query: `page`, `limit` (10–50), `query`, `userId` (filter by channel), `sortBy` (`duration`, `views`, `createdAt`), `sortType` (`asc` or `desc`). Paginated. |
| `GET /my-channel` | auth | Current user's videos, including unpublished videos; query: `page`, `limit`, `query`, `sortBy`, `sortType`. Paginated. |
| `POST /` | auth | Multipart: `title`, `description`, `videoFile` and `thumbnail` (files; both required). |
| `GET /:videoId` | auth | Fetch published video; owner may fetch an unpublished one. |
| `PATCH /:videoId` | auth | Multipart: at least one of `title`, `description`, `thumbnail` (file); owner only. |
| `DELETE /:videoId` | auth | Delete video; owner only. |
| `PATCH /toggle-publish/:videoId` | auth | Toggle publication; owner only. |
| `POST /toggleLike/:videoId` | auth | Toggle current user's like. |

### Comments — `/comments`

| Method + path | Auth | Input / purpose |
| --- | --- | --- |
| `GET /video/:videoId` | auth | Query `page`, `limit` (max 100); paginated video comments. |
| `GET /tweet/:tweetId` | auth | Query `page`, `limit` (max 100); paginated tweet comments. |
| `POST /video` | auth | JSON: `videoId`, `rawContent` (non-empty; max 200 chars). |
| `POST /tweet` | auth | JSON: `tweetId`, `rawContent` (non-empty; max 200 chars). |
| `PATCH /` | auth | JSON: `commentId`, `rawContent` (non-empty; max 200 chars); owner only. |
| `DELETE /:commentId` | auth | Delete own comment. |
| `POST /toggleLike/:commentId` | auth | Toggle current user's like. |

### Tweets — `/tweets`

| Method + path | Auth | Input / purpose |
| --- | --- | --- |
| `POST /` | auth | JSON: `rawContent` (non-empty; max 500 chars). |
| `GET /retrieveAllTweets` | auth | Query `page`, `limit` (max 50), optional `query`; paginated tweets with author details. |
| `GET /retrieveSubscribed` | auth | Tweets from subscribed channels, newest first. |
| `GET /:userId` | auth | List a user's tweets. |
| `PATCH /:tweetId` | auth | JSON: `rawContent` (non-empty); owner only. |
| `DELETE /:tweetId` | auth | Delete own tweet. |
| `POST /toggleLike/:tweetId` | auth | Toggle current user's like. |

### Subscriptions — `/subscribe`

| Method + path | Auth | Input / purpose |
| --- | --- | --- |
| `POST /` | auth | JSON: `channelId`; toggle subscription. |
| `GET /subscribers/:channelId` | auth | List subscriptions to a channel. |
| `GET /channels/:subscriberId` | auth | List channels a user subscribes to. |

## Data model shorthand

- **User:** `username`, `email`, `fullname`, `avatar`, `coverImage`; password and
  token fields are private. Media values contain `url`, `public_id`, `resource_type`.
- **Video:** `title`, `description`, `videoFile`, `thumbnail`, `duration`, `views`,
  `isPublished`, `owner` (User).
- **Comment:** `content`, exactly one of `video` (Video) or `tweet` (Tweet), `owner` (User).
- **Tweet:** `content`, `owner` (User).
- **Subscription:** `subscriber` and `channel` (both User references).
- **Like:** `likedBy` (User) and exactly one of `video`, `comment`, `tweet`.
- All listed models use MongoDB ObjectIds; most records have `createdAt`/`updatedAt`.

## Caller caveats

- `POST /users/register` sends HTTP 200 while its response body says `statusCode: 201`.
- `refresh-token` currently expects `newRefreshToken` from a helper that returns
  `refreshToken`; its refreshed-token response/cookie may therefore be undefined.
- The watch-history handler references `mongoose` without importing it, so that
  endpoint currently fails at runtime.
- Playlist and liked-video models/handlers exist, but no corresponding API routes
  are mounted.
