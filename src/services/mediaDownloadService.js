import axios from 'axios';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { logger } from '../utils/logger.js';

export const DISCORD_MAX_FILE_BYTES = 24 * 1024 * 1024; // 24MB safe Discord upload limit
const TEMP_DIR = path.resolve(process.cwd(), 'temp');
const COOKIES_PATH = path.resolve(process.cwd(), 'cookies.txt');

export const DEFAULT_USER_AGENT =
  process.env.INSTAGRAM_USER_AGENT ||
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';

/**
 * Resolves yt-dlp executable path (supports YTDLP_PATH or local ./bin/yt-dlp for Linux containers like bot-hosting.net).
 */
export function getYtDlpBinary() {
  const candidates = [
    process.env.YTDLP_PATH,
    path.resolve(process.cwd(), 'bin', 'yt-dlp'),
    path.resolve(process.cwd(), 'bin', 'yt-dlp_linux'),
    path.resolve(process.cwd(), 'yt-dlp'),
    path.resolve(process.cwd(), 'yt-dlp_linux')
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return 'yt-dlp';
}

function getFfmpegLocation() {
  const candidates = [
    process.env.FFMPEG_PATH,
    path.resolve(process.cwd(), 'bin', 'ffmpeg'),
    path.resolve(process.cwd(), 'ffmpeg')
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

/**
 * Detects social media platform from URL.
 * @param {string} url
 * @returns {string|null}
 */
export function detectPlatform(url) {
  if (!url || typeof url !== 'string') return null;
  const lower = url.toLowerCase();

  if (/instagram\.com|instagr\.am|ig\.me/.test(lower)) return 'instagram';
  if (/youtube\.com|youtu\.be/.test(lower)) return 'youtube';
  if (/tiktok\.com|vm\.tiktok\.com/.test(lower)) return 'tiktok';
  if (/twitter\.com|x\.com|t\.co/.test(lower)) return 'twitter';
  if (/facebook\.com|fb\.watch|fb\.com/.test(lower)) return 'facebook';
  if (/pinterest\.com|pin\.it/.test(lower)) return 'pinterest';
  if (/threads\.net|threads\.com/.test(lower)) return 'threads';

  return null;
}

/**
 * Parses cookie pairs from env (`INSTAGRAM_COOKIE` or `INSTAGRAM_SESSION_ID`) and writes Netscape cookies.txt for yt-dlp if provided.
 * @param {string|null} csrfToken
 * @param {string|null} midToken
 * @returns {string|null} Path to cookies.txt if available, otherwise null
 */
export function ensureCookiesFile(csrfToken = null, midToken = null) {
  try {
    if (fs.existsSync(COOKIES_PATH) && fs.statSync(COOKIES_PATH).size > 20) {
      return COOKIES_PATH;
    }

    const cookiePairs = [];
    const envCookie = (process.env.INSTAGRAM_COOKIE || '').trim();
    const envSession = (process.env.INSTAGRAM_SESSION_ID || '').trim();

    if (envCookie) {
      for (const part of envCookie.split(';')) {
        const idx = part.indexOf('=');
        if (idx > 0) {
          cookiePairs.push([part.slice(0, idx).trim(), part.slice(idx + 1).trim()]);
        }
      }
    } else if (envSession) {
      if (envSession.includes(';') || envSession.includes('=')) {
        for (const part of envSession.split(';')) {
          const idx = part.indexOf('=');
          if (idx > 0) {
            cookiePairs.push([part.slice(0, idx).trim(), part.slice(idx + 1).trim()]);
          }
        }
      } else {
        const decoded = decodeURIComponent(envSession);
        const uidMatch = decoded.match(/^(\d+)/);
        if (uidMatch) {
          cookiePairs.push(['ds_user_id', uidMatch[1]]);
        }
        cookiePairs.push(['sessionid', decoded]);
      }
    }

    if (csrfToken && !cookiePairs.some(([k]) => k === 'csrftoken')) {
      cookiePairs.push(['csrftoken', csrfToken]);
    }
    if (midToken && !cookiePairs.some(([k]) => k === 'mid')) {
      cookiePairs.push(['mid', midToken]);
    }

    if (cookiePairs.length === 0) {
      return null;
    }

    const expires = Math.floor(Date.now() / 1000) + 365 * 24 * 60 * 60;
    const lines = ['# Netscape HTTP Cookie File'];
    for (const [name, value] of cookiePairs) {
      if (!name || !value) continue;
      lines.push(`.instagram.com\tTRUE\t/\tTRUE\t${expires}\t${name}\t${value}`);
    }

    if (lines.length > 1) {
      fs.writeFileSync(COOKIES_PATH, `${lines.join('\n')}\n`, 'utf8');
      return COOKIES_PATH;
    }
  } catch (err) {
    logger.debug(`[Download] ensureCookiesFile error: ${err.message}`);
  }
  return null;
}

/**
 * Returns formatted Cookie header string from cookies.txt or environment variables.
 * @returns {string}
 */
export function getEnvCookieHeader() {
  if (fs.existsSync(COOKIES_PATH) && fs.statSync(COOKIES_PATH).size > 20) {
    try {
      const lines = fs.readFileSync(COOKIES_PATH, 'utf8').split('\n');
      const pairs = [];
      for (const line of lines) {
        if (!line.startsWith('#') && line.trim()) {
          const parts = line.split('\t');
          if (parts.length >= 7) {
            pairs.push(`${parts[5]}=${parts[6].trim()}`);
          }
        }
      }
      if (pairs.length > 0) return pairs.join('; ');
    } catch (_) {}
  }

  const envCookie = (process.env.INSTAGRAM_COOKIE || '').trim();
  if (envCookie) return envCookie;

  const envSession = (process.env.INSTAGRAM_SESSION_ID || '').trim();
  if (envSession) {
    if (envSession.includes('=')) return envSession;
    const uidMatch = envSession.match(/^(\d+)/);
    return uidMatch
      ? `ds_user_id=${uidMatch[1]}; sessionid=${envSession}`
      : `sessionid=${envSession}`;
  }

  return '';
}

function getFormatSelector(type, quality) {
  if (type === 'audio') {
    return 'bestaudio/best';
  }
  switch (quality) {
    case '720p':
      return 'bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[height<=720][ext=mp4]/best[height<=720]/best';
    case '480p':
      return 'bestvideo[height<=480][ext=mp4]+bestaudio[ext=m4a]/best[height<=480][ext=mp4]/best[height<=480]/best';
    case 'low':
      return 'worst[ext=mp4]/worst';
    case 'best':
    default:
      return 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best';
  }
}

function cleanupDir(dirPath) {
  try {
    if (fs.existsSync(dirPath)) {
      fs.rmSync(dirPath, { recursive: true, force: true });
    }
  } catch (_) {}
}

/**
 * Fetches metadata (direct URL, title, thumbnail) via yt-dlp --dump-single-json without downloading.
 */
async function probeMediaInfoYtDlp(url, cookieFile) {
  return new Promise((resolve) => {
    const args = ['--dump-single-json', '--no-playlist', '--no-warnings', '--skip-download'];
    if (cookieFile) args.push('--cookies', cookieFile);
    args.push(url);

    const proc = spawn(getYtDlpBinary(), args, { windowsHide: true });
    let stdout = '';
    const timer = setTimeout(() => {
      try { proc.kill(); } catch (_) {}
      resolve(null);
    }, 20000);

    proc.stdout.on('data', (d) => { stdout += d; });
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0 && stdout.trim()) {
        try {
          resolve(JSON.parse(stdout));
        } catch {
          resolve(null);
        }
      } else {
        resolve(null);
      }
    });
    proc.on('error', () => {
      clearTimeout(timer);
      resolve(null);
    });
  });
}

