# Unmapped: common tasks. `make help` lists them.
UV ?= uv
NPM ?= npm --prefix web
PY := $(UV) run

.PHONY: help setup lint test test-py test-web e2e build game-config pipeline data clean

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-14s %s\n", $$1, $$2}'

setup: ## Install Python and web dependencies
	$(UV) sync
	$(NPM) ci

lint: ## Lint and type-check Python and TypeScript
	$(PY) ruff check pipeline
	$(PY) ruff format --check pipeline
	$(PY) mypy
	$(NPM) run lint

test: test-py test-web ## Run all unit tests

test-py: ## Python unit tests with coverage
	$(PY) pytest --cov --cov-report=term-missing:skip-covered --cov-report=xml

test-web: ## Web unit tests
	$(NPM) run test

e2e: ## Playwright end-to-end tests (builds the site first)
	$(NPM) run build
	$(NPM) run e2e

build: ## Production web build into web/dist
	$(NPM) run build

e2e: build ## Playwright end-to-end tests: a full day on phone + desktop
	cd web && npx playwright test --trace off

game-config: ## Export config/game.yaml for the web client and refresh scoring cases
	$(PY) unmapped game-config
	$(PY) unmapped scoring-cases

pipeline: ## Run the full data pipeline (downloads data; see docs/PIPELINE.md)
	$(PY) unmapped all

clean: ## Remove build outputs (keeps downloaded data)
	rm -rf web/dist .pytest_cache .mypy_cache .ruff_cache coverage.xml
