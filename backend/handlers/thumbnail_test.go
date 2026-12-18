package handlers

import (
	"bytes"
	"context"
	"encoding/binary"
	"image"
	"image/jpeg"
	"image/png"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"mtv2/backend/config"
)

type thumbnailTransport func(*http.Request) (*http.Response, error)

func (fn thumbnailTransport) RoundTrip(req *http.Request) (*http.Response, error) { return fn(req) }

func isolateThumbnailCache(t *testing.T) {
	t.Helper()
	old, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Chdir(t.TempDir()); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := os.Chdir(old); err != nil {
			t.Error(err)
		}
	})
}

func TestThumbnailSignedAndCached(t *testing.T) {
	isolateThumbnailCache(t)
	oldConfig, oldTransport := config.AppConfig, thumbnailClient.Transport
	t.Cleanup(func() {
		config.AppConfig = oldConfig
		thumbnailClient.Transport = oldTransport
	})
	config.AppConfig = &config.Config{}
	config.AppConfig.Server.JWTSecret = "thumbnail-test"
	imageURL := "https://cdn.meituan.net/order/photo.png"
	request := func(raw, hash string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(w)
		c.Request = httptest.NewRequest(http.MethodGet, "/media/thumbnail?url="+url.QueryEscape(raw)+"&hash="+hash, nil)
		LoadThumbnail(c)
		return w
	}
	for _, raw := range []string{"file:///tmp/a", "https://meituan.net.invalid/1.jpg", "https://cdn.meituan.net:1234/1.jpg"} {
		if got := request(raw, generateMediaHash(raw)); got.Code != 400 {
			t.Fatalf("accepted %v", raw)
		}
	}
	if got := request(imageURL, "wrong"); got.Code != 400 {
		t.Fatal("accepted invalid signature")
	}
	if _, err := exec.LookPath("ffmpeg"); err != nil {
		t.Skip("ffmpeg is not installed")
	}

	var source bytes.Buffer
	if err := png.Encode(&source, image.NewRGBA(image.Rect(0, 0, 420, 270))); err != nil {
		t.Fatal(err)
	}
	var calls int
	thumbnailClient.Transport = thumbnailTransport(func(req *http.Request) (*http.Response, error) {
		calls++
		if req.URL.String() != imageURL {
			t.Fatalf("unexpected URL %s", req.URL)
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(bytes.NewReader(source.Bytes()))}, nil
	})
	for i := 0; i < 2; i++ {
		got := request(imageURL, generateMediaHash(imageURL))
		if got.Code != 200 {
			t.Fatalf("thumbnail HTTP status %v", got.Code)
		}
		info, err := jpeg.DecodeConfig(got.Body)
		if err != nil || info.Width != thumbnailEdge || info.Height != thumbnailEdge {
			t.Fatalf("invalid thumbnail %v %v", info, err)
		}
	}
	if calls != 1 {
		t.Fatalf("requested original %d times", calls)
	}
}

func TestThumbnailCachedJPEG(t *testing.T) {
	isolateThumbnailCache(t)
	if _, err := exec.LookPath("ffmpeg"); err != nil {
		t.Skip("ffmpeg is not installed")
	}
	const raw = "https://cdn.meituan.net/cached.jpg"
	path, err := getCachePath(raw, "img", ".jpg")
	if err != nil {
		t.Fatal(err)
	}
	var original bytes.Buffer
	if err := jpeg.Encode(&original, image.NewRGBA(image.Rect(0, 0, 300, 500)), nil); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, original.Bytes(), 0600); err != nil {
		t.Fatal(err)
	}
	oldTransport := thumbnailClient.Transport
	t.Cleanup(func() { thumbnailClient.Transport = oldTransport })
	thumbnailClient.Transport = thumbnailTransport(func(req *http.Request) (*http.Response, error) {
		t.Fatal("cached original should not be downloaded")
		return nil, nil
	})
	u, _ := url.Parse(raw)
	if err := makeThumbnail(context.Background(), u, filepath.Join(t.TempDir(), "poster.jpg")); err != nil {
		t.Fatal(err)
	}
}

func TestThumbnailVideoPoster(t *testing.T) {
	isolateThumbnailCache(t)
	if _, err := exec.LookPath("ffmpeg"); err != nil {
		t.Skip("ffmpeg is not installed")
	}
	// Create a local, seekable clip with the MP4 index after the video frames.
	dir := t.TempDir()
	src := filepath.Join(dir, "clip.mp4")
	cmd := exec.Command("ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=c=blue:s=320x240:d=0.3", "-c:v", "mpeg4", src)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("test clip: %v %s", err, out)
	}
	data, err := os.ReadFile(src)
	if err != nil {
		t.Fatal(err)
	}
	// Move the trailing index out of the prefix, keeping all frame offsets intact.
	index := bytes.LastIndex(data, []byte("moov")) - 4
	if index <= 0 {
		t.Fatal("expected a trailing moov box")
	}
	padding := make([]byte, videoPrefix+1<<20)
	binary.BigEndian.PutUint32(padding, uint32(len(padding)))
	copy(padding[4:], "free")
	data = append(append(data[:index:index], padding...), data[index:]...)
	oldTransport := thumbnailClient.Transport
	t.Cleanup(func() { thumbnailClient.Transport = oldTransport })
	var requested int64
	thumbnailClient.Transport = thumbnailTransport(func(req *http.Request) (*http.Response, error) {
		w := httptest.NewRecorder()
		http.ServeContent(w, req, "clip.mp4", time.Time{}, bytes.NewReader(data))
		requested += int64(w.Body.Len())
		return w.Result(), nil
	})
	raw, _ := url.Parse("https://cdn.sankuai.com/video/thumbnail-test.mp4")
	target := filepath.Join(dir, "poster.jpg")
	if err := makeThumbnail(context.Background(), raw, target); err != nil {
		t.Fatal(err)
	}
	if requested != videoPrefix+(512<<10) {
		t.Fatalf("expected bounded prefix and index, got %d bytes", requested)
	}
	poster, err := os.ReadFile(target)
	if err != nil {
		t.Fatal(err)
	}
	info, err := jpeg.DecodeConfig(bytes.NewReader(poster))
	if err != nil || info.Width != thumbnailEdge || info.Height != thumbnailEdge {
		t.Fatalf("invalid video poster %v %v", info, err)
	}
}

func TestThumbnailHLSFirstSegment(t *testing.T) {
	oldTransport := thumbnailClient.Transport
	t.Cleanup(func() { thumbnailClient.Transport = oldTransport })
	playlist := "#EXTM3U\n#EXT-X-MAP:URI=\"init.mp4\"\nfirst.m4s\nsecond.m4s\n"
	thumbnailClient.Transport = thumbnailTransport(func(req *http.Request) (*http.Response, error) {
		var content string
		switch req.URL.Path {
		case "/v/clip.m3u8":
			content = playlist
		case "/v/init.mp4":
			content = "init"
		case "/v/first.m4s":
			content = "first"
		default:
			t.Fatalf("unexpected request %s", req.URL)
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(content))}, nil
	})
	u, _ := url.Parse("https://cdn.sankuai.com/v/clip.m3u8")
	var output bytes.Buffer
	if err := writeVideoSample(context.Background(), &output, u, 0); err != nil || output.String() != "initfirst" {
		t.Fatalf("bad sample %q %v", output.String(), err)
	}
	playlist = "#EXTM3U\nhttps://other.invalid/video.ts"
	if err := writeVideoSample(context.Background(), &output, u, 0); err == nil {
		t.Error("expected disallowed URL to fail")
	}
}
