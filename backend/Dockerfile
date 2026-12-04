# Stage 1: Build and Compile Native Modules
FROM node:20.11.0-alpine AS builder

WORKDIR /usr/src/app

# Install build dependencies for native modules (better-sqlite3)
RUN apk add --no-cache python3 make g++

COPY package*.json ./

# 1. Install all dependencies to get the TS compiler and native build tools
RUN npm ci

COPY . .

# 2. Compile TypeScript to JavaScript
RUN npx tsc

# 3. CRITICAL: Remove existing node_modules and reinstall ONLY production deps
# This forces better-sqlite3 to rebuild its binary specifically for this Alpine environment
# without any interference from host-machine binaries that might have been copied in.
RUN rm -rf node_modules && npm install --omit=dev

# Stage 2: Final Runtime Image
FROM node:20.11.0-alpine

WORKDIR /usr/src/app

# Install runtime dependencies and su-exec for permission management
RUN apk add --no-cache libstdc++ su-exec

# Copy only the necessary files from builder
COPY --from=builder /usr/src/app/dist ./dist
COPY --from=builder /usr/src/app/node_modules ./node_modules
COPY --from=builder /usr/src/app/package*.json ./

# Copy and prepare the entrypoint script
# Since the build context is already set to ./backend in docker-compose, 
# we copy the file directly from the root of the context.
COPY entrypoint.sh /usr/src/app/entrypoint.sh
RUN chmod +x /usr/src/app/entrypoint.sh

# We start as root to allow the entrypoint to fix volume permissions, 
# but su-exec will drop privileges to 'node' before starting the app.
EXPOSE 3000

ENTRYPOINT ["/usr/src/app/entrypoint.sh"]