/**
 * Downloads real media using yt-dlp into a temporary workspace folder, reads into a Buffer, and cleans up.
 * @param {string} url
 * @param {string} type
 * @param {string} quality
 */
export async function downloadMediaYtDlp(url, type = 'video', quality = 'best') {
  const jobId = crypto.randomBytes(6).toString('hex');
  const jobDir = path.join(TEMP_DIR, jobId);
  fs.mkdirSync(jobDir, { recursive: true });

  const cookieFile = ensureCookiesFile();
  const outputTemplate = path.join(jobDir, 'media.%(ext)s');
  const formatSelector = getFormatSelector(type, quality);

  const args = [
    '--no-playlist',
    '--no-warnings',
    '-f', formatSelector,
    '--max-filesize', '50M',
    '-o', outputTemplate
  ];

  if (type === 'audio') {
    args.push('-x', '--audio-format', 'mp3');
  } else {
    args.push('--merge-output-format', 'mp4');
  }

  if (cookieFile) {
    args.push('--cookies', cookieFile);
  }

  const ffmpegLoc = getFfmpegLocation();
  if (ffmpegLoc) {
    args.push('--ffmpeg-location', ffmpegLoc);
  }

  args.push(url);

  try {
    const runResult = await new Promise((resolve) => {
      const proc = spawn(getYtDlpBinary(), args, { windowsHide: true });
      let stderr = '';
      let stdout = '';

      proc.stdout.on('data', (d) => { stdout += d; });
      proc.stderr.on('data', (d) => { stderr += d; });

      const timer = setTimeout(() => {
        try { proc.kill(); } catch (_) {}
        resolve({ code: -1, stderr: 'Download timed out after 90s' });
      }, 90000);

      proc.on('close', (code) => {
        clearTimeout(timer);
        resolve({ code, stdout, stderr });
      });

      proc.on('error', (err) => {
        clearTimeout(timer);
        resolve({ code: -1, stderr: err.message });
      });
    });

    const files = fs.existsSync(jobDir) ? fs.readdirSync(jobDir) : [];
    const downloadedFile = files.find((f) => !f.endsWith('.part') && !f.endsWith('.ytdl'));

    if (!downloadedFile) {
      // Check if file exceeded max-filesize or if metadata is available
      const info = await probeMediaInfoYtDlp(url, cookieFile);
      if (info && info.url) {
        return {
          success: true,
          type,
          tooLarge: true,
          title: info.title || 'Media',
          thumbnailUrl: info.thumbnail || null,
          mediaUrl: info.url,
          platform: detectPlatform(url) || 'unknown'
        };
      }
      return {
        success: false,
        error: runResult.stderr?.trim()?.split('\n').pop() || 'yt-dlp could not download this media.'
      };
    }

    const fullPath = path.join(jobDir, downloadedFile);
    const stats = fs.statSync(fullPath);
    const ext = path.extname(downloadedFile).replace('.', '').toLowerCase() || (type === 'audio' ? 'mp3' : 'mp4');

    if (stats.size > DISCORD_MAX_FILE_BYTES) {
      const info = await probeMediaInfoYtDlp(url, cookieFile);
      return {
        success: true,
        type,
        tooLarge: true,
        fileSize: stats.size,
        title: info?.title || 'Media',
        thumbnailUrl: info?.thumbnail || null,
        mediaUrl: info?.url || url,
        filename: `download_${Date.now()}.${ext}`,
        platform: detectPlatform(url) || 'unknown'
      };
    }

    const buffer = fs.readFileSync(fullPath);
    return {
      success: true,
      type,
      tooLarge: false,
      buffer,
      fileSize: stats.size,
      filename: `media_${Date.now()}.${ext}`,
      platform: detectPlatform(url) || 'unknown'
    };
  } catch (err) {
    return { success: false, error: err.message };
  } finally {
    cleanupDir(jobDir);
  }
}

