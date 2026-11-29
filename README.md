# MELLI

A modern messaging app focused on expressive conversations.

## First milestone

- Account onboarding: display name, unique username, avatar
- Chat list and one-to-one conversation UI
- Text messages and attachment entry points
- Voice messages and round video messages
- Sticker editor: import, crop, position, add captions, export
- Custom emoji packs: import, crop, organize and export

## Development

This repository is the frontend foundation. Real accounts, cross-device chat delivery, secure media storage, and synchronized sticker/emoji packs require a backend service and must be configured before production use.

Open `index.html` in a modern browser for the local prototype.


## Voice messages and round video notes

The browser records voice notes and front-camera video notes with the MediaRecorder API. Media files are stored in a private Supabase Storage bucket named `chat-media`; chat members can read files belonging to their chats.

Before using voice/video messages, apply the SQL in `supabase/migrations/20261129000000_chat_media.sql` in the Supabase SQL Editor. It creates the private bucket and its chat-member storage policies. Recording requires HTTPS and browser permission for the microphone/camera. Limits: 3 minutes for voice notes, 60 seconds for video notes, 15 MB per voice file and 50 MB per video file.
