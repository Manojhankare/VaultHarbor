import { describe, it, expect } from "vitest";
import { hostnameMatches } from "../src/domain/matching";

describe("domain matching", () => {
  it("github.com matches github.com/login", () => {
    expect(hostnameMatches("https://github.com", "https://github.com/login")).toBe(true);
  });

  it("github.com matches login.github.com", () => {
    expect(hostnameMatches("https://github.com", "https://login.github.com")).toBe(true);
  });

  it("rejects evil-github.com", () => {
    expect(hostnameMatches("https://github.com", "https://evil-github.com")).toBe(false);
  });

  it("rejects github.com.evil.com", () => {
    expect(hostnameMatches("https://github.com", "https://github.com.evil.com")).toBe(false);
  });

  it("https credential does not fill http page", () => {
    expect(hostnameMatches("https://github.com", "http://github.com/login")).toBe(false);
  });
});

describe("port-aware matching", () => {
  it("same IP and same port match", () => {
    expect(
      hostnameMatches(
        "http://194.163.191.46:3002",
        "http://194.163.191.46:3002/login"
      )
    ).toBe(true);
  });

  it("same IP different ports do not match", () => {
    expect(
      hostnameMatches(
        "http://194.163.191.46:8080",
        "http://194.163.191.46:3002/login"
      )
    ).toBe(false);
  });

  it("different IPs do not match", () => {
    expect(
      hostnameMatches(
        "http://194.163.191.46:3002",
        "http://192.168.1.10:3002/login"
      )
    ).toBe(false);
  });

  it("localhost different ports do not match", () => {
    expect(
      hostnameMatches("http://localhost:3000", "http://localhost:5173")
    ).toBe(false);
  });

  it("localhost same port matches", () => {
    expect(
      hostnameMatches("http://localhost:3000", "http://localhost:3000/login")
    ).toBe(true);
  });

  it("IPv6 same port matches", () => {
    expect(
      hostnameMatches("http://[::1]:3002", "http://[::1]:3002/login")
    ).toBe(true);
  });

  it("IPv6 different ports do not match", () => {
    expect(
      hostnameMatches("http://[::1]:3002", "http://[::1]:8080/login")
    ).toBe(false);
  });

  it("default vs explicit :443 on a normal domain still matches", () => {
    expect(
      hostnameMatches("https://github.com", "https://github.com:443/login")
    ).toBe(true);
  });

  it("default vs explicit :80 on http domain still matches", () => {
    expect(
      hostnameMatches("http://example.com", "http://example.com:80/")
    ).toBe(true);
  });

  it("saved default-port domain does not match page non-default port", () => {
    expect(
      hostnameMatches(
        "https://app.example.com",
        "https://app.example.com:8443/login"
      )
    ).toBe(false);
  });

  it("saved non-default port does not match default-port page", () => {
    expect(
      hostnameMatches(
        "https://app.example.com:8443",
        "https://app.example.com/login"
      )
    ).toBe(false);
  });

  it("subdomain with same non-default port matches", () => {
    expect(
      hostnameMatches(
        "https://example.com:8443",
        "https://login.example.com:8443/"
      )
    ).toBe(true);
  });
});
