# Unmapped: common tasks. `make help` lists them.
NPM ?= npm --prefix web

.PHONY: help setup content lint test e2e build clean

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-10s %s\n", $$1, $$2}'

setup: ## Install web dependencies
	$(NPM) ci

content: ## Rebuild content/clues.json and the text outlines after editing clues
	python3 content/build_content.py
	$(NPM) run outlines

lint: ## Type-check and lint, and check that content and outlines are up to date
	$(NPM) run lint
	$(NPM) run check-content

test: ## Unit tests
	$(NPM) run test

build: ## Production build into web/dist
	$(NPM) run build

e2e: build ## Playwright end-to-end tests on phone and desktop
	cd web && npx playwright test --trace off

clean: ## Remove build outputs
	rm -rf web/dist web/coverage web/test-results
