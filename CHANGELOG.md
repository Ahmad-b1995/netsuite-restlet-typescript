# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Initial public scaffold: `NetSuiteRestletClient` with GET / POST / PUT / DELETE
- OAuth 2.0 / JWT bearer authentication with token caching and `invalidate()` on 401
- Configurable retry-with-exponential-backoff for 5xx, 429, and network errors
- Structured error classes: `NetSuiteAuthError`, `NetSuiteRequestError`, `NetSuiteRateLimitError`
- Examples for saved-search reads and customer CRUD
- CI on Node 18, 20, 22

## [0.1.0] - 2026-05-06

- First public release.
