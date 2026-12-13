# Build stage: compile a static binary so the runtime image stays small.
FROM golang:1.26-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/flickpay-api ./cmd/api

# Runtime stage.
FROM alpine:3.22
RUN apk add --no-cache ca-certificates \
    && adduser -D -u 10001 flickpay
COPY --from=build /out/flickpay-api /usr/local/bin/flickpay-api
USER flickpay
EXPOSE 8099
ENTRYPOINT ["/usr/local/bin/flickpay-api"]