/**
 * Streams a binary media URL into a Buffer, aborting early if size exceeds DISCORD_MAX_FILE_BYTES (24MB)
 * to keep memory low on 256MB hosting containers.
 */
async function downloadBufferFromUrl(mediaUrl, defaultExt = 'jpg', type = 'photo') {
  const controller = new AbortController();
  const res = await axios.get(mediaUrl, {
    responseType: 'stream',
    headers: { 'User-Agent': DEFAULT_USER_AGENT },
    timeout: 30000,
    signal: controller.signal
  });

  const contentLen = Number(res.headers['content-length'] || 0);
  if (contentLen > DISCORD_MAX_FILE_BYTES) {
    controller.abort();
    return {
      success: true,
      type,
      tooLarge: true,
      mediaUrl,
      fileSize: contentLen
    };
  }

  const chunks = [];
  let totalBytes = 0;

  return await new Promise((resolve, reject) => {
    res.data.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > DISCORD_MAX_FILE_BYTES) {
        controller.abort();
        res.data.destroy();
        resolve({
          success: true,
          type,
          tooLarge: true,
          mediaUrl,
          fileSize: totalBytes
        });
        return;
      }
      chunks.push(chunk);
    });

    res.data.on('end', () => {
      if (totalBytes > DISCORD_MAX_FILE_BYTES) return;
      const buffer = Buffer.concat(chunks, totalBytes);
      resolve({
        success: true,
        type,
        tooLarge: false,
        buffer,
        fileSize: buffer.length,
        filename: `media_${Date.now()}.${defaultExt}`
      });
    });

    res.data.on('error', (err) => {
      if (controller.signal.aborted) return;
      reject(err);
    });
  });
}

