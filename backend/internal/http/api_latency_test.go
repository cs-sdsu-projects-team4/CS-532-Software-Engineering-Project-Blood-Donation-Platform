//go:build latency

// API latency & throughput harness. It drives the real Chi router (all
// middleware, routing, JSON encoding) over a real loopback HTTP server via the
// shared newTestEnv, so the numbers reflect the application tier end-to-end.
// The in-memory fakeStore stands in for the database, so these figures isolate
// routing/serialisation/auth overhead from PostgreSQL query time (measured
// separately by the integration job).
//
// Run it explicitly (it is excluded from the normal suite and from CI):
//
//	go test -tags latency -run TestAPILatency -v ./internal/http/
//	go test -tags latency -run TestAPIThroughput -v ./internal/http/
package http

import (
	"bytes"
	"fmt"
	"io"
	"net/http"
	"sort"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

type stat struct {
	name      string
	n         int
	status    int
	min, mean time.Duration
	p50, p90  time.Duration
	p95, p99  time.Duration
	max       time.Duration
	rps       float64 // single-thread throughput = 1/mean
}

func summarize(name string, status int, ds []time.Duration) stat {
	sort.Slice(ds, func(i, j int) bool { return ds[i] < ds[j] })
	n := len(ds)
	var total time.Duration
	for _, d := range ds {
		total += d
	}
	mean := total / time.Duration(n)
	pick := func(p float64) time.Duration {
		idx := int(p * float64(n))
		if idx >= n {
			idx = n - 1
		}
		return ds[idx]
	}
	return stat{
		name: name, n: n, status: status,
		min: ds[0], mean: mean,
		p50: pick(0.50), p90: pick(0.90), p95: pick(0.95), p99: pick(0.99),
		max: ds[n-1], rps: float64(time.Second) / float64(mean),
	}
}

// measure issues `iters` requests built fresh by mk(), timing each round-trip
// including reading the response body to completion (realistic + enables
// keep-alive reuse). A short warm-up is discarded.
func measure(t *testing.T, client *http.Client, name string, warm, iters int, mk func() *http.Request) stat {
	t.Helper()
	run := func() (int, time.Duration) {
		req := mk()
		start := time.Now()
		resp, err := client.Do(req)
		if err != nil {
			t.Fatalf("%s: %v", name, err)
		}
		_, _ = io.Copy(io.Discard, resp.Body)
		resp.Body.Close()
		return resp.StatusCode, time.Since(start)
	}
	for i := 0; i < warm; i++ {
		run()
	}
	ds := make([]time.Duration, iters)
	status := 0
	for i := 0; i < iters; i++ {
		status, ds[i] = run()
	}
	return summarize(name, status, ds)
}

func TestAPILatency(t *testing.T) {
	env := newTestEnv(t)
	defer env.close()
	client := env.srv.Client()
	base := env.srv.URL
	donor := env.donorToken(t)

	get := func(path, token string) func() *http.Request {
		return func() *http.Request {
			req, _ := http.NewRequest(http.MethodGet, base+path, nil)
			if token != "" {
				req.Header.Set("Authorization", "Bearer "+token)
			}
			return req
		}
	}
	post := func(path, token string, body []byte) func() *http.Request {
		return func() *http.Request {
			req, _ := http.NewRequest(http.MethodPost, base+path, bytes.NewReader(body))
			req.Header.Set("Content-Type", "application/json")
			if token != "" {
				req.Header.Set("Authorization", "Bearer "+token)
			}
			return req
		}
	}

	loginBody := []byte(`{"email":"donor@example.com","password":"` + testPassword + `"}`)

	results := []stat{
		measure(t, client, "GET  /auth/oauth/providers (public)", 50, 3000,
			get("/api/v1/auth/oauth/providers", "")),
		measure(t, client, "GET  /auth/me (JWT + lookup)", 50, 3000,
			get("/api/v1/auth/me", donor)),
		measure(t, client, "GET  /donor/matches (RBAC + list)", 50, 3000,
			get("/api/v1/donor/matches", donor)),
		measure(t, client, "POST /auth/register (validation 400)", 50, 3000,
			post("/api/v1/auth/register", "", []byte(`{}`))),
		// Argon2id verification dominates login; fewer iterations keep runtime sane.
		measure(t, client, "POST /auth/login (Argon2id verify)", 20, 300,
			post("/api/v1/auth/login", "", loginBody)),
	}

	fmt.Printf("\nAPI LATENCY (application tier, in-memory store, loopback HTTP)\n")
	fmt.Printf("%-40s %6s %5s %8s %8s %8s %8s %8s %8s %10s\n",
		"endpoint", "n", "code", "min", "mean", "p50", "p90", "p95", "p99", "req/s")
	fmt.Printf("%s\n", repeat("-", 118))
	for _, s := range results {
		fmt.Printf("%-40s %6d %5d %8s %8s %8s %8s %8s %8s %10.0f\n",
			s.name, s.n, s.status,
			ms(s.min), ms(s.mean), ms(s.p50), ms(s.p90), ms(s.p95), ms(s.p99), s.rps)
	}
	fmt.Println()
}

// TestAPIThroughput measures concurrent sustained throughput on a representative
// authenticated read, with per-request latency percentiles under load.
func TestAPIThroughput(t *testing.T) {
	env := newTestEnv(t)
	defer env.close()
	client := env.srv.Client()
	base := env.srv.URL
	donor := env.donorToken(t)

	const workers = 50
	const duration = 3 * time.Second

	var count int64
	var mu sync.Mutex
	var lat []time.Duration
	deadline := time.Now().Add(duration)
	var wg sync.WaitGroup
	for w := 0; w < workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			local := make([]time.Duration, 0, 4096)
			for time.Now().Before(deadline) {
				req, _ := http.NewRequest(http.MethodGet, base+"/api/v1/auth/me", nil)
				req.Header.Set("Authorization", "Bearer "+donor)
				start := time.Now()
				resp, err := client.Do(req)
				if err != nil {
					return
				}
				io.Copy(io.Discard, resp.Body)
				resp.Body.Close()
				local = append(local, time.Since(start))
				atomic.AddInt64(&count, 1)
			}
			mu.Lock()
			lat = append(lat, local...)
			mu.Unlock()
		}()
	}
	wg.Wait()

	s := summarize("GET /auth/me @50 workers", 200, lat)
	total := atomic.LoadInt64(&count)
	fmt.Printf("\nAPI THROUGHPUT — GET /auth/me, %d workers, %s\n", workers, duration)
	fmt.Printf("  requests completed : %d\n", total)
	fmt.Printf("  throughput         : %.0f req/s\n", float64(total)/duration.Seconds())
	fmt.Printf("  latency p50/p95/p99: %s / %s / %s\n", ms(s.p50), ms(s.p95), ms(s.p99))
	fmt.Printf("  latency max        : %s\n\n", ms(s.max))
}

func ms(d time.Duration) string {
	return fmt.Sprintf("%.3fms", float64(d.Microseconds())/1000.0)
}

func repeat(s string, n int) string {
	b := make([]byte, 0, len(s)*n)
	for i := 0; i < n; i++ {
		b = append(b, s...)
	}
	return string(b)
}
