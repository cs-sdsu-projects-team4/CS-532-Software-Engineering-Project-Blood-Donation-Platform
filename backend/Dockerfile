# syntax=docker/dockerfile:1

# ---- build stage ----------------------------------------------------------
# Compile a static binary in the full Go toolchain image, and also fetch the
# goose migration tool so the runtime image can apply migrations on boot.
FROM golang:1.23-alpine AS build
WORKDIR /src

# Copy module files first and download deps. Cached unless go.mod/go.sum change.
COPY go.mod go.sum ./
RUN go mod download

# The migration CLI (used by the entrypoint when RUN_MIGRATIONS=true). Pinned to
# a version that builds on this Go toolchain — newer goose releases require a Go
# version beyond the builder image, so do NOT use @latest here.
RUN go install github.com/pressly/goose/v3/cmd/goose@v3.24.1

# Copy the rest of the source and build. CGO disabled -> a fully static binary.
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /out/api ./cmd/api

# ---- run stage ------------------------------------------------------------
# Tiny final image: the API binary, goose, the migrations, and an entrypoint.
FROM alpine:3.20
RUN adduser -D -u 10001 appuser

COPY --from=build /out/api            /usr/local/bin/api
COPY --from=build /go/bin/goose       /usr/local/bin/goose
COPY --from=build /src/migrations     /app/migrations
COPY --from=build /src/deploy-entrypoint.sh /usr/local/bin/entrypoint.sh
# Strip any CRLF (Windows checkouts) and make it executable.
RUN sed -i 's/\r$//' /usr/local/bin/entrypoint.sh && chmod +x /usr/local/bin/entrypoint.sh

USER appuser
EXPOSE 8080
ENTRYPOINT ["entrypoint.sh"]