const IG_MOBILE_UA =
  'Instagram 269.0.0.18.75 Android (33/13; 480dpi; 1080x2400; samsung; SM-G991B; o1s; exynos2100; en_US; 443292437)';

const IG_SHORTCODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function shortcodeToMediaId(shortcode) {
  if (!shortcode) return null;
  let id = 0n;
  for (const ch of shortcode) {
    const idx = IG_SHORTCODE_ALPHABET.indexOf(ch);
    if (idx === -1) return null;
    id = id * 64n + BigInt(idx);
  }
  return id.toString();
}

/**
 * Pure-Node Instagram Reel/Post/Carousel extractor via mobile media/info API (no yt-dlp or ffmpeg needed).
 */
async function fetchInstagramByMobileApi(url, type, cookieHeader) {
  if (!cookieHeader) return null;
  const match = url.match(/\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
  const shortcode = match?.[1];
  if (!shortcode) return null;

  const mediaId = shortcodeToMediaId(shortcode);
  if (!mediaId) return null;

  try {
    const res = await axios.get(`https://i.instagram.com/api/v1/media/${mediaId}/info/`, {
      headers: {
        'User-Agent': IG_MOBILE_UA,
        'X-IG-App-ID': '936619743392459',
        'X-ASBD-ID': '129477',
        'Cookie': cookieHeader
      },
      timeout: 12000
    });

    const item = res.data?.items?.[0];
    if (!item) return null;

    const targetItem = Array.isArray(item.carousel_media) && item.carousel_media.length > 0
      ? item.carousel_media[0]
      : item;

    const videoUrl = targetItem.video_versions?.[0]?.url || item.video_versions?.[0]?.url;
    const imageUrl =
      targetItem.image_versions2?.candidates?.[0]?.url ||
      item.image_versions2?.candidates?.[0]?.url;

    if (videoUrl && type !== 'photo') {
      const downloaded = await downloadBufferFromUrl(videoUrl, 'mp4', type);
      return {
        ...downloaded,
        title: item.caption?.text?.slice(0, 120) || 'Instagram Reel',
        thumbnailUrl: imageUrl || null,
        platform: 'instagram'
      };
    }

    if (imageUrl) {
      const downloaded = await downloadBufferFromUrl(imageUrl, 'jpg', 'photo');
      return {
        ...downloaded,
        title: item.caption?.text?.slice(0, 120) || 'Instagram Photo',
        platform: 'instagram'
      };
    }
  } catch (err) {
    const status = err.response?.status;
    if (status === 401 || err.response?.data?.require_login) {
      logger.warn('[Instagram Mobile API] Session cookie expired or invalid (401 require_login). Refresh INSTAGRAM_SESSION_ID / cookies.txt.');
      return { authExpired: true };
    }
    logger.debug(`[Instagram Mobile API] notice for ${shortcode}: ${err.message}`);
  }

  return null;
}

/**
 * Fetches Instagram Story or Highlight media via Instagram mobile reels_media API.
 */
async function fetchInstagramStoryOrHighlight(url, type, cookieHeader) {
  if (!cookieHeader) return null;

  const mobileHeaders = {
    'User-Agent': IG_MOBILE_UA,
    'X-IG-App-ID': '936619743392459',
    'X-ASBD-ID': '129477',
    'Referer': 'https://www.instagram.com/',
    'Cookie': cookieHeader
  };

  let reelId = null;
  let targetMediaId = null;

  try {
    const parsedUrl = new URL(url);
    targetMediaId = parsedUrl.searchParams.get('story_media_id');
  } catch (_) {}

  const highlightMatch = url.match(/\/stories\/highlights\/(\d+)/i);
  if (highlightMatch?.[1]) {
    reelId = `highlight:${highlightMatch[1]}`;
  } else {
    const storyMatch = url.match(/\/stories\/([A-Za-z0-9_.]+)(?:\/(\d+))?/i);
    if (storyMatch?.[1]) {
      const username = storyMatch[1];
      if (storyMatch[2]) targetMediaId = targetMediaId || storyMatch[2];

      try {
        const pageRes = await axios.get(`https://www.instagram.com/stories/${encodeURIComponent(username)}/`, {
          headers: { 'User-Agent': DEFAULT_USER_AGENT, 'Cookie': cookieHeader },
          timeout: 10000
        });
        const html = typeof pageRes.data === 'string' ? pageRes.data : '';
        const uidMatch =
          html.match(new RegExp(`"username"\\s*:\\s*"${username.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}"[^}]{0,1500}"(?:pk|id)"\\s*:\\s*"?(\\d+)"?`, 'i')) ||
          html.match(/"user"\s*:\s*\{[^}]*"(?:pk|id)"\s*:\s*"?(\d+)"?/i);
        if (uidMatch?.[1]) {
          reelId = uidMatch[1];
        }
      } catch (err) {
        logger.debug(`[Instagram Story] user ID lookup notice: ${err.message}`);
      }
    }
  }

  if (!reelId) return null;

  try {
    const res = await axios.get(
      `https://i.instagram.com/api/v1/feed/reels_media/?reel_ids=${encodeURIComponent(reelId)}`,
      { headers: mobileHeaders, timeout: 12000 }
    );
    const reelData = res.data?.reels?.[reelId] || res.data?.reels_media?.[0];
    const items = reelData?.items || [];
    if (items.length === 0) return null;

    let selectedItem = items[0];
    if (targetMediaId) {
      const matched = items.find(
        (it) => String(it.pk) === String(targetMediaId) || String(it.id).startsWith(`${targetMediaId}_`)
      );
      if (matched) selectedItem = matched;
    }

    const videoUrl = selectedItem.video_versions?.[0]?.url;
    const imageUrl = selectedItem.image_versions2?.candidates?.[0]?.url;

    if (videoUrl && type !== 'photo') {
      const downloaded = await downloadBufferFromUrl(videoUrl, 'mp4', type);
      return {
        ...downloaded,
        title: reelData?.title || 'Instagram Story / Highlight',
        platform: 'instagram'
      };
    }

    if (imageUrl) {
      const downloaded = await downloadBufferFromUrl(imageUrl, 'jpg', 'photo');
      return {
        ...downloaded,
        title: reelData?.title || 'Instagram Story / Highlight',
        platform: 'instagram'
      };
    }
  } catch (err) {
    logger.warn(`[Instagram Story/Highlight] mobile API error: ${err.message}`);
  }

  return null;
}

/**
 * Fetches Instagram media (Video/Reel/Story/Highlight/Photo/DP).
 * Uses yt-dlp for video/reels and Instagram web/API fallbacks for photos & profile DPs.
 * @param {string} url
 * @param {string} type
 * @param {string} quality
 */
export async function fetchInstagram(url, type = 'video', quality = 'best') {
  const cookieHeader = getEnvCookieHeader();
  const headers = {
    'User-Agent': DEFAULT_USER_AGENT,
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9'
  };
  if (cookieHeader) headers.Cookie = cookieHeader;

  // 1. Profile Picture (DP) lookup
  if (type === 'dp') {
    const userMatch = url.match(/instagram\.com\/([A-Za-z0-9_.]+)/i);
    const username = userMatch?.[1];
    if (!username) {
      return { success: false, error: 'Could not extract Instagram username for DP.' };
    }

    const escapedUser = username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const extractTargetPicFromHtml = (html) => {
      if (!html || typeof html !== 'string') return null;

      // Only match profile_pic_url_hd when explicitly paired with the target username (never the logged-in viewer's DP!)
      const pairedRegex = new RegExp(
        `"username"\\s*:\\s*"${escapedUser}"[^}]{0,2000}"profile_pic_url(?:_hd)?"\\s*:\\s*"([^"]+)"`,
        'i'
      );
      const pairedMatch = html.match(pairedRegex);
      if (pairedMatch?.[1]) {
        return pairedMatch[1].replace(/\\u0026/g, '&').replace(/\\\//g, '/');
      }

      const reversePairedRegex = new RegExp(
        `"profile_pic_url(?:_hd)?"\\s*:\\s*"([^"]+)"[^}]{0,2000}"username"\\s*:\\s*"${escapedUser}"`,
        'i'
      );
      const reverseMatch = html.match(reversePairedRegex);
      if (reverseMatch?.[1]) {
        return reverseMatch[1].replace(/\\u0026/g, '&').replace(/\\\//g, '/');
      }

      const ogImg = html.match(/<meta property="og:image" content="([^"]+)"/i)?.[1];
      return ogImg ? ogImg.replace(/&amp;/g, '&') : null;
    };

    // 1a. web_profile_info API (HD profile_pic_url_hd when not rate-limited)
    try {
      const apiRes = await axios.get(
        `https://i.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
        {
          headers: {
            ...headers,
            'X-IG-App-ID': '936619743392459'
          },
          timeout: 10000
        }
      );
      const userObj = apiRes.data?.data?.user;
      if (userObj && userObj.username?.toLowerCase() === username.toLowerCase()) {
        const hdPic = userObj.profile_pic_url_hd || userObj.profile_pic_url;
        if (hdPic) {
          const downloaded = await downloadBufferFromUrl(hdPic, 'jpg', 'dp');
          return {
            ...downloaded,
            title: `@${username} Profile Picture`,
            platform: 'instagram'
          };
        }
      }
    } catch (err) {
      logger.debug(`[Instagram DP] web_profile_info notice: ${err.message}`);
    }

    // 1b. Authenticated profile HTML (only if target username's pic is explicitly matched)
    try {
      const pageRes = await axios.get(`https://www.instagram.com/${encodeURIComponent(username)}/`, {
        headers,
        timeout: 10000
      });
      const picUrl = extractTargetPicFromHtml(pageRes.data);
      if (picUrl) {
        const downloaded = await downloadBufferFromUrl(picUrl, 'jpg', 'dp');
        return {
          ...downloaded,
          title: `@${username} Profile Picture`,
          platform: 'instagram'
        };
      }
    } catch (err) {
      logger.debug(`[Instagram DP] profile HTML notice: ${err.message}`);
    }

    // 1c. Public crawler UA without cookies (fetches target account's og:image directly)
    for (const ua of [
      'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
    ]) {
      try {
        const pubRes = await axios.get(`https://www.instagram.com/${encodeURIComponent(username)}/`, {
          headers: { 'User-Agent': ua },
          timeout: 10000
        });
        const ogImg =
          typeof pubRes.data === 'string'
            ? pubRes.data.match(/<meta property="og:image" content="([^"]+)"/i)?.[1]?.replace(/&amp;/g, '&')
            : null;
        if (ogImg) {
          const downloaded = await downloadBufferFromUrl(ogImg, 'jpg', 'dp');
          return {
            ...downloaded,
            title: `@${username} Profile Picture`,
            platform: 'instagram'
          };
        }
      } catch (_) {}
    }

    return { success: false, error: 'Could not fetch profile picture (profile may be private or rate-limited).' };
  }

  // 2. Story / Highlight -> try mobile reels_media API first (yt-dlp often fails login check on highlights)
  if (/\/stories\//i.test(url) || type === 'story' || type === 'highlight') {
    const storyRes = await fetchInstagramStoryOrHighlight(url, type, cookieHeader);
    if (storyRes?.success) {
      return storyRes;
    }
  }

  // 3. Reel / Post / Photo -> fast pure-Node mobile API first (works on Linux hosts without yt-dlp/ffmpeg)
  let sessionExpired = false;
  if (type !== 'audio' && /\/(?:reel|reels|p|tv)\//i.test(url)) {
    const mobileRes = await fetchInstagramByMobileApi(url, type, cookieHeader);
    if (mobileRes?.success) {
      return mobileRes;
    }
    if (mobileRes?.authExpired) {
      sessionExpired = true;
    }
  }

  // 4. Video / Reel / Story / Highlight / Audio -> yt-dlp fallback
  if (type !== 'photo') {
    const canonicalUrl = /\/(?:reel|reels|p|tv)\//i.test(url) ? url.replace(/[?#].*$/, '') : url;
    const ytdlpRes = await downloadMediaYtDlp(canonicalUrl, type, quality);
    if (ytdlpRes.success) {
      return { ...ytdlpRes, platform: 'instagram' };
    }
    logger.warn(`[Instagram] yt-dlp failed for ${canonicalUrl}: ${ytdlpRes.error}`);
  }

  // 3. Direct HTML / embed / OpenGraph scrape fallback (works well for photos and some public reels)
  try {
    const cleanUrl = url.replace(/[?#].*$/, '');
    const pageRes = await axios.get(cleanUrl, { headers, timeout: 12000, maxRedirects: 5 });
    const html = typeof pageRes.data === 'string' ? pageRes.data : '';

    const videoUrl =
      html.match(/<meta property="og:video(?::secure_url)?" content="([^"]+)"/i)?.[1]?.replace(/&amp;/g, '&') ||
      html.match(/"video_url":"([^"]+)"/)?.[1]?.replace(/\\u0026/g, '&').replace(/\\\//g, '/');

    if (videoUrl && type !== 'photo') {
      const downloaded = await downloadBufferFromUrl(videoUrl, 'mp4', type);
      return { ...downloaded, platform: 'instagram' };
    }

    const imageUrl =
      html.match(/<meta property="og:image" content="([^"]+)"/i)?.[1]?.replace(/&amp;/g, '&') ||
      html.match(/"display_url":"([^"]+)"/)?.[1]?.replace(/\\u0026/g, '&').replace(/\\\//g, '/');

    if (imageUrl) {
      const downloaded = await downloadBufferFromUrl(imageUrl, 'jpg', 'photo');
      return { ...downloaded, platform: 'instagram' };
    }
  } catch (err) {
    logger.debug(`[Instagram] HTML scrape fallback notice: ${err.message}`);
  }

  return {
    success: false,
    error: sessionExpired
      ? 'Your INSTAGRAM_SESSION_ID / cookies.txt has expired. Please refresh it in .env / hosting panel.'
      : 'Could not extract Instagram media. Ensure the post is public or configure a valid INSTAGRAM_SESSION_ID / cookies.txt.'
  };
}

