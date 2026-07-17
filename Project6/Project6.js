const CHANNEL_URL = 'https://www.youtube.com/@TheBestJackLambert';

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[href="#channel"]').forEach((link) => {
    link.href = CHANNEL_URL;
  });

  document.querySelectorAll('.channel-video-card iframe, .channel-feature iframe').forEach((frame) => {
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
  });
});
