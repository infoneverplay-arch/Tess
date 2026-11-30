# Tips posting queue

Each `tipNN.json` here is one short video waiting to be posted. Fields:

- `id`: tip id, e.g. `tip07`
- `post_after_utc`: don't post before this time (ISO 8601, UTC)
- `video_url`: mp4 to download
- `caption`: TikTok caption
- `yt_title`, `yt_description`: YouTube Shorts title and description
- `ig_caption`: Instagram Reels caption

The poster checks this folder about every 15 minutes, posts any tip whose time has passed and isn't in its local `done.txt`, then records the id there.