/**
 * Main download entry point used by /download command.
 */
export async function downloadMedia({ url, platform = 'auto', type = 'video', quality = 'best' }) {
  const resolvedPlatform = platform === 'auto' ? (detectPlatform(url) || 'instagram') : platform;

  if (resolvedPlatform === 'instagram') {
    return await fetchInstagram(url, type, quality);
  }

  // For other platforms, use yt-dlp (or direct image fetch if photo)
  if (type === 'photo') {
    try {
      const res = await axios.get(url, { headers: { 'User-Agent': DEFAULT_USER_AGENT }, timeout: 10000 });
      const html = typeof res.data === 'string' ? res.data : '';
      const ogImage = html.match(/<meta property="og:image" content="([^"]+)"/i)?.[1]?.replace(/&amp;/g, '&');
      if (ogImage) {
        const downloaded = await downloadBufferFromUrl(ogImage, 'jpg', 'photo');
        return { ...downloaded, platform: resolvedPlatform };
      }
    } catch (_) {}
  }

  const result = await downloadMediaYtDlp(url, type, quality);
  return { ...result, platform: resolvedPlatform };
}

/**
 * Builds fallback embed + link button when media is too large (>24MB) for direct Discord upload.
 */
export function buildMediaResponse(result, originalUrl, user) {
  const title = result.title ? result.title.slice(0, 200) : 'Media Ready';
  const embed = new EmbedBuilder()
    .setColor(0xE1306C)
    .setTitle(`📥 ${title}`)
    .setURL(originalUrl)
    .setDescription(
      result.tooLarge
        ? `File size exceeds Discord's 24 MB upload limit. Click below to open or download directly.`
        : `Media extracted successfully.`
    )
    .setFooter({
      text: user
        ? `Requested by ${user.tag || user.username} • © 2026 | Developed by HL-Hansraj-Labs | All Rights Reserved.`
        : '© 2026 | Developed by HL-Hansraj-Labs | All Rights Reserved.'
    })
    .setTimestamp();

  if (result.thumbnailUrl) {
    embed.setImage(result.thumbnailUrl);
  }

  const targetUrl = result.mediaUrl || originalUrl;
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel('Open Media ↗️')
      .setStyle(ButtonStyle.Link)
      .setURL(targetUrl)
  );

  return { embed, row };
}
