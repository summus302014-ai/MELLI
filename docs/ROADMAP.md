# MELLI roadmap

## Milestone 1 — messaging experience
- [x] Name, username and avatar onboarding
- [x] Responsive chat list and conversation view
- [x] Text messages
- [x] Image and file attachment entry points
- [x] Browser voice recording
- [x] Browser video-circle recording
- [x] Sticker editor: image import, scale, rotation, caption and PNG export
- [x] Custom emoji collection prototype
- [ ] Real accounts and unique username validation
- [ ] Persistent conversations shared across devices
- [ ] Secure media upload and delivery
- [ ] True crop/drag positioning and transparent-background preservation
- [ ] Sticker and emoji pack synchronization

## Important prototype limits
The current build is a frontend prototype. User data and chat history are stored in the current browser using localStorage. Recorded media uses temporary browser object URLs and will not sync to another device or survive every browser session. The demo chat contacts are sample content. Microphone and camera recording require browser permission and a secure context (HTTPS or localhost).

Before public launch, connect an authentication and database backend, implement authorization and realtime message delivery, and store media in private object storage with access controls. Never put service-role keys or private secrets in frontend code.

## Run locally
Open `index.html` through a local development server (for example, VS Code Live Server). Use localhost for microphone and camera permissions.
