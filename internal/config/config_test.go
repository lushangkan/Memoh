package config

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestApplyHTTPProxyEnvironmentSetsProxyAndBypassHosts(t *testing.T) {
	t.Setenv("HTTP_PROXY", "")
	t.Setenv("HTTPS_PROXY", "")
	t.Setenv("http_proxy", "")
	t.Setenv("https_proxy", "")
	t.Setenv("NO_PROXY", "example.com")
	t.Setenv("no_proxy", "")

	cfg := Config{
		HTTPProxy: "http://proxy.example.com:8080",
		AgentGateway: AgentGatewayConfig{
			Host: "agent.internal",
		},
		BrowserGateway: BrowserGatewayConfig{
			Host: "browser.internal",
		},
	}

	cfg.ApplyHTTPProxyEnvironment()

	for _, key := range []string{"HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy"} {
		if got := os.Getenv(key); got != cfg.HTTPProxy {
			t.Fatalf("%s = %q, want %q", key, got, cfg.HTTPProxy)
		}
	}

	noProxy := strings.Split(os.Getenv("NO_PROXY"), ",")
	wantHosts := []string{"example.com", "localhost", "127.0.0.1", "::1", "agent.internal", "browser.internal"}
	for _, host := range wantHosts {
		if !containsString(noProxy, host) {
			t.Fatalf("NO_PROXY missing %q: %q", host, os.Getenv("NO_PROXY"))
		}
	}
	if got := os.Getenv("no_proxy"); got != os.Getenv("NO_PROXY") {
		t.Fatalf("lowercase no_proxy = %q, want %q", got, os.Getenv("NO_PROXY"))
	}
}

func TestLoadParsesHTTPProxy(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "config.toml")
	content := strings.Join([]string{
		`http_proxy = "http://proxy.example.com:8080"`,
		`[agent_gateway]`,
		`host = "127.0.0.1"`,
		`port = 8081`,
	}, "\n")
	if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
		t.Fatalf("write config: %v", err)
	}

	cfg, err := Load(path)
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if cfg.HTTPProxy != "http://proxy.example.com:8080" {
		t.Fatalf("HTTPProxy = %q, want %q", cfg.HTTPProxy, "http://proxy.example.com:8080")
	}
}

func containsString(items []string, want string) bool {
	for _, item := range items {
		if strings.TrimSpace(item) == want {
			return true
		}
	}
	return false
}
