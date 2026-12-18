package handlers

import (
	"bytes"
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/sync/singleflight"
)

const (
	thumbnailEdge = 192
	videoPrefix   = 4 << 20
	imageLimit    = 16 << 20
)

var (
	thumbnailJobs   singleflight.Group
	thumbnailSlots  = make(chan struct{}, 2)
	thumbnailClient = &http.Client{CheckRedirect: func(req *http.Request, via []*http.Request) error {
		if len(via) >= 3 || !validThumbnailURL(req.URL) {
			return errors.New("invalid media redirect")
		}
		return nil
	}}
)

func validThumbnailURL(u *url.URL) bool {
	return u != nil && (u.Scheme == "https" || u.Scheme == "http") && u.User == nil &&
		(u.Port() == "" || u.Port() == "443" || u.Port() == "80") && isAllowedDomain(u.String())
}

// LoadThumbnail uses the same signed original URL as the full-size viewer.
// The client cannot select arbitrary output dimensions or encoder parameters.
func LoadThumbnail(c *gin.Context) {
	raw := c.Query("url")
	u, err := url.Parse(raw)
	if err != nil || !validThumbnailURL(u) || !validateHash(raw, c.Query("hash")) {
		c.AbortWithStatus(http.StatusBadRequest)
		return
	}
	path := filepath.Join("cache", "thumbnails", fmt.Sprintf("%x.jpg", sha256.Sum256([]byte(raw))))
	if _, err := os.Stat(path); err != nil {
		_, err, _ = thumbnailJobs.Do(path, func() (any, error) {
			if _, err := os.Stat(path); err == nil {
				return nil, nil
			}
			ctx, cancel := context.WithTimeout(c.Request.Context(), 15*time.Second)
			defer cancel()
			select {
			case thumbnailSlots <- struct{}{}:
				defer func() { <-thumbnailSlots }()
			case <-ctx.Done():
				return nil, ctx.Err()
			}
			return nil, makeThumbnail(ctx, u, path)
		})
		if err != nil {
			c.AbortWithStatus(http.StatusBadGateway)
			return
		}
	}
	c.Header("Cache-Control", "private, max-age=86400")
	c.File(path)
}

func makeThumbnail(ctx context.Context, u *url.URL, target string) error {
	dir := filepath.Dir(target)
	if err := os.MkdirAll(dir, 0755); err != nil {
		return err
	}
	source, cleanup, err := thumbnailSource(ctx, u, dir)
	if err != nil {
		return err
	}
	defer cleanup()

	// Only pass local files to FFmpeg. Network fetches, redirect checks and
	// playlist resolution stay in Go, and the decoder cannot open playlists.
	edge := thumbnailEdge
	filter := fmt.Sprintf("crop=min(iw\\,ih):min(iw\\,ih),scale=%d:%d,setsar=1", edge, edge)
	cmd := exec.CommandContext(ctx, "ffmpeg", "-nostdin", "-v", "error",
		"-protocol_whitelist", "file", "-format_whitelist",
		"image2,jpeg_pipe,png_pipe,webp_pipe,gif,apng,bmp_pipe,mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,mpegts,avi,flv",
		"-threads", "1", "-filter_threads", "1", "-max_pixels", "40000000",
		"-i", source, "-an", "-frames:v", "1", "-vf", filter, "-threads", "1",
		"-q:v", "5", "-c:v", "mjpeg", "-f", "image2pipe", "pipe:1")
	data, err := cmd.Output()
	if err != nil || !bytes.HasPrefix(data, []byte{0xff, 0xd8}) {
		return errors.New("could not extract thumbnail")
	}
	tmp, err := os.CreateTemp(dir, ".preview-*")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	_, writeErr := tmp.Write(data)
	if err := tmp.Close(); err != nil {
		return err
	}
	if writeErr != nil {
		return writeErr
	}
	return os.Rename(tmp.Name(), target)
}

