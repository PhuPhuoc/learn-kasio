SHELL := /bin/sh
.DEFAULT_GOAL := help

.PHONY: help install dev build preview validate content-build typecheck check new-topic reset backup \
	docker-build docker-up docker-down docker-logs docker-ps docker-shell \
	docker-reset docker-backup clean

help: ## Hiển thị danh sách lệnh
	@awk 'BEGIN {FS = ":.*##"; printf "\nKasio — Make targets\n"} /^[a-zA-Z0-9_-]+:.*##/ {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Cài dependencies bằng Bun
	bun install

dev: ## Chạy dev server (Nuxt trên Bun)
	bun run dev

build: ## Build production
	bun run build

preview: ## Chạy bản build production bằng Bun
	bun run preview

validate: ## Kiểm tra content contract
	bun run content:validate

content-build: ## Pre-render nội dung ra JSON trong .content-build
	bun run content:build

typecheck: ## Kiểm tra TypeScript (app, server, topic layers)
	bun run typecheck

check: validate typecheck build ## Validate nội dung, typecheck rồi build production

new-topic: ## Tạo chủ đề mới: make new-topic SLUG=networking TITLE="..." [SECTION=...] [LESSON=...] [UI=1]
	@test -n "$(SLUG)" || (echo "Thiếu SLUG=... (ví dụ: make new-topic SLUG=networking TITLE='Networking')" && exit 1)
	bun run content:new -- $(SLUG) --title "$(if $(TITLE),$(TITLE),Chủ đề mới)" --section "$(if $(SECTION),$(SECTION),Chương 01)" --lesson "$(if $(LESSON),$(LESSON),Bài mở đầu)" $(if $(UI),--ui,)

reset: ## Reset mật khẩu local: make reset USERNAME=alice [PASSWORD=...]
	@test -n "$(USERNAME)" || (echo "Thiếu USERNAME=..." && exit 1)
	bun run user:reset -- $(USERNAME) $(PASSWORD)

backup: ## Backup SQLite local: make backup [DEST=data/backups]
	bun run db:backup -- $(DEST)

docker-build: ## Build Docker image
	docker compose build

docker-up: ## Chạy production bằng Docker Compose: make docker-up DOMAIN=learn.example.com
	DOMAIN=$(if $(DOMAIN),$(DOMAIN),localhost) docker compose up -d --build

docker-down: ## Dừng stack Docker
	docker compose down

docker-logs: ## Xem log app container
	docker compose logs -f app

docker-ps: ## Xem trạng thái container
	docker compose ps

docker-shell: ## Vào shell container app
	docker compose exec app sh

docker-reset: ## Reset mật khẩu trong container: make docker-reset USERNAME=alice [PASSWORD=...]
	@test -n "$(USERNAME)" || (echo "Thiếu USERNAME=..." && exit 1)
	docker compose exec app bun scripts/reset-password.mjs $(USERNAME) $(PASSWORD)

docker-backup: ## Backup DB trong container: make docker-backup [DEST=/data/backups]
	docker compose exec app bun scripts/backup-db.mjs $(if $(DEST),$(DEST),/data/backups)

clean: ## Xoá build/cache tạm (.nuxt, .output, .cache, .content-build)
	rm -rf .nuxt .output .cache .content-build