func thumbnailSource(ctx context.Context, u *url.URL, dir string) (string, func(), error) {
	// A cached original is already seekable. Never store a partial download
	// under its path: playback must continue to use the complete original.
	subdir, ext := "img", ".jpg"
	format := strings.ToLower(filepath.Ext(strings.SplitN(u.Path, "@", 2)[0]))
	switch format {
	case ".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm", ".flv", ".m3u8":
		subdir, ext = "video", ".mp4"
	}
	// The cache extension comes from the URL. Never treat a filename as a
	// sequence or glob when FFmpeg selects the image2 demuxer.
	if !isHLSPlaylistURL(u.String()) && !strings.ContainsAny(filepath.Ext(u.Path), "%*?[]{}") {
		if path, err := getCachePath(u.String(), subdir, ext); err == nil {
			if info, err := os.Stat(path); err == nil && info.Mode().IsRegular() {
				return path, func() {}, nil
			}
		}
	}

	tmp, err := os.CreateTemp(dir, ".input-*")
	if err != nil {
		return "", nil, err
	}
	cleanup := func() { os.Remove(tmp.Name()) }
	if format == ".mp4" || format == ".m4v" || format == ".mov" {
		err = writeMP4Sample(ctx, tmp, u)
	} else if subdir == "video" {
		err = writeVideoSample(ctx, tmp, u, 0)
	} else {
		err = fetchSample(ctx, tmp, u, imageLimit)
	}
	closeErr := tmp.Close()
	if err = errors.Join(err, closeErr); err != nil {
		cleanup()
		return "", nil, err
	}
	return tmp.Name(), cleanup, nil
}

// HLS thumbnails need just the first segment and (for fMP4) its init data.
// Never give a remote playlist, key URI or unrestricted URL to the decoder.
func writeVideoSample(ctx context.Context, dst io.Writer, u *url.URL, depth int) error {
	if !isHLSPlaylistURL(u.String()) {
		return fetchSample(ctx, dst, u, videoPrefix)
	}
	if depth >= 2 {
		return errors.New("too many nested playlists")
	}
	var playlist bytes.Buffer
	if err := fetchSample(ctx, &playlist, u, 256<<10); err != nil {
		return err
	}
	var init string
	for _, line := range strings.Split(playlist.String(), "\n") {
		line = strings.TrimSpace(line)
		switch {
		case strings.HasPrefix(line, "#EXT-X-KEY:") && !strings.Contains(line, "METHOD=NONE"):
			return errors.New("encrypted playlist")
		case strings.HasPrefix(line, "#EXT-X-MAP:"):
			if match := hlsURIAttributePattern.FindStringSubmatch(line); match != nil {
				init = match[1]
			}
		case line != "" && !strings.HasPrefix(line, "#"):
			if init != "" {
				header, err := u.Parse(init)
				if err != nil {
					return err
				}
				if err := fetchSample(ctx, dst, header, 512<<10); err != nil {
					return err
				}
			}
			first, err := u.Parse(line)
			if err != nil {
				return err
			}
			return writeVideoSample(ctx, dst, first, depth+1)
		}
	}
	return errors.New("empty playlist")
}

// Some MP4 files put their frame index (moov) at the end. Preserve its
// original offsets in a sparse file without downloading the whole video.
func writeMP4Sample(ctx context.Context, dst *os.File, u *url.URL) error {
	resp, err := requestRange(ctx, u, 0, videoPrefix-1)
	if err != nil {
		return err
	}
	n, err := io.Copy(dst, io.LimitReader(resp.Body, videoPrefix))
	resp.Body.Close()
	if err != nil || n < videoPrefix || resp.StatusCode != http.StatusPartialContent {
		return err
	}
	var end, size int64
	if _, err := fmt.Sscanf(resp.Header.Get("Content-Range"), "bytes 0-%d/%d", &end, &size); err != nil ||
		end != n-1 || size <= n || size > 1<<30 {
		return nil
	}
	var header [8192]byte
	if _, err := dst.ReadAt(header[:], 0); err != nil || bytes.Contains(header[:], []byte("moov")) {
		return err
	}
	start := max(n, size-(512<<10))
	tail, err := requestRange(ctx, u, start, size-1)
	if err != nil {
		return err
	}
	defer tail.Body.Close()
	if tail.StatusCode != http.StatusPartialContent ||
		tail.Header.Get("Content-Range") != fmt.Sprintf("bytes %d-%d/%d", start, size-1, size) {
		return nil
	}
	if _, err := dst.Seek(start, io.SeekStart); err != nil {
		return err
	}
	_, err = io.CopyN(dst, tail.Body, size-start)
	return err
}

func fetchSample(ctx context.Context, dst io.Writer, u *url.URL, limit int64) error {
	resp, err := requestRange(ctx, u, 0, limit-1)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	_, err = io.Copy(dst, io.LimitReader(resp.Body, limit))
	return err
}

func requestRange(ctx context.Context, u *url.URL, start, end int64) (*http.Response, error) {
	if !validThumbnailURL(u) {
		return nil, errors.New("invalid media source")
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u.String(), nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Referer", "https://zqt.meituan.com")
	req.Header.Set("Range", fmt.Sprintf("bytes=%d-%d", start, end))
	resp, err := thumbnailClient.Do(req)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusPartialContent {
		resp.Body.Close()
		return nil, fmt.Errorf("media returned %d", resp.StatusCode)
	}
	return resp, nil
}
